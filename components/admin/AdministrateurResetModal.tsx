'use client';

import { useEffect, useState } from 'react';
import { Icon } from '@/components/ui/Icon';

type ResetResult = {
  mode: 'invitation' | 'password';
  temporaryPassword?: string;
  invitationUrl?: string;
  emailSent?: boolean;
};

/**
 * Réinitialisation des accès d'un administrateur : nouveau lien d'invitation
 * ou nouveau mot de passe temporaire (affiché une seule fois).
 */
export function AdministrateurResetModal({
  administrateur,
  onClose,
  onDone,
}: {
  administrateur: { id: string; email: string } | null;
  onClose: () => void;
  onDone: (message: string) => void;
}) {
  const [mode, setMode] = useState<'invitation' | 'password'>('invitation');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [result, setResult] = useState<ResetResult | null>(null);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (!administrateur) return;
    setMode('invitation');
    setError('');
    setResult(null);
    setCopied(false);
  }, [administrateur]);

  if (!administrateur) return null;

  async function run() {
    setLoading(true);
    setError('');
    try {
      const res = await fetch(`/api/admin/administrateurs/${administrateur!.id}/reset`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ mode }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? 'Réinitialisation impossible.');
      setResult({ mode: data.mode, temporaryPassword: data.temporaryPassword, invitationUrl: data.invitationUrl, emailSent: data.emailSent });
      onDone(
        mode === 'invitation'
          ? 'Nouvelle invitation générée.'
          : 'Nouveau mot de passe temporaire généré.'
      );
    } catch (err) {
      setError((err as Error).message || 'Une erreur est survenue.');
    } finally {
      setLoading(false);
    }
  }

  async function copy(value: string) {
    try {
      await navigator.clipboard.writeText(value);
      setCopied(true);
    } catch {
      setCopied(false);
    }
  }

  const secret = result?.temporaryPassword ?? result?.invitationUrl ?? '';

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-slate-900/50 p-0 backdrop-blur-sm sm:items-center sm:p-4">
      <div className="w-full max-w-md overflow-hidden rounded-t-2xl bg-white shadow-xl sm:rounded-2xl">
        <div className="flex items-start justify-between gap-3 border-b border-slate-200 px-5 py-4">
          <div>
            <h2 className="text-base font-semibold text-slate-900">Réinitialiser les accès</h2>
            <p className="mt-0.5 text-[12.5px] text-slate-500">{administrateur.email}</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="flex h-8 w-8 items-center justify-center rounded-full text-slate-400 transition hover:bg-slate-100 hover:text-slate-600"
            aria-label="Fermer"
          >
            <Icon name="close" className="h-4 w-4" />
          </button>
        </div>

        <div className="space-y-3 px-5 py-4">
          {!result ? (
            <>
              {([
                { value: 'invitation', title: 'Nouveau lien d’invitation', hint: 'Compte remis en attente, email envoyé' },
                { value: 'password', title: 'Mot de passe temporaire', hint: 'Compte réactivé immédiatement' },
              ] as const).map((option) => (
                <button
                  key={option.value}
                  type="button"
                  onClick={() => setMode(option.value)}
                  className={`w-full rounded-xl border px-3.5 py-3 text-left transition ${
                    mode === option.value
                      ? 'border-blue-500 bg-blue-50/60 ring-1 ring-blue-500/30'
                      : 'border-slate-200 hover:bg-slate-50'
                  }`}
                >
                  <span className="block text-[13px] font-semibold text-slate-800">{option.title}</span>
                  <span className="mt-0.5 block text-[11.5px] text-slate-500">{option.hint}</span>
                </button>
              ))}

              {error && (
                <p className="rounded-xl bg-red-50 px-3 py-2.5 text-[12.5px] font-medium text-red-700">{error}</p>
              )}

              <div className="flex justify-end gap-2 pt-1">
                <button
                  type="button"
                  onClick={onClose}
                  className="rounded-xl border border-slate-200 px-4 py-2.5 text-[13px] font-medium text-slate-600 transition hover:bg-slate-50"
                >
                  Annuler
                </button>
                <button
                  type="button"
                  onClick={run}
                  disabled={loading}
                  className="flex items-center gap-2 rounded-xl bg-blue-600 px-4 py-2.5 text-[13px] font-semibold text-white transition hover:bg-blue-700 disabled:opacity-60"
                >
                  {loading && <span className="btn-spinner h-3.5 w-3.5" />}
                  Réinitialiser
                </button>
              </div>
            </>
          ) : (
            <>
              <div className="flex items-start gap-2 rounded-xl border border-green-200 bg-green-50 px-3.5 py-3 text-[12.5px] text-green-800">
                <Icon name="check-circle" className="mt-0.5 h-4 w-4 shrink-0 text-green-600" />
                <p>
                  {result.mode === 'invitation'
                    ? result.emailSent
                      ? 'Invitation envoyée par email.'
                      : 'Email non envoyé : transmettez le lien ci-dessous.'
                    : 'Communiquez ce mot de passe à l’administrateur ; il ne sera plus affiché.'}
                </p>
              </div>

              <div className="flex items-center gap-2">
                <input readOnly value={secret} className="w-full truncate rounded-xl border border-slate-300 bg-slate-50 px-3 py-2.5 font-mono text-[12.5px] text-slate-800" />
                <button
                  type="button"
                  onClick={() => copy(secret)}
                  className="shrink-0 rounded-xl border border-slate-200 px-3 py-2.5 text-[13px] font-medium text-slate-700 transition hover:bg-slate-50"
                >
                  {copied ? 'Copié' : 'Copier'}
                </button>
              </div>

              <button
                type="button"
                onClick={onClose}
                className="w-full rounded-xl bg-blue-600 py-2.5 text-[13px] font-semibold text-white transition hover:bg-blue-700"
              >
                Terminer
              </button>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
