import { NextRequest, NextResponse } from 'next/server';
import { getClientIP, logAudit } from '@/lib/audit';
import { auditActor, requireSuperAdmin } from '@/lib/admin-management';
import { deleteFile, uploadFile } from '@/lib/storage';
import { isCustomHymneAudio, loadHymneView, readHymneSettings, upsertHymneSettings } from '@/lib/hymne-settings';
import {
  HYMNE_AUDIO_MAX_SIZE,
  HYMNE_AUDIO_VERSIONS,
  HYMNE_DEFAULT_AUDIO_CREDIT,
  HYMNE_DEFAULT_AUDIO_URL,
  type HymneAudioVersion,
} from '@/lib/hymne-national';

export const dynamic = 'force-dynamic';

/**
 * Fichiers audio du module « Patriotisme et citoyenneté ».
 *
 * POST   : téléverse (ou remplace) la version chantée ou instrumentale.
 * DELETE : revient au fichier livré avec l'application (version chantée) ou
 *          retire la version instrumentale.
 *
 * Réservé au Super Administrateur : seul un enregistrement aux droits
 * d'utilisation vérifiés doit être publié.
 */
const EXTENSIONS: Record<string, string> = {
  'audio/mpeg': 'mp3',
  'audio/mp3': 'mp3',
  'audio/mp4': 'm4a',
  'audio/aac': 'aac',
  'audio/wav': 'wav',
  'audio/x-wav': 'wav',
  'audio/ogg': 'ogg',
  'audio/webm': 'webm',
};

/** Certains sélecteurs mobiles envoient `application/octet-stream` : l'extension tranche alors. */
const ALLOWED_EXTENSIONS = ['mp3', 'm4a', 'mp4', 'aac', 'wav', 'ogg', 'webm'];

const MIME_BY_EXTENSION: Record<string, string> = {
  mp3: 'audio/mpeg',
  m4a: 'audio/mp4',
  mp4: 'audio/mp4',
  aac: 'audio/aac',
  wav: 'audio/wav',
  ogg: 'audio/ogg',
  webm: 'audio/webm',
};

function resolveAudioFile(file: File): { extension: string; contentType: string } | null {
  const extension = EXTENSIONS[file.type];
  if (extension) return { extension, contentType: file.type };

  const fromName = (file.name.split('.').pop() || '').toLowerCase();
  if (!ALLOWED_EXTENSIONS.includes(fromName)) return null;
  const normalized = fromName === 'mp4' ? 'm4a' : fromName;
  return { extension: normalized, contentType: MIME_BY_EXTENSION[normalized] ?? 'audio/mpeg' };
}

function isVersion(value: unknown): value is HymneAudioVersion {
  return typeof value === 'string' && (HYMNE_AUDIO_VERSIONS as readonly string[]).includes(value);
}

export async function POST(request: NextRequest) {
  const guard = await requireSuperAdmin(request);
  if (!guard.ok) return guard.response;

  const formData = await request.formData().catch(() => null);
  if (!formData) return NextResponse.json({ error: 'Requête invalide.' }, { status: 400 });

  const version = formData.get('version');
  if (!isVersion(version)) {
    return NextResponse.json({ error: 'Version audio inconnue.' }, { status: 400 });
  }

  const file = formData.get('file');
  if (!(file instanceof File) || file.size === 0) {
    return NextResponse.json({ error: 'Aucun fichier audio reçu.' }, { status: 400 });
  }
  const audioFile = resolveAudioFile(file);
  if (!audioFile) {
    return NextResponse.json(
      { error: 'Format audio non supporté. Utilisez MP3, M4A/AAC, WAV, OGG ou WebM.' },
      { status: 400 },
    );
  }
  if (file.size > HYMNE_AUDIO_MAX_SIZE) {
    return NextResponse.json(
      { error: `Le fichier dépasse ${Math.round(HYMNE_AUDIO_MAX_SIZE / (1024 * 1024))} Mo.` },
      { status: 400 },
    );
  }

  const creditField = formData.get('credit');
  const credit = typeof creditField === 'string' ? creditField.trim().slice(0, 200) : '';

  const bytes = Buffer.from(await file.arrayBuffer());

  const { storedUrl } = await uploadFile(
    'hymne-national',
    `hymne-${version}-${Date.now()}.${audioFile.extension}`,
    bytes,
    audioFile.contentType,
  );

  const previous = await readHymneSettings();
  const previousUrl = version === 'chante' ? previous.audioChanteUrl : previous.audioInstrumentalUrl;
  const actorName = `${guard.user.prenom} ${guard.user.nom}`.trim();
  const defaultCredit = `Fichier téléversé par ${actorName || 'le Super Administrateur'}`;

  await upsertHymneSettings(
    version === 'chante'
      ? { audioChanteUrl: storedUrl, audioChanteCredit: credit || defaultCredit, updatedById: guard.user.id, updatedByName: actorName }
      : { audioInstrumentalUrl: storedUrl, audioInstrumentalCredit: credit || defaultCredit, updatedById: guard.user.id, updatedByName: actorName },
  );

  // L'ancien fichier n'est supprimé qu'une fois le nouveau enregistré.
  if (isCustomHymneAudio(previousUrl) && previousUrl !== storedUrl) {
    await deleteFile(previousUrl).catch(() => undefined);
  }

  await logAudit({
    ...auditActor(guard.user),
    action: 'HYMNE_AUDIO_TELEVERSE',
    module: 'hymne_national',
    resource: `hymne-${version}`,
    resourceId: 'hymne-national',
    details: `Version ${version === 'chante' ? 'chantée' : 'instrumentale'} remplacée (${(file.size / 1024).toFixed(0)} Ko).`,
    ipAddress: getClientIP(request),
  });

  return NextResponse.json({ ok: true, hymne: await loadHymneView() });
}

export async function DELETE(request: NextRequest) {
  const guard = await requireSuperAdmin(request);
  if (!guard.ok) return guard.response;

  const body = await request.json().catch(() => null);
  const version = body?.version;
  if (!isVersion(version)) {
    return NextResponse.json({ error: 'Version audio inconnue.' }, { status: 400 });
  }

  const current = await readHymneSettings();
  const currentUrl = version === 'chante' ? current.audioChanteUrl : current.audioInstrumentalUrl;
  const actorName = `${guard.user.prenom} ${guard.user.nom}`.trim();

  await upsertHymneSettings(
    version === 'chante'
      ? {
          audioChanteUrl: HYMNE_DEFAULT_AUDIO_URL,
          audioChanteCredit: HYMNE_DEFAULT_AUDIO_CREDIT,
          updatedById: guard.user.id,
          updatedByName: actorName,
        }
      : { audioInstrumentalUrl: '', audioInstrumentalCredit: '', updatedById: guard.user.id, updatedByName: actorName },
  );

  if (isCustomHymneAudio(currentUrl)) {
    await deleteFile(currentUrl).catch(() => undefined);
  }

  await logAudit({
    ...auditActor(guard.user),
    action: 'HYMNE_AUDIO_REINITIALISE',
    module: 'hymne_national',
    resource: `hymne-${version}`,
    resourceId: 'hymne-national',
    details:
      version === 'chante'
        ? "Version chantée rétablie sur l'enregistrement livré avec l'application."
        : 'Version instrumentale retirée.',
    ipAddress: getClientIP(request),
  });

  return NextResponse.json({ ok: true, hymne: await loadHymneView() });
}
