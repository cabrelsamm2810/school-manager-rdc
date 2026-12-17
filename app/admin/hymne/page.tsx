import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import prisma from '@/lib/prisma';
import { ModulePage } from '@/components/ModulePage';
import { HymneAdmin } from '@/components/admin/hymne/HymneAdmin';
import { loadHymneView } from '@/lib/hymne-settings';

export const dynamic = 'force-dynamic';

/**
 * Administration du module « Patriotisme et citoyenneté » — Super Administrateur.
 *
 * Double contrôle : `lib/route-access.ts` (middleware) puis cette vérification
 * serveur (session + rôle relus en base). L'API `/api/hymne` applique la même
 * règle via `requireSuperAdmin`.
 */
export default async function AdminHymnePage() {
  const sessionId = cookies().get(process.env.SESSION_COOKIE_NAME || 'school_manager_session')?.value;
  const user = sessionId
    ? await prisma.user.findFirst({
        where: { id: sessionId, isActive: true },
        select: { id: true, role: true },
      })
    : null;

  if (!user) redirect('/login');
  if (user.role !== 'SUPER_ADMIN') redirect('/access-denied');

  const hymne = await loadHymneView();

  return (
    <ModulePage
      icon="music"
      eyebrow="Administration technique"
      title="Hymne national — contenu"
      description="Fichiers audio, informations affichées et disponibilité du module « Patriotisme et citoyenneté »."
    >
      <HymneAdmin initial={hymne} />
    </ModulePage>
  );
}
