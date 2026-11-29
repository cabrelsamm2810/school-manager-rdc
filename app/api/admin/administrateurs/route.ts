import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import prisma from '@/lib/prisma';
import { hashPassword } from '@/lib/auth';
import { logAudit, getClientIP } from '@/lib/audit';
import { resolveFileUrls } from '@/lib/storage';
import {
  ADMIN_ROLE,
  ADMIN_STATUSES,
  createInvitation,
  generateTemporaryPassword,
  invitationUrl,
  requireSuperAdmin,
  saveProfilePhoto,
  sendInvitationEmail,
  statusFlags,
} from '@/lib/administrateurs';

export const dynamic = 'force-dynamic';

const createSchema = z.object({
  nom: z.string().trim().min(2, 'Le nom est obligatoire.'),
  postNom: z.string().trim().optional().or(z.literal('')),
  prenom: z.string().trim().min(2, 'Le prénom est obligatoire.'),
  email: z.string().trim().toLowerCase().email('L’adresse email est invalide.'),
  telephone: z.string().trim().optional().or(z.literal('')),
  mode: z.enum(['invitation', 'password']),
  password: z.string().optional().or(z.literal('')),
  statut: z.enum(ADMIN_STATUSES).optional(),
});

/**
 * GET /api/admin/administrateurs — liste des administrateurs.
 * Recherche (nom, email, téléphone) et filtre par statut.
 */
export async function GET(request: NextRequest) {
  const guard = await requireSuperAdmin(request);
  if (!guard.ok) return guard.response;

  const { searchParams } = new URL(request.url);
  const search = searchParams.get('search')?.trim() || '';
  const status = searchParams.get('status') || '';

  const where: Record<string, unknown> = { role: ADMIN_ROLE };
  if (status) where.userStatus = status;
  if (search) {
    where.OR = [
      { nom: { contains: search, mode: 'insensitive' } },
      { postNom: { contains: search, mode: 'insensitive' } },
      { prenom: { contains: search, mode: 'insensitive' } },
      { email: { contains: search, mode: 'insensitive' } },
      { telephone: { contains: search, mode: 'insensitive' } },
    ];
  }

  const [administrateurs, grouped] = await Promise.all([
    prisma.user.findMany({
      where,
      select: {
        id: true, nom: true, postNom: true, prenom: true, email: true, telephone: true,
        role: true, isActive: true, userStatus: true, createdAt: true, lastLoginAt: true,
        profilePhotoUrl: true, invitationExpiresAt: true,
      },
      orderBy: [{ createdAt: 'desc' }],
    }),
    prisma.user.groupBy({ by: ['userStatus'], where: { role: ADMIN_ROLE }, _count: true }),
  ]);

  const byStatus: Record<string, number> = {};
  for (const row of grouped) byStatus[row.userStatus] = row._count;

  return NextResponse.json({
    administrateurs: await resolveFileUrls(administrateurs, 'profilePhotoUrl'),
    stats: {
      total: grouped.reduce((sum, row) => sum + row._count, 0),
      actifs: byStatus['ACTIF'] ?? 0,
      enAttente: byStatus['EN_ATTENTE'] ?? 0,
      suspendus: byStatus['SUSPENDU'] ?? 0,
    },
  });
}

/**
 * POST /api/admin/administrateurs — créer un administrateur.
 *
 * Deux modes : invitation sécurisée par email (compte EN_ATTENTE jusqu'à
 * l'acceptation) ou mot de passe temporaire choisi par le Super Administrateur.
 */
export async function POST(request: NextRequest) {
  const guard = await requireSuperAdmin(request);
  if (!guard.ok) return guard.response;

  const formData = await request.formData().catch(() => null);
  if (!formData) {
    return NextResponse.json({ error: 'Requête invalide.' }, { status: 400 });
  }

  const parsed = createSchema.safeParse({
    nom: String(formData.get('nom') ?? ''),
    postNom: String(formData.get('postNom') ?? ''),
    prenom: String(formData.get('prenom') ?? ''),
    email: String(formData.get('email') ?? ''),
    telephone: String(formData.get('telephone') ?? ''),
    mode: String(formData.get('mode') ?? 'invitation'),
    password: String(formData.get('password') ?? ''),
    statut: (formData.get('statut') as string) || undefined,
  });

  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.issues[0]?.message ?? 'Données invalides.' }, { status: 400 });
  }

  const data = parsed.data;

  if (data.mode === 'password' && (!data.password || data.password.length < 8)) {
    return NextResponse.json(
      { error: 'Le mot de passe temporaire doit contenir au moins 8 caractères.' },
      { status: 400 }
    );
  }

  const existing = await prisma.user.findFirst({
    where: { email: { equals: data.email, mode: 'insensitive' } },
    select: { id: true },
  });
  if (existing) {
    return NextResponse.json({ error: 'Un compte existe déjà avec cette adresse email.' }, { status: 409 });
  }

  // ── Photo de profil (facultative) ──
  let profilePhotoUrl: string | null = null;
  const photo = formData.get('photo');
  if (photo instanceof File && photo.size > 0) {
    const saved = await saveProfilePhoto(photo, data.email.split('@')[0]);
    if (saved.error) return NextResponse.json({ error: saved.error }, { status: 400 });
    profilePhotoUrl = saved.storedUrl ?? null;
  }

  // ── Statut et mot de passe ──
  const isInvitation = data.mode === 'invitation';
  const statut = isInvitation ? 'EN_ATTENTE' : (data.statut ?? 'ACTIF');
  const flags = statusFlags(statut as (typeof ADMIN_STATUSES)[number]);
  const passwordHash = await hashPassword(
    isInvitation ? generateTemporaryPassword() : (data.password as string)
  );
  const invitation = isInvitation ? createInvitation() : null;

  const created = await prisma.user.create({
    data: {
      nom: data.nom,
      postNom: data.postNom ?? '',
      prenom: data.prenom,
      email: data.email,
      telephone: data.telephone ?? '',
      passwordHash,
      role: ADMIN_ROLE,
      profilePhotoUrl,
      isActive: flags.isActive,
      userStatus: flags.userStatus,
      invitationToken: invitation?.hashed ?? null,
      invitationExpiresAt: invitation?.expiresAt ?? null,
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
    action: 'CREATE_ADMIN',
    module: 'administrateurs',
    resource: 'user',
    resourceId: created.id,
    details: `Création de l’administrateur ${data.prenom} ${data.nom} (${data.email}) — ${isInvitation ? 'invitation' : 'mot de passe temporaire'}`,
    ipAddress: getClientIP(request),
  });

  let lien: string | undefined;
  let emailSent: boolean | undefined;
  if (invitation) {
    lien = invitationUrl(request, invitation.token);
    emailSent = await sendInvitationEmail({
      email: created.email,
      nom: `${created.prenom} ${created.nom}`.trim(),
      lien,
      expireLe: invitation.expiresAt,
    });
  }

  return NextResponse.json(
    { ok: true, administrateur: created, invitationUrl: lien, emailSent },
    { status: 201 }
  );
}
