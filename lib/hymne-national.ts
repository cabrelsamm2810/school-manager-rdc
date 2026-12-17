/**
 * Hymne national de la République démocratique du Congo — « Debout Congolais ».
 *
 * Le texte ci-dessous est le texte officiel publié par la Présidence de la
 * République (presidence.cd, « L'hymne national »). C'est une constante : ni le
 * Super Administrateur ni aucun autre rôle ne peut le modifier depuis
 * l'application, afin qu'aucune variante ne remplace l'hymne officiel.
 *
 * Seuls les fichiers audio, les informations de présentation et la
 * disponibilité du module sont administrables (table `hymne_national`).
 */

export type HymneStanza = {
  id: string;
  /** Libellé affiché au-dessus du couplet (facultatif). */
  label?: string;
  lines: string[];
};

export const HYMNE_STANZAS: HymneStanza[] = [
  {
    id: 'couplet-1',
    lines: [
      'Debout Congolais,',
      'Unis par le sort,',
      'Unis dans l’effort pour l’indépendance.',
      'Dressons nos fronts, longtemps courbés',
      'Et pour de bon prenons le plus bel élan, dans la paix.',
    ],
  },
  {
    id: 'refrain',
    lines: [
      'Ô peuple ardent',
      'Par le labeur',
      'Nous bâtirons un pays plus beau qu’avant dans la paix.',
    ],
  },
  {
    id: 'couplet-2',
    lines: [
      'Citoyens,',
      'Entonnez l’hymne sacré de votre solidarité fièrement,',
      'Saluez l’emblème d’or de votre souveraineté',
    ],
  },
  {
    id: 'congo',
    lines: [
      'Don béni, Congo !',
      'Des aïeux, Congo !',
      'Ô pays, Congo !',
      'Bien-aimé, Congo !',
      'Nous peuplerons ton sol et nous assurerons ta grandeur.',
    ],
  },
  {
    id: 'couplet-3',
    lines: [
      'Trente juin, ô doux soleil',
      'Trente juin, du trente juin',
      'Jour sacré, soit le témoin,',
      'Jour sacré, de l’immortel',
      'Serment de liberté',
      'Que nous léguons',
      'À notre postérité pour toujours.',
    ],
  },
];

/** Toutes les lignes à l'écran, dans l'ordre de lecture à haute voix. */
export const HYMNE_LINES: { key: string; stanzaId: string; text: string }[] = HYMNE_STANZAS.flatMap(
  (stanza) =>
    stanza.lines.map((text, index) => ({
      key: `${stanza.id}-${index}`,
      stanzaId: stanza.id,
      text,
    })),
);

/** Enregistrement livré avec l'application (voir `public/audio/hymne-national/`). */
export const HYMNE_DEFAULT_AUDIO_URL = '/audio/hymne-national/debout-congolais-chante.mp3';

/**
 * Droits de l'enregistrement livré par défaut : fichier de Wikimedia Commons
 * « Debout Congolais.ogg » (téléversé par l'utilisateur Moi premier), dédié au
 * domaine public par son auteur (CC0 1.0). Toute autre version (notamment la
 * version instrumentale) doit être téléversée par le Super Administrateur avec
 * des droits d'utilisation vérifiés.
 */
export const HYMNE_DEFAULT_AUDIO_CREDIT =
  'Enregistrement : Wikimedia Commons — CC0 1.0 (domaine public)';

export type HymneSettings = {
  titre: string;
  sousTitre: string;
  introduction: string;
  auteurParoles: string;
  compositeur: string;
  anneeAdoption: string;
  audioChanteUrl: string;
  audioInstrumentalUrl: string;
  audioChanteCredit: string;
  audioInstrumentalCredit: string;
  isAvailable: boolean;
};

export const HYMNE_DEFAULT_SETTINGS: HymneSettings = {
  titre: 'HYMNE NATIONAL DE LA RDC',
  sousTitre: 'Debout Congolais',
  introduction:
    '« Debout Congolais » est l’hymne national de la République démocratique du Congo. Le texte est du Révérend Père Simon-Pierre Boka, la musique de Joseph Lutumba. Adopté en 1960, remplacé par « La Zaïroise » en 1972, il a été rétabli en 1997.',
  auteurParoles: 'Révérend Père Simon-Pierre Boka',
  compositeur: 'Joseph Lutumba',
  anneeAdoption: 'Adopté en 1960 · rétabli en 1997',
  audioChanteUrl: HYMNE_DEFAULT_AUDIO_URL,
  audioInstrumentalUrl: '',
  audioChanteCredit: HYMNE_DEFAULT_AUDIO_CREDIT,
  audioInstrumentalCredit: '',
  isAvailable: true,
};

/** Informations du module modifiables par le Super Administrateur. */
export type HymneInfoInput = {
  titre: string;
  sousTitre: string;
  introduction: string;
  auteurParoles: string;
  compositeur: string;
  anneeAdoption: string;
  isAvailable: boolean;
};

/** Contenu transmis au navigateur (URL audio déjà résolues). */
export type HymneView = Omit<HymneSettings, 'audioChanteUrl' | 'audioInstrumentalUrl'> & {
  audioChanteUrl: string | null;
  audioInstrumentalUrl: string | null;
  audioChanteIsCustom: boolean;
  audioInstrumentalIsCustom: boolean;
};

export const HYMNE_AUDIO_VERSIONS = ['chante', 'instrumental'] as const;
export type HymneAudioVersion = (typeof HYMNE_AUDIO_VERSIONS)[number];

/** 4 Mo : reste sous la limite de corps de requête des fonctions serverless (Vercel). */
export const HYMNE_AUDIO_MAX_SIZE = 4 * 1024 * 1024;
