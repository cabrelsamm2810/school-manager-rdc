'use client';

import { useEffect, useRef, useState } from 'react';
import { Icon } from '@/components/ui/Icon';

type Version = 'chante' | 'instrumental';

function formatTime(seconds: number): string {
  if (!Number.isFinite(seconds) || seconds < 0) return '0:00';
  const minutes = Math.floor(seconds / 60);
  const rest = Math.floor(seconds % 60);
  return `${minutes}:${String(rest).padStart(2, '0')}`;
}

/**
 * Lecteur audio de l'hymne national.
 *
 * Un seul élément `<audio>` (donc un seul fichier téléchargé à la fois) avec
 * `preload="none"` : rien n'est chargé tant que l'utilisateur n'a pas appuyé
 * sur « Écouter » — utile sur les connexions lentes.
 */
export function HymneAudioPlayer({
  chanteUrl,
  instrumentalUrl,
  chanteCredit,
  instrumentalCredit,
}: {
  chanteUrl: string | null;
  instrumentalUrl: string | null;
  chanteCredit: string;
  instrumentalCredit: string;
}) {
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const [version, setVersion] = useState<Version>('chante');
  const [isPlaying, setIsPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [volume, setVolume] = useState(0.9);
  const [error, setError] = useState('');

  const url = version === 'chante' ? chanteUrl : instrumentalUrl;
  const credit = version === 'chante' ? chanteCredit : instrumentalCredit;

  useEffect(() => {
    const audio = audioRef.current;
    if (!audio) return;
    audio.volume = volume;
  }, [volume]);

  useEffect(() => {
    const audio = audioRef.current;
    if (!audio) return;
    audio.pause();
    setIsPlaying(false);
    setCurrentTime(0);
    setDuration(0);
    setError('');
  }, [version]);

  async function play() {
    const audio = audioRef.current;
    if (!audio || !url) return;
    setError('');
    try {
      await audio.play();
      setIsPlaying(true);
    } catch {
      setIsPlaying(false);
      setError('La lecture a été bloquée par le navigateur. Touchez de nouveau « Écouter ».');
    }
  }

  function pause() {
    audioRef.current?.pause();
    setIsPlaying(false);
  }

  function stop() {
    const audio = audioRef.current;
    if (!audio) return;
    audio.pause();
    audio.currentTime = 0;
    setCurrentTime(0);
    setIsPlaying(false);
  }

  function seek(value: number) {
    const audio = audioRef.current;
    if (!audio) return;
    audio.currentTime = value;
    setCurrentTime(value);
  }

  return (
    <section
      aria-label="Lecteur de l’hymne national"
      className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-6"
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-base font-bold text-slate-900">Écouter l’hymne</h2>
        <div className="flex rounded-xl border border-slate-200 p-1" role="group" aria-label="Version audio">
          <button
            type="button"
            onClick={() => setVersion('chante')}
            aria-pressed={version === 'chante'}
            className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
              version === 'chante' ? 'bg-blue-700 text-white' : 'text-slate-600 hover:bg-slate-100'
            }`}
          >
            Version chantée
          </button>
          <button
            type="button"
            onClick={() => setVersion('instrumental')}
            aria-pressed={version === 'instrumental'}
            title={instrumentalUrl ? undefined : 'Version instrumentale non disponible pour le moment'}
            className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
              version === 'instrumental' ? 'bg-blue-700 text-white' : 'text-slate-600 hover:bg-slate-100'
            }`}
          >
            Version instrumentale
          </button>
        </div>
      </div>

      <audio
        ref={audioRef}
        src={url ?? undefined}
        preload="none"
        onPlay={() => setIsPlaying(true)}
        onPause={() => setIsPlaying(false)}
        onEnded={() => {
          setIsPlaying(false);
          setCurrentTime(0);
        }}
        onTimeUpdate={(event) => setCurrentTime(event.currentTarget.currentTime)}
        onLoadedMetadata={(event) => setDuration(event.currentTarget.duration)}
        onError={() =>
          setError(
            'Le fichier audio n’a pas pu être chargé. Vérifiez votre connexion, puis réessayez.',
          )
        }
      />

      {!url ? (
        <p className="mt-4 rounded-xl bg-amber-50 px-4 py-3 text-sm text-amber-800">
          La version instrumentale n’est pas encore disponible. Elle sera publiée par l’administration.
        </p>
      ) : (
        <div className="mt-4 space-y-4">
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={play}
              className="inline-flex items-center gap-2 rounded-xl bg-blue-700 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-blue-800 focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 focus-visible:ring-offset-2"
            >
              <Icon name="play" className="h-4 w-4" />
              Écouter
            </button>
            <button
              type="button"
              onClick={pause}
              disabled={!isPlaying}
              className="inline-flex items-center gap-2 rounded-xl border border-slate-300 px-4 py-2.5 text-sm font-semibold text-slate-700 transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50"
            >
              <Icon name="pause" className="h-4 w-4" />
              Pause
            </button>
            <button
              type="button"
              onClick={play}
              disabled={isPlaying || currentTime === 0}
              className="inline-flex items-center gap-2 rounded-xl border border-slate-300 px-4 py-2.5 text-sm font-semibold text-slate-700 transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50"
            >
              <Icon name="play" className="h-4 w-4" />
              Reprendre
            </button>
            <button
              type="button"
              onClick={stop}
              className="inline-flex items-center gap-2 rounded-xl border border-slate-300 px-4 py-2.5 text-sm font-semibold text-slate-700 transition hover:bg-slate-50"
            >
              <Icon name="stop" className="h-4 w-4" />
              Arrêter
            </button>
          </div>

          <div className="flex items-center gap-3">
            <span className="w-10 shrink-0 text-right text-xs font-medium tabular-nums text-slate-500">
              {formatTime(currentTime)}
            </span>
            <input
              type="range"
              min={0}
              max={Number.isFinite(duration) && duration > 0 ? duration : 0}
              step={0.1}
              value={currentTime}
              onChange={(event) => seek(Number(event.target.value))}
              aria-label="Progression de la lecture"
              className="h-2 w-full cursor-pointer accent-blue-700"
            />
            <span className="w-10 shrink-0 text-xs font-medium tabular-nums text-slate-500">
              {formatTime(duration)}
            </span>
          </div>

          <div className="flex items-center gap-3">
            <Icon name="volume" className="h-4 w-4 shrink-0 text-slate-500" />
            <input
              type="range"
              min={0}
              max={1}
              step={0.05}
              value={volume}
              onChange={(event) => setVolume(Number(event.target.value))}
              aria-label="Volume"
              className="h-2 w-full max-w-48 cursor-pointer accent-blue-700"
            />
          </div>

          {credit && <p className="text-xs text-slate-500">{credit}</p>}
        </div>
      )}

      {error && (
        <p role="status" className="mt-3 rounded-xl bg-red-50 px-4 py-3 text-sm text-red-700">
          {error}
        </p>
      )}
    </section>
  );
}
