import { afterEach, describe, expect, it } from 'vitest';
import {
  PRIMARY_OWNER_EMAIL,
  bootstrapOwnerEmail,
  breaksLastSuperAdmin,
  breaksPrimaryOwner,
} from '@/lib/primary-account';

const owner = { role: 'SUPER_ADMIN', isActive: true, isPrimaryOwner: true };
const admin = { role: 'SUPER_ADMIN', isActive: true, isPrimaryOwner: false };
const eleve = { role: 'ELEVE', isActive: true, isPrimaryOwner: false };

describe('protection du compte principal', () => {
  it('refuse la rétrogradation et la désactivation du compte principal', () => {
    expect(breaksPrimaryOwner(owner, { role: 'DIRECTION_ECOLE' })).toBe(true);
    expect(breaksPrimaryOwner(owner, { isActive: false })).toBe(true);
    expect(breaksPrimaryOwner(owner, { role: 'SUPER_ADMIN', isActive: true })).toBe(false);
    expect(breaksPrimaryOwner(owner, { role: 'SUPER_ADMIN' })).toBe(false);
  });

  it('laisse passer les autres comptes', () => {
    expect(breaksPrimaryOwner(admin, { role: 'ELEVE' })).toBe(false);
    expect(breaksPrimaryOwner(eleve, { isActive: false })).toBe(false);
  });
});

describe('dernier SUPER_ADMIN actif', () => {
  it('refuse de retirer le dernier SUPER_ADMIN actif', () => {
    expect(breaksLastSuperAdmin(admin, 0, { role: 'ELEVE' })).toBe(true);
    expect(breaksLastSuperAdmin(admin, 0, { isActive: false })).toBe(true);
  });

  it('autorise dès qu’un autre SUPER_ADMIN actif subsiste', () => {
    expect(breaksLastSuperAdmin(admin, 1, { role: 'ELEVE' })).toBe(false);
    expect(breaksLastSuperAdmin(admin, 2, { isActive: false })).toBe(false);
  });

  it('ignore les comptes qui ne sont pas SUPER_ADMIN actif', () => {
    expect(breaksLastSuperAdmin(eleve, 0, { role: 'PARENT' })).toBe(false);
    expect(breaksLastSuperAdmin({ ...admin, isActive: false }, 0, { role: 'ELEVE' })).toBe(false);
  });
});

describe('email autorisé à l’amorçage', () => {
  afterEach(() => {
    delete process.env.BOOTSTRAP_OWNER_EMAIL;
  });

  it('utilise le Gmail du propriétaire par défaut', () => {
    expect(bootstrapOwnerEmail()).toBe(PRIMARY_OWNER_EMAIL);
  });

  it('accepte une surcharge par variable d’environnement', () => {
    process.env.BOOTSTRAP_OWNER_EMAIL = '  Autre.Proprietaire@gmail.com ';
    expect(bootstrapOwnerEmail()).toBe('autre.proprietaire@gmail.com');
  });
});
