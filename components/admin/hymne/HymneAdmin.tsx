'use client';

import { useState } from 'react';
import Link from 'next/link';
import { Card } from '@/components/ui/Card';
import { Icon } from '@/components/ui/Icon';
import type { HymneAudioVersion, HymneView } from '@/lib/hymne-national';

type Feedback = { type: 'success' | 'error'; text: string } | null;

const INPUT_CLASS =
  'w-full rounded-xl border border-slate-300 px-3 py-2.5 text-sm outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20';

/**
 * Administration du module « Patriotisme et citoyenneté ».
 *
 * Le Super Administrateur gère les informations affichées, la disponibilité du
 * contenu et les deux fichiers audio. Les paroles officielles ne sont pas
 * modifiables : elles restent celles publiées par la Présidence de la RDC.
 */
export function HymneAdmin({ initial }: { initial: HymneView }) {
  const [hymne, setHymne] = useState<HymneView>(initial);
  const [form, setForm] = useState({
    titre: initial.titre,
    sousTitre: initial.sousTitre,
    introduction: initial.introduction,
    auteurParoles: initial.auteurParoles,
    compositeur: initial.compositeur,
    anneeAdoption: initial.anneeAdoption,
    isAvailable: initial.isAvailable,
  });
  const [feedback, setFeedback] = useState<Feedback>(null);
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState<HymneAudioVersion | null>(null);
  const [files, setFiles] = useState<Record<HymneAudioVersion, File | null>>({
    chante: null,
    instrumental: null,
  });
  const [credits, setCredits] = useState({
    chante: initial.audioChanteCredit,
    instrumental: initial.audioInstrumentalCredit,
  });

  function applyHymne(next: HymneView) {
    setHymne(next);
    setForm({
      titre: next.titre,
      sousTitre: next.sousTitre,
      introduction: next.introduction,
      auteurParoles: next.auteurParoles,
      compositeur: next.compositeur,
      anneeAdoption: next.anneeAdoption,
      isAvailable: next.isAvailable,
    });
    setCredits({ chante: next.audioChanteCredit, instrumental: next.audioInstrumentalCredit });
  }

  async function saveInfos(event: React.FormEvent) {
    event.preventDefault();
    setSaving(true);
    setFeedback(null);
    try {
      const response = await fetch('/api/hymne', {
        method: 'PATCH',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify(form),
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(data.error || 'Enregistrement impossible.');
      applyHymne(data.hymne as HymneView);
      setFeedback({ type: 'success', text: 'Informations du module enregistrées.' });
    } catch (error) {
      setFeedback({ type: 'error', text: error instanceof Error ? error.message : 'Enregistrement impossible.' });
    } finally {
      setSaving(false);
    }
  }

  async function uploadAudio(version: HymneAudioVersion) {
    const file = files[version];
    if (!file) {
      setFeedback({ type: 'error', text: 'Choisissez d’abord un fichier audio.' });
      return;
    }
    setUploading(version);
    setFeedback(null);
    try {
      const body = new FormData();
      body.append('version', version);
      body.append('file', file);
      if (credits[version].trim()) body.append('credit', credits[version].trim());

      const response = await fetch('/api/hymne/audio', { method: 'POST', body });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(data.error || 'Téléversement impossible.');
      applyHymne(data.hymne as HymneView);
      setFiles((previous) => ({ ...previous, [version]: null }));
      setFeedback({ type: 'success', text: 'Fichier audio mis à jour.' });
    } catch (error) {
      setFeedback({ type: 'error', text: error instanceof Error ? error.message : 'Téléversement impossible.' });
    } finally {
      setUploading(null);
    }
  }

  async function resetAudio(version: HymneAudioVersion) {
    setUploading(version);
    setFeedback(null);
    try {
      const response = await fetch('/api/hymne/audio', {
        method: 'DELETE',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ version }),
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(data.error || 'Opération impossible.');
      applyHymne(data.hymne as HymneView);
      setFeedback({
        type: 'success',
        text: version === 'chante' ? 'Enregistrement livré avec l’application rétabli.' : 'Version instrumentale retirée.',
      });
    } catch (error) {
      setFeedback({ type: 'error', text: error instanceof Error ? error.message : 'Opération impossible.' });
    } finally {
      setUploading(null);
    }
  }

  const audioBlocks: Array<{ version: HymneAudioVersion; title: string; url: string | null; isCustom: boolean }> = [
    { version: 'chante', title: 'Version chantée (officielle)', url: hymne.audioChanteUrl, isCustom: hymne.audioChanteIsCustom },
    { version: 'instrumental', title: 'Version instrumentale', url: hymne.audioInstrumentalUrl, isCustom: hymne.audioInstrumentalIsCustom },
  ];

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm text-slate-600">
          Module « Patriotisme et citoyenneté » — gestion du contenu publié aux élèves et au personnel.
        </p>
        <Link
          href="/patriotisme"
          className="inline-flex items-center gap-2 rounded-xl border border-slate-300 px-4 py-2 text-sm font-semibold text-slate-700 transition hover:bg-slate-50"
        >
          <Icon name="external" className="h-4 w-4" />
          Voir le module
        </Link>
      </div>

      {feedback && (
        <p
          role="status"
          className={`rounded-xl px-4 py-3 text-sm ${
            feedback.type === 'success' ? 'bg-emerald-50 text-emerald-800' : 'bg-red-50 text-red-700'
          }`}
        >
          {feedback.text}
        </p>
      )}

      <Card>
        <form onSubmit={saveInfos} className="space-y-4">
          <h3 className="font-bold text-slate-900">Informations du module</h3>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="hymne-titre" className="mb-1.5 block text-sm font-medium text-slate-700">
                Titre affiché
              </label>
              <input
                id="hymne-titre"
                type="text"
                value={form.titre}
                onChange={(event) => setForm({ ...form, titre: event.target.value })}
                className={INPUT_CLASS}
                required
              />
            </div>
            <div>
              <label htmlFor="hymne-soustitre" className="mb-1.5 block text-sm font-medium text-slate-700">
                Sous-titre
              </label>
              <input
                id="hymne-soustitre"
                type="text"
                value={form.sousTitre}
                onChange={(event) => setForm({ ...form, sousTitre: event.target.value })}
                className={INPUT_CLASS}
              />
            </div>
          </div>

          <div>
            <label htmlFor="hymne-introduction" className="mb-1.5 block text-sm font-medium text-slate-700">
              Présentation
            </label>
            <textarea
              id="hymne-introduction"
              value={form.introduction}
              onChange={(event) => setForm({ ...form, introduction: event.target.value })}
              rows={4}
              className={INPUT_CLASS}
            />
          </div>

          <div className="grid gap-4 sm:grid-cols-3">
            <div>
              <label htmlFor="hymne-paroles" className="mb-1.5 block text-sm font-medium text-slate-700">
                Auteur des paroles
              </label>
              <input
                id="hymne-paroles"
                type="text"
                value={form.auteurParoles}
                onChange={(event) => setForm({ ...form, auteurParoles: event.target.value })}
                className={INPUT_CLASS}
              />
            </div>
            <div>
              <label htmlFor="hymne-musique" className="mb-1.5 block text-sm font-medium text-slate-700">
                Compositeur
              </label>
              <input
                id="hymne-musique"
                type="text"
                value={form.compositeur}
                onChange={(event) => setForm({ ...form, compositeur: event.target.value })}
                className={INPUT_CLASS}
              />
            </div>
            <div>
              <label htmlFor="hymne-adoption" className="mb-1.5 block text-sm font-medium text-slate-700">
                Adoption
              </label>
              <input
                id="hymne-adoption"
                type="text"
                value={form.anneeAdoption}
                onChange={(event) => setForm({ ...form, anneeAdoption: event.target.value })}
                className={INPUT_CLASS}
              />
            </div>
          </div>

          <label className="flex items-center justify-between gap-4 rounded-xl border border-slate-200 p-3">
            <span>
              <span className="block text-sm font-semibold text-slate-800">Contenu disponible</span>
              <span className="block text-xs text-slate-500">
                Décoché, le module affiche « contenu momentanément indisponible » aux utilisateurs (vous le voyez toujours).
              </span>
            </span>
            <input
              type="checkbox"
              checked={form.isAvailable}
              onChange={(event) => setForm({ ...form, isAvailable: event.target.checked })}
              className="h-5 w-5 rounded border-slate-300 text-blue-600 focus:ring-blue-500"
            />
          </label>

          <button
            type="submit"
            disabled={saving}
            className="rounded-xl bg-blue-700 px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-blue-800 disabled:opacity-60"
          >
            {saving ? 'Enregistrement…' : 'Enregistrer les informations'}
          </button>
        </form>
      </Card>

      {audioBlocks.map((block) => (
        <Card key={block.version}>
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="font-bold text-slate-900">{block.title}</h3>
              <span
                className={`rounded-full px-2.5 py-1 text-xs font-semibold ${
                  block.url ? 'bg-emerald-50 text-emerald-700' : 'bg-slate-100 text-slate-600'
                }`}
              >
                {block.url ? (block.isCustom ? 'Fichier personnalisé' : 'Fichier livré avec l’application') : 'Aucun fichier'}
              </span>
            </div>

            {block.url ? (
              <audio src={block.url} controls preload="none" className="w-full" />
            ) : (
              <p className="rounded-xl bg-amber-50 px-4 py-3 text-sm text-amber-800">
                Aucun fichier : la version instrumentale est masquée dans le module.
              </p>
            )}

            <div>
              <label htmlFor={`credit-${block.version}`} className="mb-1.5 block text-sm font-medium text-slate-700">
                Crédit / droits d’utilisation affiché sous le lecteur
              </label>
              <input
                id={`credit-${block.version}`}
                type="text"
                value={credits[block.version]}
                onChange={(event) => setCredits({ ...credits, [block.version]: event.target.value })}
                placeholder="Ex. Enregistrement : … — droits vérifiés"
                className={INPUT_CLASS}
              />
            </div>

            <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
              <input
                type="file"
                accept="audio/mpeg,audio/mp3,audio/mp4,audio/aac,audio/wav,audio/ogg,audio/webm"
                onChange={(event) =>
                  setFiles((previous) => ({ ...previous, [block.version]: event.target.files?.[0] ?? null }))
                }
                aria-label={`Fichier audio — ${block.title}`}
                className="w-full text-sm text-slate-600 file:mr-3 file:rounded-lg file:border-0 file:bg-slate-100 file:px-3 file:py-2 file:text-sm file:font-semibold file:text-slate-700"
              />
              <button
                type="button"
                onClick={() => uploadAudio(block.version)}
                disabled={uploading === block.version}
                className="shrink-0 rounded-xl bg-blue-700 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-blue-800 disabled:opacity-60"
              >
                {uploading === block.version ? 'Envoi…' : block.url ? 'Remplacer le fichier' : 'Téléverser'}
              </button>
              {(block.isCustom || (block.version === 'instrumental' && block.url)) && (
                <button
                  type="button"
                  onClick={() => resetAudio(block.version)}
                  disabled={uploading === block.version}
                  className="shrink-0 rounded-xl border border-slate-300 px-4 py-2.5 text-sm font-semibold text-slate-700 transition hover:bg-slate-50 disabled:opacity-60"
                >
                  {block.version === 'chante' ? 'Rétablir la version livrée' : 'Retirer'}
                </button>
              )}
            </div>

            <p className="text-xs text-slate-500">
              Formats acceptés : MP3, M4A/AAC, WAV, OGG, WebM — 4 Mo maximum. N’utilisez que des enregistrements
              dont les droits d’utilisation sont vérifiés.
            </p>
          </div>
        </Card>
      ))}

      <Card>
        <h3 className="font-bold text-slate-900">Paroles officielles</h3>
        <p className="mt-2 text-sm text-slate-600">
          Le texte de l’hymne n’est pas modifiable depuis l’application : il s’agit du texte officiel publié par la
          Présidence de la République démocratique du Congo. Seuls les informations et les fichiers audio ci-dessus
          peuvent être mis à jour.
        </p>
      </Card>
    </div>
  );
}
