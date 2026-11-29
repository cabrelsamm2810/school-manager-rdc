import { NextRequest, NextResponse } from 'next/server';
import prisma from '@/lib/prisma';
import { resolveFileUrl } from '@/lib/storage';
import { ADMIN_ROLE, hashToken } from '@/lib/administrateurs';

export const dynamic = 'force-dynamic';

/**
 * GET /api/auth/invitation?token=… — informations affichées sur la page
 * d'activation d'un administrateur invité. Seul le détenteur du lien (jeton
 * aléatoire de 64 caractères, valable 7 jours) obtient ces données.
 */
export async function GET(request: NextRequest) {
  const token = new URL(request.url).searchParams.get('token')?.trim();
  if (!token) {
    return NextResponse.json({ error: 'Lien d’invitation incomplet.' }, { status: 400 });
  }

  const user = await prisma.user.findFirst({
    where: {
      invitationToken: hashToken(token),
      role: ADMIN_ROLE,
      invitationExpiresAt: { gt: new Date() },
    },
    select: {
      nom: true, postNom: true, prenom: true, email: true,
      telephone: true, profilePhotoUrl: true, invitationExpiresAt: true,
    },
  });

  if (!user) {
    return NextResponse.json({ error: 'Ce lien d’invitation est invalide ou expiré.' }, { status: 404 });
  }

  return NextResponse.json({
    invitation: {
      nom: user.nom,
      postNom: user.postNom,
      prenom: user.prenom,
      email: user.email,
      telephone: user.telephone,
      profilePhotoUrl: await resolveFileUrl(user.profilePhotoUrl),
      expiresAt: user.invitationExpiresAt,
    },
  });
}
