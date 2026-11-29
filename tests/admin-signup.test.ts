import { beforeEach, describe, expect, it, vi } from 'vitest';
import { NextRequest } from 'next/server';

const mocks = vi.hoisted(() => ({
  preRegFindFirst: vi.fn(),
  preRegUpdate: vi.fn(),
  preRegUpdateMany: vi.fn(),
  userFindFirst: vi.fn(),
  transaction: vi.fn(),
  txPreRegUpdateMany: vi.fn(),
  txPreRegUpdate: vi.fn(),
  txUserCreate: vi.fn(),
  sendAdminOtpCode: vi.fn(),
  hashPassword: vi.fn(),
  logAudit: vi.fn(),
}));

vi.mock('server-only', () => ({}));
vi.mock('@/lib/prisma', () => ({
  default: {
    adminPreRegistration: {
      findFirst: mocks.preRegFindFirst,
      update: mocks.preRegUpdate,
      updateMany: mocks.preRegUpdateMany,
    },
    user: { findFirst: mocks.userFindFirst },
    $transaction: mocks.transaction,
  },
}));
vi.mock('@/lib/mail', () => ({ sendAdminOtpCode: mocks.sendAdminOtpCode }));
vi.mock('@/lib/auth', () => ({ hashPassword: mocks.hashPassword }));
vi.mock('@/lib/audit', () => ({ logAudit: mocks.logAudit, getClientIP: () => '127.0.0.1' }));

import { POST as checkRoute } from '@/app/api/auth/admin-registration/check/route';
import { POST as otpRoute } from '@/app/api/auth/admin-registration/otp/route';
import { POST as completeRoute } from '@/app/api/auth/admin-registration/complete/route';
import {
  ADMIN_AUTHORIZATION_EXPIRED_MESSAGE,
  ADMIN_AUTHORIZATION_USED_MESSAGE,
  ADMIN_NOT_AUTHORIZED_MESSAGE,
  ADMIN_ROLE,
} from '@/lib/admin-registration';
import { createVerification, reserveVerificationSend } from '@/lib/email-verification';

