import { NextRequest, NextResponse } from 'next/server';
import { timingSafeEqual } from 'crypto';
import { z } from 'zod';
import prisma from '@/lib/prisma';
import { hashPassword } from '@/lib/auth';
import { bootstrapOwnerEmail } from '@/lib/primary-account';

/**
 * Amorçage ponctuel du premier SUPER_ADMIN sur une base neuve.
 *
 * Protégé par le secret BOOTSTRAP_TOKEN (en-tête `x-bootstrap-token` ou
 * `?token=`) et neutralisé dès qu'un SUPER_ADMIN existe : la route ne peut donc
 * créer qu'un seul compte, et seulement si l'exploitant connaît le jeton.
 * Sans BOOTSTRAP_TOKEN défini, la route répond 503.
 *
 * Seul le Gmail du propriétaire est accepté (BOOTSTRAP_OWNER_EMAIL, par défaut
 * cabrelsamm2822@gmail.com) ; le compte créé est marqué `isPrimaryOwner`.
 */
const schema = z.object({
  email: z.string().trim().toLowerCase().email('Email invalide.'),
  password: z.string().min(8, 'Le mot de passe doit faire au moins 8 caractères.'),
  nom: z.string().trim().min(1).default('Samm'),
  postNom: z.string().trim().optional().default(''),
  prenom: z.string().trim().min(1).default('Cabrel'),
});

function tokenMatches(provided: string | null, expected: string): boolean {
  if (!provided) return false;
  const a = Buffer.from(provided);
  const b = Buffer.from(expected);
  return a.length === b.length && timingSafeEqual(a, b);
}

/**
 * État de l'amorçage, pour n'afficher le bloc d'inscription que lorsqu'il est
 * encore possible de créer le premier SUPER_ADMIN. Aucune donnée sensible.
 */
export async function GET() {
  const ownerEmail = bootstrapOwnerEmail();
  if (!process.env.BOOTSTRAP_TOKEN?.trim()) {
    return NextResponse.json({ enabled: false, superAdminExists: true, ownerEmail });
  }
  const superAdminExists = Boolean(
    await prisma.user.findFirst({ where: { role: 'SUPER_ADMIN' }, select: { id: true } })
  );
  return NextResponse.json({ enabled: true, superAdminExists, ownerEmail });
}

export async function POST(request: NextRequest) {
  const expected = process.env.BOOTSTRAP_TOKEN?.trim();
  if (!expected) {
    return NextResponse.json(
      { error: "Amorçage désactivé : définissez BOOTSTRAP_TOKEN pour l'activer." },
      { status: 503 }
    );
  }

  const provided = request.headers.get('x-bootstrap-token') ?? request.nextUrl.searchParams.get('token');
  if (!tokenMatches(provided, expected)) {
    return NextResponse.json({ error: 'Jeton d’amorçage invalide.' }, { status: 401 });
  }

  const parsed = schema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.issues[0]?.message ?? 'Données invalides.' }, { status: 400 });
  }
  const { email, password, nom, postNom, prenom } = parsed.data;

  // Seul le Gmail du propriétaire peut devenir SUPER_ADMIN par cette route.
  if (email !== bootstrapOwnerEmail()) {
    return NextResponse.json(
      { error: 'Cet email n’est pas celui du propriétaire autorisé à l’amorçage.' },
      { status: 403 }
    );
  }

  const existingSuperAdmin = await prisma.user.findFirst({
    where: { role: 'SUPER_ADMIN' },
    select: { id: true },
  });
  if (existingSuperAdmin) {
    return NextResponse.json(
      { error: 'Un SUPER_ADMIN existe déjà : amorçage fermé.' },
      { status: 409 }
    );
  }

  const existingEmail = await prisma.user.findFirst({
    where: { email: { equals: email, mode: 'insensitive' } },
    select: { id: true },
  });
  if (existingEmail) {
    return NextResponse.json(
      { error: 'Un compte existe déjà avec cet email : changez son rôle manuellement.' },
      { status: 409 }
    );
  }

  const user = await prisma.user.create({
    data: {
      email,
      passwordHash: await hashPassword(password),
      nom,
      postNom,
      prenom,
      role: 'SUPER_ADMIN',
      isPrimaryOwner: true,
      isActive: true,
      userStatus: 'ACTIF',
      validationCode: null,
    },
    select: { id: true, email: true },
  });

  return NextResponse.json({ ok: true, id: user.id, email: user.email }, { status: 201 });
}
