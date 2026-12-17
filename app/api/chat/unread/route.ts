import { NextRequest, NextResponse } from 'next/server';
import prisma from '@/lib/prisma';
import { getSessionUser } from '@/lib/session-user';

/**
 * Nombre total de messages non lus de l'utilisateur connecté.
 * Réponse volontairement minimale : c'est le badge de l'onglet Chat.
 */
export async function GET(request: NextRequest) {
  const currentUser = await getSessionUser(request);
  if (!currentUser) {
    return NextResponse.json({ error: 'Connexion requise.' }, { status: 401 });
  }

  const count = await prisma.chatMessage.count({
    where: {
      read: false,
      senderId: { not: currentUser.id },
      conversation: {
        OR: [{ user1Id: currentUser.id }, { user2Id: currentUser.id }],
      },
    },
  });

  return NextResponse.json({ count });
}