function post(path: string, body: unknown) {
  return new NextRequest(`http://localhost/api/auth/admin-registration/${path}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
}

const EMAIL = 'jean.kabeya@gmail.com';

function makeRecord(overrides: Record<string, unknown> = {}) {
  return {
    id: 'pre-1',
    email: EMAIL,
    nom: 'Kabeya',
    postNom: 'wa Mukendi',
    prenom: 'Jean',
    telephone: '+243810000000',
    role: ADMIN_ROLE,
    fonction: 'Gestionnaire des comptes',
    permissions: ['admin:users'],
    statut: 'EN_ATTENTE',
    statutPrevu: 'ACTIF',
    expiresAt: null,
    usedAt: null,
    otpState: null,
    otpIssuedAt: null,
    createdById: 'super-1',
    userId: null,
    revokedAt: null,
    createdAt: new Date(),
    updatedAt: new Date(),
    ...overrides,
  };
}

beforeEach(() => {
  vi.resetAllMocks();
  mocks.userFindFirst.mockResolvedValue(null);
  mocks.hashPassword.mockResolvedValue('hashed');
  mocks.sendAdminOtpCode.mockResolvedValue(undefined);
  mocks.logAudit.mockResolvedValue(undefined);
  mocks.preRegUpdate.mockResolvedValue({});
  mocks.preRegUpdateMany.mockResolvedValue({ count: 1 });
  mocks.transaction.mockImplementation(async (callback: (tx: unknown) => unknown) => callback({
    adminPreRegistration: { updateMany: mocks.txPreRegUpdateMany, update: mocks.txPreRegUpdate },
    user: { create: mocks.txUserCreate },
  }));
  mocks.txPreRegUpdateMany.mockResolvedValue({ count: 1 });
  mocks.txPreRegUpdate.mockResolvedValue({});
  mocks.txUserCreate.mockImplementation(async ({ data }: { data: Record<string, unknown> }) => ({
    id: 'user-1',
    nom: data.nom,
    prenom: data.prenom,
    ...data,
  }));
});

/* ── 1. Vérification du Gmail préenregistré ── */

describe('vérification de l’adresse Gmail préenregistrée', () => {
  it('refuse une adresse absente de la liste avec le message exact', async () => {
    mocks.preRegFindFirst.mockResolvedValue(null);
    const response = await checkRoute(post('check', { email: EMAIL }));
    const body = await response.json();

    expect(response.status).toBe(403);
    expect(body.error).toBe(ADMIN_NOT_AUTHORIZED_MESSAGE);
    expect(body.authorization).toBeUndefined();
  });

  it('refuse une autorisation suspendue', async () => {
    mocks.preRegFindFirst.mockResolvedValue(makeRecord({ statut: 'SUSPENDU' }));
    const response = await checkRoute(post('check', { email: EMAIL }));

    expect(response.status).toBe(403);
    expect((await response.json()).error).toBe(ADMIN_NOT_AUTHORIZED_MESSAGE);
  });

  it('refuse une autorisation révoquée', async () => {
    mocks.preRegFindFirst.mockResolvedValue(makeRecord({ statut: 'REVOQUE' }));
    const response = await checkRoute(post('check', { email: EMAIL }));

    expect(response.status).toBe(403);
    expect((await response.json()).error).toBe(ADMIN_NOT_AUTHORIZED_MESSAGE);
  });

  it('refuse une autorisation expirée', async () => {
    mocks.preRegFindFirst.mockResolvedValue(makeRecord({ expiresAt: new Date(Date.now() - 60_000) }));
    const response = await checkRoute(post('check', { email: EMAIL }));

    expect(response.status).toBe(410);
    expect((await response.json()).error).toBe(ADMIN_AUTHORIZATION_EXPIRED_MESSAGE);
  });

  it('refuse une autorisation déjà utilisée', async () => {
    mocks.preRegFindFirst.mockResolvedValue(makeRecord({ statut: 'COMPTE_CREE', userId: 'user-1' }));
    mocks.userFindFirst.mockResolvedValue({ id: 'user-1' });
    const response = await checkRoute(post('check', { email: EMAIL }));

    expect(response.status).toBe(409);
    expect((await response.json()).error).toBe(ADMIN_AUTHORIZATION_USED_MESSAGE);
  });

  it('refuse une autorisation dont le rôle n’est pas celui attendu', async () => {
    mocks.preRegFindFirst.mockResolvedValue(makeRecord({ role: 'DIRECTION_ECOLE' }));
    const response = await checkRoute(post('check', { email: EMAIL }));

    expect(response.status).toBe(403);
    expect((await response.json()).error).toBe(ADMIN_NOT_AUTHORIZED_MESSAGE);
  });

  it('renvoie les informations préenregistrées sans exposer l’état OTP', async () => {
    mocks.preRegFindFirst.mockResolvedValue(makeRecord({ otpState: '{"secret":true}' }));
    const response = await checkRoute(post('check', { email: 'Jean.Kabeya@Gmail.com' }));
    const body = await response.json();

    expect(response.status).toBe(200);
    expect(body.authorization).toMatchObject({
      email: EMAIL,
      nom: 'Kabeya',
      postNom: 'wa Mukendi',
      prenom: 'Jean',
      fonction: 'Gestionnaire des comptes',
      permissions: ['admin:users'],
      role: ADMIN_ROLE,
    });
    expect(JSON.stringify(body)).not.toContain('otpState');
    expect(JSON.stringify(body)).not.toContain('secret');
  });
});

/* ── 2. Envoi du code OTP ── */

describe('envoi du code OTP au Gmail préenregistré', () => {
  it('envoie un code à 6 chiffres et conserve son état côté serveur', async () => {
    mocks.preRegFindFirst.mockResolvedValue(makeRecord());
    const response = await otpRoute(post('otp', { email: EMAIL }));

    expect(response.status).toBe(200);
    expect((await response.json()).sent).toBe(true);

    const saved = JSON.parse(mocks.preRegUpdate.mock.calls[0][0].data.otpState);
    expect(saved.code).toMatch(/^\d{6}$/);
    expect(mocks.sendAdminOtpCode).toHaveBeenCalledWith(EMAIL, saved.code, 'Jean');
  });

  it('n’envoie rien pour une adresse non autorisée', async () => {
    mocks.preRegFindFirst.mockResolvedValue(makeRecord({ statut: 'SUSPENDU' }));
    const response = await otpRoute(post('otp', { email: EMAIL }));

    expect(response.status).toBe(403);
    expect(mocks.sendAdminOtpCode).not.toHaveBeenCalled();
  });

  it('respecte le délai entre deux envois', async () => {
    const now = Date.now();
    const state = reserveVerificationSend(createVerification(now), now);
    mocks.preRegFindFirst.mockResolvedValue(makeRecord({ otpState: JSON.stringify(state), otpIssuedAt: new Date(now) }));

    const response = await otpRoute(post('otp', { email: EMAIL }));
    expect(response.status).toBe(429);
    expect(mocks.sendAdminOtpCode).not.toHaveBeenCalled();
  });
});

/* ── 3. Création du compte après OTP ── */

describe('création du compte administrateur après vérification OTP', () => {
  function completeBody(code: string, overrides: Record<string, unknown> = {}) {
    return post('complete', {
      email: EMAIL,
      code,
      sexe: 'M',
      telephone: '+243820000000',
      password: 'MotDePasse2026',
      ...overrides,
    });
  }

  it('refuse un code incorrect et incrémente les tentatives', async () => {
    const state = createVerification();
    mocks.preRegFindFirst.mockResolvedValue(makeRecord({ otpState: JSON.stringify(state) }));

    const response = await completeRoute(completeBody('000000'));
    expect(response.status).toBe(400);
    expect((await response.json()).error).toBe('Code de vérification incorrect.');
    expect(mocks.preRegUpdateMany).toHaveBeenCalled();
    expect(JSON.parse(mocks.preRegUpdateMany.mock.calls[0][0].data.otpState).attempts).toBe(1);
    expect(mocks.transaction).not.toHaveBeenCalled();
  });

  it('refuse un code expiré', async () => {
    const state = { ...createVerification(), expiresAt: Date.now() - 1_000 };
    mocks.preRegFindFirst.mockResolvedValue(makeRecord({ otpState: JSON.stringify(state) }));

    const response = await completeRoute(completeBody(state.code));
    expect(response.status).toBe(400);
    expect((await response.json()).error).toContain('expiré');
    expect(mocks.transaction).not.toHaveBeenCalled();
  });

  it('crée le compte avec le rôle et l’identité de l’autorisation, puis la consomme', async () => {
    const state = createVerification();
    mocks.preRegFindFirst.mockResolvedValue(makeRecord({ otpState: JSON.stringify(state) }));

    const response = await completeRoute(completeBody(state.code, {
      // Le navigateur tente d'imposer un rôle et une identité.
      role: 'SUPER_ADMIN',
      nom: 'Kabila',
      prenom: 'Joseph',
      isActive: true,
    }));
    const body = await response.json();

    expect(response.status).toBe(201);
    expect(body).toMatchObject({ ok: true, active: true, email: EMAIL });

    const consumed = mocks.txPreRegUpdateMany.mock.calls[0][0];
    expect(consumed.where).toMatchObject({ id: 'pre-1', statut: 'EN_ATTENTE' });
    expect(consumed.data).toMatchObject({ statut: 'COMPTE_CREE' });
    expect(consumed.data.usedAt).toBeInstanceOf(Date);

    const created = mocks.txUserCreate.mock.calls[0][0].data;
    expect(created.role).toBe(ADMIN_ROLE);
    expect(created.nom).toBe('Kabeya');
    expect(created.prenom).toBe('Jean');
    expect(created.email).toBe(EMAIL);
    expect(created.fonction).toBe('Gestionnaire des comptes');
    expect(created.isActive).toBe(true);
    expect(created.userStatus).toBe('ACTIF');
    expect(created.validationCode).toBeNull();
    expect(mocks.logAudit).toHaveBeenCalledWith(expect.objectContaining({ action: 'ADMIN_COMPTE_CREE' }));
  });

  it('laisse le compte désactivé quand l’activation manuelle est prévue', async () => {
    const state = createVerification();
    mocks.preRegFindFirst.mockResolvedValue(makeRecord({ otpState: JSON.stringify(state), statutPrevu: 'INACTIF' }));

    const response = await completeRoute(completeBody(state.code));
    expect(response.status).toBe(201);
    expect((await response.json()).active).toBe(false);

    const created = mocks.txUserCreate.mock.calls[0][0].data;
    expect(created.isActive).toBe(false);
    expect(created.userStatus).toBe('DESACTIVE');
  });

  it('empêche une seconde inscription avec la même autorisation', async () => {
    const state = createVerification();
    mocks.preRegFindFirst.mockResolvedValue(makeRecord({ otpState: JSON.stringify(state) }));
    mocks.txPreRegUpdateMany.mockResolvedValue({ count: 0 });

    const response = await completeRoute(completeBody(state.code));
    expect(response.status).toBe(409);
    expect((await response.json()).error).toBe(ADMIN_AUTHORIZATION_USED_MESSAGE);
    expect(mocks.txUserCreate).not.toHaveBeenCalled();
  });

  it('refuse une autorisation suspendue avant même de vérifier le code', async () => {
    const state = createVerification();
    mocks.preRegFindFirst.mockResolvedValue(makeRecord({ otpState: JSON.stringify(state), statut: 'SUSPENDU' }));

    const response = await completeRoute(completeBody(state.code));
    expect(response.status).toBe(403);
    expect((await response.json()).error).toBe(ADMIN_NOT_AUTHORIZED_MESSAGE);
    expect(mocks.transaction).not.toHaveBeenCalled();
  });
});
