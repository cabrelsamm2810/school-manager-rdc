import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { getSessionUser } from '@/lib/session-user';
import { getClientIP, logAudit } from '@/lib/audit';
import { auditActor, requireSuperAdmin } from '@/lib/admin-management';
import { loadHymneView, upsertHymneSettings } from '@/lib/hymne-settings';

export const dynamic = 'force-dynamic';

/**
 * Module « Patriotisme et citoyenneté » — hymne national.
 *
 * GET   : tout utilisateur authentifié (élève, enseignant, responsable…).
 *         Si le Super Administrateur a rendu le contenu indisponible, seule
 *         une réponse minimale est renvoyée aux autres rôles.
 * PATCH : Super Administrateur uniquement — informations du module et
 *         disponibilité. Les paroles officielles ne sont pas modifiables.
 */
const settingsSchema = z.object({
  titre: z.string().trim().min(1, 'Le titre est obligatoire.').max(120),
  sousTitre: z.string().trim().max(120).default(''),
  introduction: z.string().trim().max(2000).default(''),
  auteurParoles: z.string().trim().max(160).default(''),
  compositeur: z.string().trim().max(160).default(''),
  anneeAdoption: z.string().trim().max(160).default(''),
  isAvailable: z.boolean(),
});

export async function GET(request: NextRequest) {
  const user = await getSessionUser(request);
  if (!user) return NextResponse.json({ error: 'Non authentifié.' }, { status: 401 });

  const hymne = await loadHymneView();
  if (!hymne.isAvailable && user.role !== 'SUPER_ADMIN') {
    return NextResponse.json({ available: false, titre: hymne.titre });
  }

  return NextResponse.json({ available: true, hymne });
}

export async function PATCH(request: NextRequest) {
  const guard = await requireSuperAdmin(request);
  if (!guard.ok) return guard.response;

  const parsed = settingsSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.issues[0]?.message ?? 'Données invalides.' }, { status: 400 });
  }

  const updated = await upsertHymneSettings({
    ...parsed.data,
    updatedById: guard.user.id,
    updatedByName: `${guard.user.prenom} ${guard.user.nom}`.trim(),
  });

  await logAudit({
    ...auditActor(guard.user),
    action: 'HYMNE_MODIFIE',
    module: 'hymne_national',
    resource: 'hymne-national',
    resourceId: 'hymne-national',
    details: `Informations du module « Patriotisme et citoyenneté » mises à jour (contenu ${updated.isAvailable ? 'disponible' : 'indisponible'}).`,
    ipAddress: getClientIP(request),
  });

  return NextResponse.json({ ok: true, hymne: await loadHymneView() });
}
