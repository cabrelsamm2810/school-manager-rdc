'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { Icon } from '@/components/ui/Icon';
import { HYMNE_LINES, HYMNE_STANZAS, type HymneView } from '@/lib/hymne-national';
import { HymneAudioPlayer } from '@/components/patriotisme/HymneAudioPlayer';

type SpeechState = 'idle' | 'playing' | 'paused';

/** Voix française disponible dans le navigateur (aucun service externe requis). */
function pickFrenchVoice(): SpeechSynthesisVoice | null {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) return null;
  const voices = window.speechSynthesis.getVoices();
  const french = voices.filter((voice) => voice.lang?.toLowerCase().startsWith('fr'));
  return french.find((voice) => /fr[-_]fr/i.test(voice.lang)) ?? french[0] ?? null;
}

export function HymneModule({ hymne }: { hymne: HymneView }) {
  const [activeLine, setActiveLine] = useState(-1);
  const [speech, setSpeech] = useState<SpeechState>('idle');
  const [speechError, setSpeechError] = useState('');

  const stoppedRef = useRef(true);
  const lineRefs = useRef<Array<HTMLParagraphElement | null>>([]);
  const lyricsRef = useRef<HTMLDivElement | null>(null);

  // Index de la première ligne de chaque couplet dans HYMNE_LINES.
  const stanzaOffsets = useMemo(() => {
    let offset = 0;
    return HYMNE_STANZAS.map((stanza) => {
      const start = offset;
      offset += stanza.lines.length;
      return start;
    });
  }, []);

  // Arrêt de la synthèse si l'utilisateur quitte la page.
  useEffect(() => {
    return () => {
      stoppedRef.current = true;
      if (typeof window !== 'undefined' && 'speechSynthesis' in window) window.speechSynthesis.cancel();
    };
  }, []);

  // Suivi visuel : la ligne lue reste centrée dans le panneau des paroles.
  useEffect(() => {
    if (activeLine < 0) return;
    const line = lineRefs.current[activeLine];
    const container = lyricsRef.current;
    if (!line || !container) return;
    const target = line.offsetTop - container.clientHeight / 2 + line.clientHeight / 2;
    container.scrollTo({ top: Math.max(0, target), behavior: 'smooth' });
  }, [activeLine]);

  function speakFrom(index: number) {
    const synth = window.speechSynthesis;
    if (index >= HYMNE_LINES.length) {
      stoppedRef.current = true;
      setActiveLine(-1);
      setSpeech('idle');
      return;
    }

    const utterance = new SpeechSynthesisUtterance(HYMNE_LINES[index].text);
    utterance.lang = 'fr-FR';
    utterance.rate = 0.9;
    utterance.pitch = 1;
    const voice = pickFrenchVoice();
    if (voice) utterance.voice = voice;

    utterance.onend = () => {
      if (!stoppedRef.current) speakFrom(index + 1);
    };
    utterance.onerror = () => {
      if (stoppedRef.current) return;
      stoppedRef.current = true;
      setActiveLine(-1);
      setSpeech('idle');
      setSpeechError('La lecture à haute voix s’est interrompue. Appuyez de nouveau sur « Lire à haute voix ».');
    };

    setActiveLine(index);
    synth.speak(utterance);
  }

  function startReading() {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
      setSpeechError('Ce navigateur ne propose pas la lecture à haute voix. Les paroles restent lisibles ci-dessous.');
      return;
    }
    window.speechSynthesis.cancel();
    setSpeechError('');
    stoppedRef.current = false;
    setSpeech('playing');
    speakFrom(0);
  }

  function pauseReading() {
    window.speechSynthesis.pause();
    setSpeech('paused');
  }

  function resumeReading() {
    window.speechSynthesis.resume();
    setSpeech('playing');
  }

  function stopReading() {
    stoppedRef.current = true;
    window.speechSynthesis.cancel();
    setSpeech('idle');
    setActiveLine(-1);
  }

  const isReading = speech === 'playing';

  return (
    <div className="space-y-4">
      {/* Bandeau institutionnel — couleurs officielles de la RDC */}
      <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
        <div className="flex h-2 w-full" aria-hidden="true">
          <span className="h-full flex-1 bg-[#007FFF]" />
          <span className="h-full flex-1 bg-[#F7D618]" />
          <span className="h-full flex-1 bg-[#CE1021]" />
        </div>
        <div className="p-4 sm:p-6">
          <p className="text-xs font-semibold uppercase tracking-[0.18em] text-blue-700">
            République démocratique du Congo
          </p>
          <h1 className="mt-2 text-xl font-black tracking-tight text-slate-900 sm:text-2xl">
            {hymne.titre}
          </h1>
          {hymne.sousTitre && (
            <p className="mt-1 text-base font-semibold text-slate-700">« {hymne.sousTitre} »</p>
          )}
          {hymne.introduction && (
            <p className="mt-3 max-w-3xl text-sm leading-relaxed text-slate-600">{hymne.introduction}</p>
          )}
          <dl className="mt-4 grid gap-3 text-sm sm:grid-cols-3">
            <div>
              <dt className="text-xs font-medium uppercase tracking-wide text-slate-500">Paroles</dt>
              <dd className="mt-0.5 font-semibold text-slate-800">{hymne.auteurParoles || '—'}</dd>
            </div>
            <div>
              <dt className="text-xs font-medium uppercase tracking-wide text-slate-500">Musique</dt>
              <dd className="mt-0.5 font-semibold text-slate-800">{hymne.compositeur || '—'}</dd>
            </div>
            <div>
              <dt className="text-xs font-medium uppercase tracking-wide text-slate-500">Adoption</dt>
              <dd className="mt-0.5 font-semibold text-slate-800">{hymne.anneeAdoption || '—'}</dd>
            </div>
          </dl>
        </div>
      </section>

      <HymneAudioPlayer
        chanteUrl={hymne.audioChanteUrl}
        instrumentalUrl={hymne.audioInstrumentalUrl}
        chanteCredit={hymne.audioChanteCredit}
        instrumentalCredit={hymne.audioInstrumentalCredit}
      />

      {/* Paroles officielles + lecture à haute voix */}
      <section
        aria-labelledby="hymne-paroles-titre"
        className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-6"
      >
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 id="hymne-paroles-titre" className="text-base font-bold text-slate-900">
            Paroles officielles
          </h2>
          <div className="flex flex-wrap items-center gap-2" role="group" aria-label="Lecture à haute voix">
            <button
              type="button"
              onClick={startReading}
              disabled={isReading}
              className="inline-flex items-center gap-2 rounded-xl bg-slate-900 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-slate-800 disabled:cursor-not-allowed disabled:opacity-50"
            >
              <Icon name="volume" className="h-4 w-4" />
              Lire à haute voix
            </button>
            <button
              type="button"
              onClick={pauseReading}
              disabled={!isReading}
              className="inline-flex items-center gap-2 rounded-xl border border-slate-300 px-3 py-2.5 text-sm font-semibold text-slate-700 transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50"
            >
              <Icon name="pause" className="h-4 w-4" />
              Pause
            </button>
            <button
              type="button"
              onClick={resumeReading}
              disabled={speech !== 'paused'}
              className="inline-flex items-center gap-2 rounded-xl border border-slate-300 px-3 py-2.5 text-sm font-semibold text-slate-700 transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50"
            >
              <Icon name="play" className="h-4 w-4" />
              Reprendre
            </button>
            <button
              type="button"
              onClick={stopReading}
              disabled={speech === 'idle'}
              className="inline-flex items-center gap-2 rounded-xl border border-slate-300 px-3 py-2.5 text-sm font-semibold text-slate-700 transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50"
            >
              <Icon name="stop" className="h-4 w-4" />
              Arrêter
            </button>
          </div>
        </div>

        <p className="mt-2 text-xs text-slate-500">
          Lecture automatique en français, avec suivi de la ligne en cours.
        </p>

        {speechError && (
          <p role="status" className="mt-3 rounded-xl bg-amber-50 px-4 py-3 text-sm text-amber-800">
            {speechError}
          </p>
        )}

        <div
          ref={lyricsRef}
          className="mt-4 max-h-[70vh] overflow-y-auto rounded-xl bg-slate-50/70 p-3 sm:p-5"
          aria-live="polite"
        >
          {HYMNE_STANZAS.map((stanza, stanzaIndex) => (
            <div key={stanza.id} className="mb-5 last:mb-0">
              {stanza.lines.map((text, lineIndex) => {
                const index = stanzaOffsets[stanzaIndex] + lineIndex;
                const isActive = index === activeLine;
                return (
                  <p
                    key={`${stanza.id}-${lineIndex}`}
                    ref={(element) => {
                      lineRefs.current[index] = element;
                    }}
                    aria-current={isActive ? 'true' : undefined}
                    className={`rounded-lg border-l-4 px-3 py-1.5 text-[15px] leading-relaxed transition-colors sm:text-base ${
                      isActive
                        ? 'border-blue-700 bg-white font-semibold text-slate-900 shadow-sm'
                        : 'border-transparent text-slate-700'
                    }`}
                  >
                    {text}
                  </p>
                );
              })}
            </div>
          ))}
        </div>

        <p className="mt-4 text-xs text-slate-500">
          Texte officiel publié par la Présidence de la République démocratique du Congo.
        </p>
      </section>
    </div>
  );
}
