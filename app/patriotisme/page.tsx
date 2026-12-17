import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import prisma from '@/lib/prisma';
import { ModulePage } from '@/components/ModulePage';
import { HymneModule } from '@/components/patriotisme/HymneModule';
import { loadHymneView } from '@/lib/hymne-settings';

export const dynamic = 'force-dynamic';

/**
 * Rubrique « Patriotisme et citoyenneté » — hymne national de la RDC.
 *
 * Ouverte à tous les utilisateurs connectés (élèves, enseignants, parents,
 * responsables scolaires). Les paroles sont rendues côté serveur : la page est
 * lisible même si le réseau est lent, et aucun chargement supplémentaire n'est
 * nécessaire pour afficher le texte.
 */
export default async function PatriotismePage() {
  const sessionId = cookies().get(process.env.SESSION_COOKIE_NAME || 'school_manager_session')?.value;
  const user = sessionId
    ? await prisma.user.findFirst({
        where: { id: sessionId, isActive: true },
        select: { id: true, role: true },
      })
    : null;

  if (!user) redirect('/login');

  const hymne = await loadHymneView();
  const isSuperAdmin = user.role === 'SUPER_ADMIN';

  if (!hymne.isAvailable && !isSuperAdmin) {
    return (
      <ModulePage
        icon="music"
        eyebrow="Patriotisme et citoyenneté"
        title={hymne.titre}
        description="Hymne national de la République démocratique du Congo."
      >
        <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-10 text-center">
          <p className="text-base font-semibold text-slate-700">Contenu momentanément indisponible</p>
          <p className="mt-2 text-sm text-slate-500">
            L’administration a suspendu la publication de ce module. Merci de réessayer plus tard.
          </p>
        </div>
      </ModulePage>
    );
  }

  return (
    <ModulePage
      icon="music"
      eyebrow="Patriotisme et citoyenneté"
      title={hymne.titre}
      description="Hymne national de la République démocratique du Congo — écoute, lecture à haute voix et paroles officielles."
    >
      {!hymne.isAvailable && isSuperAdmin && (
        <p className="mb-4 rounded-xl bg-amber-50 px-4 py-3 text-sm text-amber-800">
          Ce contenu est actuellement masqué aux autres utilisateurs. Vous le voyez en tant que Super Administrateur.
        </p>
      )}
      <HymneModule hymne={hymne} />
    </ModulePage>
  );
}
