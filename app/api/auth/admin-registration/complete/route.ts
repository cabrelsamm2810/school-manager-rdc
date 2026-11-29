import { NextRequest, NextResponse } from 'next/server';
import prisma from '@/lib/prisma';
import { hashPassword } from '@/lib/auth';
import { logAudit, getClientIP } from '@/lib/audit';
import {
  readVerification,
  refreshVerificationWindows,
  matchesVerificationCode,
  MAX_VERIFICATION_ATTEMPTS,
  retrySeconds,
} from '@/lib/email-verification';
import {
  ADMIN_AUDIT_MODULE,
  ADMIN_AUTHORIZATION_USED_MESSAGE,
  activationFromStatutPrevu,
  adminSignupSchema,
} from '@/lib/admin-registration';
import { loadAdminAuthorization } from '@/lib/admin-signup';

export const runtime = 'nodejs';

/**
 * POST /api/auth/admin-registration/complete
 *
 * Création du compte administrateur après vérification du code OTP Gmail.
 *
 * Ordre des contrôles, tous côté serveur :
 * 1. l'autorisation est toujours active, non expirée et non utilisée ;
 * 2. le code OTP correspond et n'est pas expiré (compteur de tentatives) ;
 * 3. consommation atomique de l'autorisation (une seule inscription possible),
 *    puis création du compte dans la même transaction.
 *
 * L'identité, le rôle, la fonction et les permissions viennent de
 * l'autorisation : aucun de ces champs n'est accepté du navigateur.
 */
export async function POST(request: NextRequest) {
  const parsed = adminSignupSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? 'Données invalides.' },
      { status: 400 },
    );
  }
  const data = parsed.data;

  const { record, verdict, normalizedEmail } = await loadAdminAuthorization(data.email);
  if (!verdict.ok || !record) {
    return NextResponse.json(
      { error: verdict.ok ? undefined : verdict.error, reason: verdict.ok ? undefined : verdict.reason },
      { status: verdict.ok ? 403 : verdict.status },
    );
  }

  const now = Date.now();
  const stored = record.otpState
    ? readVerification(record.otpState, record.otpIssuedAt ?? record.createdAt)
    : null;
  if (!stored || stored.expiresAt <= now) {
    return NextResponse.json(
      { error: 'Ce code a expiré. Demandez un nouveau code.' },
      { status: 400 },
    );
  }

  const state = refreshVerificationWindows(stored, now);
  if (state.attempts >= MAX_VERIFICATION_ATTEMPTS) {
    const wait = retrySeconds(state.attemptsResetAt, now);
    return NextResponse.json(
      { error: 'Trop de tentatives. Réessayez plus tard.', retryAfter: wait },
      { status: 429, headers: { 'Retry-After': String(wait) } },
    );
  }

  if (!matchesVerificationCode(state, data.code)) {
    // Le compteur de tentatives n'est incrémenté que si l'état n'a pas changé
    // entre-temps (renvoi de code concurrent).
    await prisma.adminPreRegistration.updateMany({
      where: { id: record.id, statut: 'EN_ATTENTE', otpState: record.otpState },
      data: { otpState: JSON.stringify({ ...state, attempts: state.attempts + 1 }) },
    });
    return NextResponse.json({ error: 'Code de vérification incorrect.' }, { status: 400 });
  }

  const passwordHash = await hashPassword(data.password);
  const activation = activationFromStatutPrevu(record.statutPrevu);

  let created;
  try {
    created = await prisma.$transaction(async (tx) => {
      // Consommation atomique : la mise à jour ne réussit que si l'autorisation
      // est encore EN_ATTENTE avec exactement l'état OTP vérifié. Deux
      // inscriptions simultanées ne peuvent donc pas créer deux comptes.
      const consumed = await tx.adminPreRegistration.updateMany({
        where: { id: record.id, statut: 'EN_ATTENTE', otpState: record.otpState },
        data: {
          statut: 'COMPTE_CREE',
          usedAt: new Date(now),
          otpState: null,
          otpIssuedAt: null,
        },
      });
      if (consumed.count !== 1) return null;

      const user = await tx.user.create({
        data: {
          nom: record.nom,
          postNom: record.postNom,
          prenom: record.prenom,
          sexe: data.sexe ?? '',
          email: normalizedEmail,
          telephone: data.telephone || record.telephone,
          passwordHash,
          // Rôle autorisé côté serveur : jamais celui transmis par le navigateur.
          role: record.role,
          fonction: record.fonction,
          typeInstitution: '',
          institutionName: '',
          provinceAdministrative: '',
          provinceEducationnelle: '',
          bureauAffectation: '',
          grade: '',
          dinacope: '',
          profilePhotoUrl: data.profilePhotoUrl || null,
          validationCode: null,
          isActive: activation.isActive,
          userStatus: activation.userStatus,
        },
      });

      await tx.adminPreRegistration.update({
        where: { id: record.id },
        data: { userId: user.id },
      });

      return user;
    });
  } catch (error) {
    if ((error as { code?: string })?.code === 'P2002') {
      return NextResponse.json(
        { error: 'Un compte existe déjà avec cette adresse Gmail.' },
        { status: 409 },
      );
    }
    console.error('[auth/admin-registration] complete_failed', { name: (error as Error)?.name });
    return NextResponse.json(
      { error: 'Une erreur est survenue lors de la création du compte.' },
      { status: 500 },
    );
  }

  if (!created) {
    return NextResponse.json({ error: ADMIN_AUTHORIZATION_USED_MESSAGE }, { status: 409 });
  }

  await logAudit({
    userId: created.id,
    userRole: record.role,
    userName: `${created.prenom} ${created.nom}`.trim(),
    action: 'ADMIN_COMPTE_CREE',
    module: ADMIN_AUDIT_MODULE,
    resource: record.email,
    resourceId: record.id,
    details: `Compte administrateur créé pour ${normalizedEmail} après vérification du code OTP Gmail.`,
    ipAddress: getClientIP(request),
  });

  return NextResponse.json(
    {
      ok: true,
      active: activation.isActive,
      email: normalizedEmail,
      message: activation.isActive
        ? 'Votre compte administrateur est créé. Vous pouvez vous connecter.'
        : 'Votre compte administrateur est créé. Votre accès sera activé par le Super Administrateur de School Manager RDC.',
    },
    { status: 201 },
  );
}
