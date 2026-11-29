'use client';

import { FormEvent, Suspense, useEffect, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import Link from 'next/link';

type Invitation = {
  nom: string;
  postNom: string;
  prenom: string;
  email: string;
  telephone: string;
  profilePhotoUrl: string | null;
  expiresAt: string;
};

const inputClass =
  'w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm text-slate-900 outline-none transition placeholder:text-slate-400 focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20';
const labelClass = 'mb-1.5 block text-[13px] font-medium text-slate-700';

function InvitationForm() {
  const searchParams = useSearchParams();
  const token = searchParams.get('token') ?? '';

  const [invitation, setInvitation] = useState<Invitation | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [photo, setPhoto] = useState<File | null>(null);
  const [preview, setPreview] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [done, setDone] = useState(false);

  useEffect(() => {
    if (!token) {
      setError('Lien d’invitation incomplet.');
      setLoading(false);
      return;
    }
    let active = true;
    fetch(`/api/auth/invitation?token=${encodeURIComponent(token)}`)
      .then((res) => res.json())
      .then((data) => {
        if (!active) return;
        if (data.invitation) setInvitation(data.invitation);
        else setError(data.error ?? 'Ce lien d’invitation est invalide ou expiré.');
      })
      .catch(() => active && setError('Impossible de vérifier l’invitation. Réessayez.'))
      .finally(() => active && setLoading(false));
    return () => {
      active = false;
    };
  }, [token]);

  useEffect(() => {
    if (!photo) {
      setPreview(null);
      return;
    }
    const url = URL.createObjectURL(photo);
    setPreview(url);
    return () => URL.revokeObjectURL(url);
  }, [photo]);

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    setError('');
    if (password.length < 8) {
      setError('Le mot de passe doit contenir au moins 8 caractères.');
      return;
    }
    if (password !== confirm) {
      setError('Les deux mots de passe ne correspondent pas.');
      return;
    }
    setSaving(true);
    try {
      const body = new FormData();
      body.set('token', token);
      body.set('password', password);
      if (photo) body.set('photo', photo);
      const res = await fetch('/api/auth/invitation/accept', { method: 'POST', body });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? 'Activation impossible.');
      setDone(true);
    } catch (err) {
      setError((err as Error).message || 'Une erreur est survenue.');
    } finally {
      setSaving(false);
    }
  }

  return (
    <main className="login-background flex min-h-screen items-start justify-center overflow-y-auto p-4 sm:items-center sm:p-6">
      <div className="w-full max-w-md rounded-2xl bg-white p-6 shadow-xl sm:p-8">
        <div className="mb-6 text-center">
          <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-blue-600">School Manager RDC</p>
          <h1 className="mt-1.5 text-xl font-bold text-slate-900">Activation de votre compte</h1>
          <p className="mt-1 text-[13px] text-slate-500">Invitation administrateur</p>
        </div>

        {loading ? (
          <div className="space-y-3">
            <div className="h-10 animate-pulse rounded-xl bg-slate-100" />
            <div className="h-10 animate-pulse rounded-xl bg-slate-100" />
          </div>
        ) : done ? (
          <div className="text-center">
            <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-green-50">
              <svg className="h-7 w-7 text-green-600" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">
                <path d="M5 13l4 4L19 7" />
              </svg>
            </div>
            <p className="mt-4 text-[15px] font-semibold text-slate-900">Inscription finalisée</p>
            <p className="mt-1 text-[13px] text-slate-500">
              Votre compte administrateur est actif. Connectez-vous avec votre adresse et votre nouveau mot de passe.
            </p>
            <Link
              href="/login"
              className="mt-5 inline-flex rounded-xl bg-blue-600 px-5 py-2.5 text-[13px] font-semibold text-white transition hover:bg-blue-700"
            >
              Se connecter
            </Link>
          </div>
        ) : !invitation ? (
          <div className="text-center">
            <p className="rounded-xl bg-red-50 px-3.5 py-3 text-[13px] font-medium text-red-700">{error}</p>
            <p className="mt-3 text-[12.5px] text-slate-500">
              Demandez une nouvelle invitation au Super Administrateur.
            </p>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="rounded-xl bg-slate-50 px-4 py-3 text-[13px]">
              <p className="font-semibold text-slate-900">
                {invitation.prenom} {invitation.nom} {invitation.postNom}
              </p>
              <p className="mt-0.5 text-slate-600">{invitation.email}</p>
              {invitation.telephone && <p className="text-slate-500">{invitation.telephone}</p>}
              <p className="mt-1.5 text-[11.5px] text-slate-400">Rôle : Administrateur School Manager RDC</p>
            </div>

            <div className="flex items-center gap-3">
              <div className="flex h-14 w-14 shrink-0 items-center justify-center overflow-hidden rounded-full bg-slate-100 text-slate-400">
                {preview || invitation.profilePhotoUrl ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={(preview ?? invitation.profilePhotoUrl) as string} alt="Photo de profil" className="h-full w-full object-cover" />
                ) : (
                  <svg className="h-6 w-6" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.8}>
                    <circle cx="12" cy="8" r="4" />
                    <path d="M4 21a8 8 0 0 1 16 0" strokeLinecap="round" />
                  </svg>
                )}
              </div>
              <div>
                <p className={labelClass}>Photo de profil (facultatif)</p>
                <label className="cursor-pointer rounded-lg border border-slate-200 px-2.5 py-1.5 text-[12.5px] font-medium text-slate-700 transition hover:bg-slate-50">
                  Choisir une photo
                  <input
                    type="file"
                    accept="image/*"
                    className="hidden"
                    onChange={(e) => setPhoto(e.target.files?.[0] ?? null)}
                  />
                </label>
              </div>
            </div>

            <div>
              <label className={labelClass} htmlFor="inv-password">Mot de passe</label>
              <input
                id="inv-password"
                type="password"
                required
                minLength={8}
                autoComplete="new-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className={inputClass}
                placeholder="8 caractères minimum"
              />
            </div>
            <div>
              <label className={labelClass} htmlFor="inv-confirm">Confirmer le mot de passe</label>
              <input
                id="inv-confirm"
                type="password"
                required
                minLength={8}
                autoComplete="new-password"
                value={confirm}
                onChange={(e) => setConfirm(e.target.value)}
                className={inputClass}
                placeholder="Retapez votre mot de passe"
              />
            </div>

            {error && (
              <p className="rounded-xl bg-red-50 px-3.5 py-2.5 text-[12.5px] font-medium text-red-700">{error}</p>
            )}

            <button
              type="submit"
              disabled={saving}
              className="flex w-full items-center justify-center gap-2 rounded-xl bg-blue-600 py-3 text-[13.5px] font-semibold text-white transition hover:bg-blue-700 disabled:opacity-60"
            >
              {saving && <span className="btn-spinner h-4 w-4" />}
              Finaliser mon inscription
            </button>
            <p className="text-center text-[11.5px] text-slate-400">
              Votre adresse email est confirmée en même temps que l’activation du compte.
            </p>
          </form>
        )}
      </div>
    </main>
  );
}

export default function InvitationPage() {
  return (
    <Suspense fallback={<div className="flex min-h-screen items-center justify-center"><p className="text-slate-400">Chargement…</p></div>}>
      <InvitationForm />
    </Suspense>
  );
}
