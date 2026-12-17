/**
 * Protection du compte principal du propriétaire de School Manager RDC.
 *
 * Le premier SUPER_ADMIN créé par l'amorçage est marqué `isPrimaryOwner` :
 * il ne peut être ni rétrogradé, ni désactivé, ni supprimé par une autre
 * session, même SUPER_ADMIN. Indépendamment de ce marquage, l'application
 * refuse toujours de laisser zéro SUPER_ADMIN actif.
 *
 * Module pur (sans Prisma) pour rester testable.
 */

/** Propriétaire autorisé à l'amorçage, sauf surcharge par BOOTSTRAP_OWNER_EMAIL. */
export const PRIMARY_OWNER_EMAIL = 'cabrelsamm2822@gmail.com';

export const PRIMARY_OWNER_LOCKED =
  'Le compte principal du propriétaire ne peut être ni rétrogradé, ni désactivé, ni supprimé.';
export const LAST_SUPER_ADMIN_LOCKED = 'Il doit rester au moins un SUPER_ADMIN actif.';

/** Email autorisé à créer le premier SUPER_ADMIN (insensible à la casse). */
export function bootstrapOwnerEmail(): string {
  return (process.env.BOOTSTRAP_OWNER_EMAIL?.trim() || PRIMARY_OWNER_EMAIL).toLowerCase();
}

export type AccountTarget = {
  role: string;
  isActive: boolean;
  isPrimaryOwner: boolean;
};

export type AccountChange = {
  role?: string;
  isActive?: boolean;
};

/**
 * Vrai si la modification touche le compte principal dans un sens interdit
 * (changement de rôle, désactivation, suppression).
 */
export function breaksPrimaryOwner(target: AccountTarget, change: AccountChange): boolean {
  if (!target.isPrimaryOwner) return false;
  if (change.role !== undefined && change.role !== target.role) return true;
  return change.isActive === false;
}

/**
 * Vrai si la modification retirerait le dernier SUPER_ADMIN actif.
 * `remainingActiveSuperAdmins` exclut la cible.
 */
export function breaksLastSuperAdmin(
  target: AccountTarget,
  remainingActiveSuperAdmins: number,
  change: AccountChange
): boolean {
  if (target.role !== 'SUPER_ADMIN' || !target.isActive) return false;
  const keepsSuperAdmin = change.role === undefined || change.role === 'SUPER_ADMIN';
  const keepsActive = change.isActive !== false;
  if (keepsSuperAdmin && keepsActive) return false;
  return remainingActiveSuperAdmins <= 0;
}
