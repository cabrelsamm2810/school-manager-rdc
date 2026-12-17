import prisma from '@/lib/prisma';
import { resolveFileUrl } from '@/lib/storage';
import {
  HYMNE_DEFAULT_AUDIO_URL,
  HYMNE_DEFAULT_SETTINGS,
  type HymneSettings,
  type HymneView,
} from '@/lib/hymne-national';

export type { HymneView };

/** Identifiant de la ligne unique du module (voir `model HymneNational`). */
export const HYMNE_SETTINGS_ID = 'hymne-national';

/** Enregistrement stocké tel quel, ou valeurs par défaut si rien n'existe encore. */
export async function readHymneSettings(): Promise<HymneSettings> {
  const row = await prisma.hymneNational.findUnique({ where: { id: HYMNE_SETTINGS_ID } });
  if (!row) return HYMNE_DEFAULT_SETTINGS;

  return {
    titre: row.titre,
    sousTitre: row.sousTitre,
    introduction: row.introduction,
    auteurParoles: row.auteurParoles,
    compositeur: row.compositeur,
    anneeAdoption: row.anneeAdoption,
    audioChanteUrl: row.audioChanteUrl,
    audioInstrumentalUrl: row.audioInstrumentalUrl,
    audioChanteCredit: row.audioChanteCredit,
    audioInstrumentalCredit: row.audioInstrumentalCredit,
    isAvailable: row.isAvailable,
  };
}

/** Vrai si le fichier a été téléversé par le Super Administrateur (et non livré avec l'app). */
export function isCustomHymneAudio(url: string | null | undefined): boolean {
  return !!url && url !== HYMNE_DEFAULT_AUDIO_URL;
}

/**
 * Version destinée au navigateur : les URL `r2://` sont résolues (URL signée ou
 * publique) et le fichier livré par défaut est signalé comme non personnalisé.
 */
export async function loadHymneView(): Promise<HymneView> {
  const settings = await readHymneSettings();
  const [chante, instrumental] = await Promise.all([
    resolveFileUrl(settings.audioChanteUrl || null),
    resolveFileUrl(settings.audioInstrumentalUrl || null),
  ]);

  return {
    ...settings,
    audioChanteUrl: chante,
    audioInstrumentalUrl: instrumental,
    audioChanteIsCustom: isCustomHymneAudio(settings.audioChanteUrl),
    audioInstrumentalIsCustom: isCustomHymneAudio(settings.audioInstrumentalUrl),
  };
}

type HymneUpdate = Partial<HymneSettings> & { updatedById?: string; updatedByName?: string };

/**
 * Crée ou met à jour la ligne unique. Les champs absents conservent leur valeur
 * actuelle (les valeurs par défaut servent de base à la première écriture).
 */
export async function upsertHymneSettings(update: HymneUpdate): Promise<HymneSettings> {
  const current = await readHymneSettings();
  const data = { ...current, ...update };

  const row = await prisma.hymneNational.upsert({
    where: { id: HYMNE_SETTINGS_ID },
    create: { id: HYMNE_SETTINGS_ID, ...data },
    update: data,
  });

  return {
    titre: row.titre,
    sousTitre: row.sousTitre,
    introduction: row.introduction,
    auteurParoles: row.auteurParoles,
    compositeur: row.compositeur,
    anneeAdoption: row.anneeAdoption,
    audioChanteUrl: row.audioChanteUrl,
    audioInstrumentalUrl: row.audioInstrumentalUrl,
    audioChanteCredit: row.audioChanteCredit,
    audioInstrumentalCredit: row.audioInstrumentalCredit,
    isAvailable: row.isAvailable,
  };
}
