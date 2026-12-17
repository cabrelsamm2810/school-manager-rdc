import prisma from '@/lib/prisma';
import type { AdminPreRegistration } from '@prisma/client';
import {
  evaluateAdminGmailAccess,
  normalizeEmail,
  type AdminAccessVerdict,
} from '@/lib/admin-registration';

/**
 * Chargement serveur d'une autorisation Gmail pour le parcours d'inscription
 * administrateur : l'autorisation ET l'existence d'un compte sont vérifiées
 * ensemble, car une autorisation ne peut servir qu'une seule fois.
 */
export type LoadedAuthorization = {
  normalizedEmail: string;
  record: AdminPreRegistration | null;
  verdict: AdminAccessVerdict;
};

export async function loadAdminAuthorization(email: string): Promise<LoadedAuthorization> {
  const normalizedEmail = normalizeEmail(email);
  const [record, existingUser] = await Promise.all([
    prisma.adminPreRegistration.findFirst({
      where: { email: { equals: normalizedEmail, mode: 'insensitive' } },
    }),
    prisma.user.findFirst({
      where: { email: { equals: normalizedEmail, mode: 'insensitive' } },
      select: { id: true },
    }),
  ]);

  const verdict = evaluateAdminGmailAccess(record, {
    email: normalizedEmail,
    hasAccount: Boolean(existingUser),
  });

  return { normalizedEmail, record, verdict };
}
