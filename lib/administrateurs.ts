import 'server-only';
import { NextRequest, NextResponse } from 'next/server';
import { createHash, randomBytes, randomInt } from 'crypto';
import { getSessionUser } from '@/lib/session-user';
import { sendAdminInvitation } from '@/lib/mail';
import { uploadFile } from '@/lib/storage';
import { validatePhotoFile } from '@/lib/file-validation';

/**
 * Module « Administrateurs » — réservé au Super Administrateur.
 *
 * Un administrateur est un compte de rôle ADMIN_SCHOOL_MANAGER_RDC. Il ne peut
 * ni créer d'autre administrateur, ni modifier son rôle : toutes ces routes
 * exigent le rôle SUPER_ADMIN et le vérifient côté serveur.
 */

export const ADMIN_ROLE = 'ADMIN_SCHOOL_MANAGER_RDC';

/** Durée de validité d'un lien d'invitation. */
export const INVITATION_TTL_MS = 7 * 24 * 60 * 60 * 1000;

export const ADMIN_STATUSES = ['EN_ATTENTE', 'ACTIF', 'SUSPENDU'] as const;
export type AdminStatus = (typeof ADMIN_STATUSES)[number];

/** Statut → indicateurs de connexion du modèle User. */
export function statusFlags(status: AdminStatus): { userStatus: string; isActive: boolean } {
  return { userStatus: status, isActive: status === 'ACTIF' };
}

export type SuperAdminGuard =
  | { ok: true; user: NonNullable<Awaited<ReturnType<typeof getSessionUser>>> }
  | { ok: false; response: NextResponse };

/** Vérifie que l'appelant est authentifié et Super Administrateur. */
export async function requireSuperAdmin(request: NextRequest): Promise<SuperAdminGuard> {
  const user = await getSessionUser(request);
  if (!user) {
    return { ok: false, response: NextResponse.json({ error: 'Non authentifié.' }, { status: 401 }) };
  }
  if (user.role !== 'SUPER_ADMIN') {
    return {
      ok: false,
      response: NextResponse.json(
        { error: 'Seul le Super Administrateur peut gérer les administrateurs.' },
        { status: 403 }
      ),
    };
  }
  return { ok: true, user };
}

/** Empreinte du jeton d'invitation : la base ne contient jamais le jeton brut. */
export function hashToken(token: string): string {
  return createHash('sha256').update(token).digest('hex');
}

/** Génère un jeton d'invitation à usage unique. */
export function createInvitation() {
  const token = randomBytes(32).toString('hex');
  return { token, hashed: hashToken(token), expiresAt: new Date(Date.now() + INVITATION_TTL_MS) };
}

/** Mot de passe temporaire lisible (sans caractères ambigus). */
export function generateTemporaryPassword(): string {
  const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789';
  let password = '';
  for (let i = 0; i < 12; i += 1) password += alphabet[randomInt(0, alphabet.length)];
  return password;
}

/** Origine publique de l'application (le proxy transmet l'hôte réel). */
export function publicOrigin(request: NextRequest): string {
  const host = request.headers.get('x-forwarded-host') ?? request.headers.get('host');
  const proto = request.headers.get('x-forwarded-proto') ?? 'https';
  if (host) return `${proto}://${host}`;
  const configured = process.env.NEXT_PUBLIC_APP_URL?.trim();
  if (configured) return configured.replace(/\/+$/, '');
  return new URL(request.url).origin;
}

export function invitationUrl(request: NextRequest, token: string): string {
  return `${publicOrigin(request)}/invitation?token=${token}`;
}

/**
 * Envoie l'invitation par email. Ne lève jamais : l'écran affiche le lien
 * même si le SMTP est indisponible.
 */
export async function sendInvitationEmail(opts: {
  email: string;
  nom: string;
  lien: string;
  expireLe: Date;
}): Promise<boolean> {
  try {
    await sendAdminInvitation(opts);
    return true;
  } catch (error) {
    console.error('[administrateurs] Envoi de l’invitation impossible :', (error as Error).message);
    return false;
  }
}

/** Enregistre une photo de profil (publique) et retourne son URL stockée. */
export async function saveProfilePhoto(
  file: File,
  slug: string
): Promise<{ storedUrl?: string; error?: string }> {
  const invalid = validatePhotoFile(file);
  if (invalid) return { error: invalid };

  // Extension déduite du type MIME validé, jamais du nom de fichier : un
  // fichier nommé « x.html » servi depuis /uploads s'exécuterait en HTML.
  const MIME_EXTENSIONS: Record<string, string> = {
    'image/jpeg': 'jpg',
    'image/png': 'png',
    'image/webp': 'webp',
    'image/gif': 'gif',
  };
  const ext = MIME_EXTENSIONS[file.type] ?? 'jpg';
  const bytes = Buffer.from(await file.arrayBuffer());
  const { storedUrl } = await uploadFile(
    'profile-photos',
    `${slug}-${Date.now()}.${ext}`,
    bytes,
    file.type || 'image/jpeg',
    true
  );
  return { storedUrl };
}
