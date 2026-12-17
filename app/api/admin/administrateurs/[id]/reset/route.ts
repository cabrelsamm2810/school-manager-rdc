import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import prisma from '@/lib/prisma';
import { hashPassword } from '@/lib/auth';
import { logAudit, getClientIP } from '@/lib/audit';
import {
  ADMIN_ROLE,
  createInvitation,
  generateTemporaryPassword,
  invitationUrl,
  requireSuperAdmin,
  sendInvitationEmail,
} from '@/lib/administrateurs';

export const dynamic = 'force-dynamic';

const resetSchema = z.object({ mode: z.enum(['invitation', 'password']) });

/**
 * POST /api/admin/administrateurs/[id]/reset — réinitialiser les accès.
 *
 * - `invitation` : nouveau lien sécurisé, compte remis en attente.
 * - `password`   : mot de passe temporaire généré, compte réactivé.
 */
export async function POST(request: NextRequest, { params }: { params: { id: string } }) {
  const guard = await requireSuperAdmin(request);
  if (!guard.ok) return guard.response;

  const body = await request.json().catch(() => null);
  const parsed = resetSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: 'Mode de réinitialisation invalide.' }, { status: 400 });
  }

  const target = await prisma.user.findFirst({
    where: { id: params.id, role: ADMIN_ROLE },
    select: { id: true, nom: true, prenom: true, email: true },
  });
  if (!target) {
    return NextResponse.json({ error: 'Administrateur introuvable.' }, { status: 404 });
  }

  let temporaryPassword: string | undefined;
  let lien: string | undefined;
  let emailSent: boolean | undefined;

  if (parsed.data.mode === 'invitation') {
    const invitation = createInvitation();
    await prisma.user.update({
      where: { id: target.id },
      data: {
        userStatus: 'EN_ATTENTE',
        isActive: false,
        // L'ancien mot de passe ne doit plus pouvoir être réutilisé si le
        // compte est réactivé plus tard.
        passwordHash: await hashPassword(generateTemporaryPassword()),
        invitationToken: invitation.hashed,
        invitationExpiresAt: invitation.expiresAt,
      },
    });
    lien = invitationUrl(request, invitation.token);
    emailSent = await sendInvitationEmail({
      email: target.email,
      nom: `${target.prenom} ${target.nom}`.trim(),
      lien,
      expireLe: invitation.expiresAt,
    });
  } else {
    temporaryPassword = generateTemporaryPassword();
    await prisma.user.update({
      where: { id: target.id },
      data: {
        passwordHash: await hashPassword(temporaryPassword),
        userStatus: 'ACTIF',
        isActive: true,
        invitationToken: null,
        invitationExpiresAt: null,
      },
    });
  }

  await logAudit({
    userId: guard.user.id,
    userRole: guard.user.role,
    userName: `${guard.user.prenom} ${guard.user.nom}`.trim(),
    action: 'RESET_ADMIN_ACCESS',
    module: 'administrateurs',
    resource: 'user',
    resourceId: target.id,
    details:
      parsed.data.mode === 'invitation'
        ? `Nouvelle invitation envoyée à ${target.email}`
        : `Mot de passe temporaire régénéré pour ${target.email}`,
    ipAddress: getClientIP(request),
  });

  return NextResponse.json({ ok: true, mode: parsed.data.mode, temporaryPassword, invitationUrl: lien, emailSent });
}
