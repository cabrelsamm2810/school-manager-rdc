import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import prisma from '@/lib/prisma';
import { logAudit, getClientIP } from '@/lib/audit';
import { resolveFileUrl } from '@/lib/storage';
import { ADMIN_ROLE, ADMIN_STATUSES, requireSuperAdmin, statusFlags } from '@/lib/administrateurs';

export const dynamic = 'force-dynamic';

const updateSchema = z.object({
  nom: z.string().trim().min(2, 'Le nom est obligatoire.').optional(),
  postNom: z.string().trim().optional().or(z.literal('')),
  prenom: z.string().trim().min(2, 'Le prénom est obligatoire.').optional(),
  email: z.string().trim().toLowerCase().email('L’adresse email est invalide.').optional(),
  telephone: z.string().trim().optional().or(z.literal('')),
  statut: z.enum(ADMIN_STATUSES).optional(),
});

/** Charge un administrateur en vérifiant qu'il ne s'agit pas d'un autre rôle. */
async function findAdmin(id: string) {
  return prisma.user.findFirst({
    where: { id, role: ADMIN_ROLE },
    select: {
      id: true, nom: true, postNom: true, prenom: true, email: true, telephone: true,
      role: true, isActive: true, userStatus: true, createdAt: true, updatedAt: true,
      lastLoginAt: true, profilePhotoUrl: true, invitationExpiresAt: true,
    },
  });
}

/**
 * GET /api/admin/administrateurs/[id] — fiche complète + historique des actions.
 */
export async function GET(request: NextRequest, { params }: { params: { id: string } }) {
  const guard = await requireSuperAdmin(request);
  if (!guard.ok) return guard.response;

  const administrateur = await findAdmin(params.id);
  if (!administrateur) {
    return NextResponse.json({ error: 'Administrateur introuvable.' }, { status: 404 });
  }

  const logs = await prisma.auditLog.findMany({
    where: { OR: [{ resourceId: administrateur.id }, { userId: administrateur.id }] },
    orderBy: { createdAt: 'desc' },
    take: 40,
    select: {
      id: true, userId: true, userName: true, userRole: true,
      action: true, module: true, result: true, details: true, createdAt: true,
    },
  });

  return NextResponse.json({
    administrateur: {
      ...administrateur,
      profilePhotoUrl: await resolveFileUrl(administrateur.profilePhotoUrl),
    },
    historique: logs.map((log) => ({
      ...log,
      direction: log.userId === administrateur.id ? 'par' : 'sur',
    })),
  });
}

/**
 * PATCH /api/admin/administrateurs/[id] — modifier le profil ou le statut.
 * Le rôle n'est jamais modifiable par cette route.
 */
export async function PATCH(request: NextRequest, { params }: { params: { id: string } }) {
  const guard = await requireSuperAdmin(request);
  if (!guard.ok) return guard.response;

  const body = await request.json().catch(() => null);
  const parsed = updateSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.issues[0]?.message ?? 'Données invalides.' }, { status: 400 });
  }

  const target = await findAdmin(params.id);
  if (!target) {
    return NextResponse.json({ error: 'Administrateur introuvable.' }, { status: 404 });
  }

  const data = parsed.data;

  if (data.email && data.email !== target.email) {
    const duplicate = await prisma.user.findFirst({
      where: { email: { equals: data.email, mode: 'insensitive' }, NOT: { id: target.id } },
      select: { id: true },
    });
    if (duplicate) {
      return NextResponse.json({ error: 'Un compte existe déjà avec cette adresse email.' }, { status: 409 });
    }
  }

  const flags = data.statut ? statusFlags(data.statut) : null;
  const statutChanged = flags !== null && flags.userStatus !== target.userStatus;

  // Un compte en attente n'a pas encore choisi son mot de passe : le passer
  // ACTIF supprimerait son invitation et le rendrait inutilisable.
  if (flags?.isActive && target.userStatus === 'EN_ATTENTE') {
    return NextResponse.json(
      { error: 'Ce compte attend l’acceptation de son invitation. Utilisez « Réinitialiser » pour le réactiver.' },
      { status: 409 }
    );
  }

  const updated = await prisma.user.update({
    where: { id: target.id },
    data: {
      ...(data.nom !== undefined ? { nom: data.nom } : {}),
      ...(data.postNom !== undefined ? { postNom: data.postNom ?? '' } : {}),
      ...(data.prenom !== undefined ? { prenom: data.prenom } : {}),
      ...(data.email !== undefined ? { email: data.email } : {}),
      ...(data.telephone !== undefined ? { telephone: data.telephone ?? '' } : {}),
      ...(flags ? { userStatus: flags.userStatus, isActive: flags.isActive } : {}),
      // Tout changement de statut invalide le lien d'invitation en cours.
      ...(flags ? { invitationToken: null, invitationExpiresAt: null } : {}),
    },
    select: {
      id: true, nom: true, postNom: true, prenom: true, email: true, telephone: true,
      role: true, isActive: true, userStatus: true, createdAt: true, lastLoginAt: true,
      profilePhotoUrl: true,
    },
  });

  await logAudit({
    userId: guard.user.id,
    userRole: guard.user.role,
    userName: `${guard.user.prenom} ${guard.user.nom}`.trim(),
    action: statutChanged ? 'UPDATE_ADMIN_STATUS' : 'UPDATE_ADMIN',
    module: 'administrateurs',
    resource: 'user',
    resourceId: target.id,
    details: statutChanged
      ? `Statut de ${target.prenom} ${target.nom} : ${target.userStatus} → ${flags?.userStatus}`
      : `Profil de ${target.prenom} ${target.nom} modifié`,
    ipAddress: getClientIP(request),
  });

  return NextResponse.json({
    ok: true,
    administrateur: { ...updated, profilePhotoUrl: await resolveFileUrl(updated.profilePhotoUrl) },
  });
}
