import { NextRequest, NextResponse } from 'next/server';
import prisma from '@/lib/prisma';
import { hashPassword } from '@/lib/auth';
import { logAudit, getClientIP } from '@/lib/audit';
import { ADMIN_ROLE, hashToken, saveProfilePhoto } from '@/lib/administrateurs';

export const dynamic = 'force-dynamic';

/**
 * POST /api/auth/invitation/accept — l'administrateur invité confirme son
 * adresse, définit son mot de passe et (facultativement) sa photo de profil.
 * Le jeton est à usage unique : il est effacé à l'activation.
 */
export async function POST(request: NextRequest) {
  const formData = await request.formData().catch(() => null);
  if (!formData) {
    return NextResponse.json({ error: 'Requête invalide.' }, { status: 400 });
  }

  const token = String(formData.get('token') ?? '').trim();
  const password = String(formData.get('password') ?? '');
  if (!token) {
    return NextResponse.json({ error: 'Lien d’invitation incomplet.' }, { status: 400 });
  }
  if (password.length < 8) {
    return NextResponse.json(
      { error: 'Le mot de passe doit contenir au moins 8 caractères.' },
      { status: 400 }
    );
  }

  const invited = await prisma.user.findFirst({
    where: {
      invitationToken: hashToken(token),
      role: ADMIN_ROLE,
      // Un compte suspendu ne peut pas se réactiver avec son lien.
      userStatus: 'EN_ATTENTE',
      invitationExpiresAt: { gt: new Date() },
    },
    select: { id: true, nom: true, prenom: true, email: true },
  });

  if (!invited) {
    return NextResponse.json({ error: 'Ce lien d’invitation est invalide ou expiré.' }, { status: 404 });
  }

  let profilePhotoUrl: string | undefined;
  const photo = formData.get('photo');
  if (photo instanceof File && photo.size > 0) {
    const saved = await saveProfilePhoto(photo, invited.email.split('@')[0]);
    if (saved.error) return NextResponse.json({ error: saved.error }, { status: 400 });
    profilePhotoUrl = saved.storedUrl;
  }

  // Consommation atomique : deux acceptations concurrentes ne peuvent pas
  // toutes les deux réussir (le jeton n'est utilisable qu'une seule fois).
  const consumed = await prisma.user.updateMany({
    where: {
      id: invited.id,
      invitationToken: hashToken(token),
      userStatus: 'EN_ATTENTE',
      invitationExpiresAt: { gt: new Date() },
    },
    data: {
      passwordHash: await hashPassword(password),
      isActive: true,
      userStatus: 'ACTIF',
      invitationToken: null,
      invitationExpiresAt: null,
      ...(profilePhotoUrl ? { profilePhotoUrl } : {}),
    },
  });

  if (consumed.count !== 1) {
    return NextResponse.json({ error: 'Ce lien d’invitation est invalide ou expiré.' }, { status: 404 });
  }

  await logAudit({
    userId: invited.id,
    userRole: ADMIN_ROLE,
    userName: `${invited.prenom} ${invited.nom}`.trim(),
    action: 'ACCEPT_INVITATION',
    module: 'administrateurs',
    resource: 'user',
    resourceId: invited.id,
    details: `Invitation acceptée — mot de passe défini par l’administrateur`,
    ipAddress: getClientIP(request),
  });

  return NextResponse.json({ ok: true, email: invited.email });
}
