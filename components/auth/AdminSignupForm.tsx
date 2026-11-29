'use client';

import { FormEvent, useState } from 'react';
import Link from 'next/link';
import { Eye, EyeOff, Lock, Mail, Phone, User } from 'lucide-react';
import { ProfilePhotoUpload } from '@/components/auth/ProfilePhotoUpload';

const inputClass = 'reg-field';
const labelClass = 'mb-1.5 block text-sm font-medium text-slate-700';
const lockedClass = 'reg-field cursor-not-allowed bg-slate-100 text-slate-500';

type Authorization = {
  email: string;
  nom: string;
  postNom: string;
  prenom: string;
  role: string;
  fonction: string;
  permissions: string[];
  statutPrevu: string;
  expiresAt: string | null;
};

type Phase = 'gmail' | 'form' | 'code' | 'done';

function StepHeader({ num, title, desc }: { num: number; title: string; desc: string }) {
  return (
    <div className="reg-fade-up mb-5">
      <div className="flex items-center gap-3">
        <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-blue-50 text-sm font-bold text-blue-600 ring-1 ring-blue-100">{num}</span>
        <div className="min-w-0">
          <h2 className="text-lg font-bold leading-tight text-slate-900">{title}</h2>
          <p className="text-sm text-slate-500">{desc}</p>
        </div>
      </div>
    </div>
  );
}

function ErrorBanner({ message }: { message: string }) {
  if (!message) return null;
  return (
    <div className="flex items-start gap-2.5 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
      <svg className="mt-0.5 h-4 w-4 shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
        <path strokeLinecap="round" strokeLinejoin="round" d="M12 9v3.75m9-.75a9 9 0 11-18 0 9 9 0 0118 0zm-9 3.75h.008v.008H12v-.008z" />
      </svg>
      <span>{message}</span>
    </div>
  );
}

/**
 * Inscription d'un Admin School Manager RDC par adresse Gmail préenregistrée.
 *
 * Parcours : vérification du Gmail (serveur) → formulaire complet avec les
 * informations préenregistrées verrouillées → code OTP envoyé au Gmail →
 * création du compte. Aucun lien d'invitation n'est utilisé.
 */
export function AdminSignupForm({ onCancel }: { onCancel: () => void }) {
  const [phase, setPhase] = useState<Phase>('gmail');
  const [authorization, setAuthorization] = useState<Authorization | null>(null);
  const [email, setEmail] = useState('');
  const [sexe, setSexe] = useState('');
  const [telephone, setTelephone] = useState('');
  const [profilePhotoUrl, setProfilePhotoUrl] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [code, setCode] = useState('');
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [loading, setLoading] = useState(false);
  const [resultMessage, setResultMessage] = useState('');
  const [resultActive, setResultActive] = useState(false);

  async function callApi(path: string, body: Record<string, unknown>) {
    const response = await fetch(`/api/auth/admin-registration/${path}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    });
    const data = await response.json().catch(() => null);
    if (!response.ok) throw new Error(data?.error ?? 'Opération impossible.');
    return data;
  }

  async function verifyGmail(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError('');
    setNotice('');
    if (!/^[^\s@]+@gmail\.com$/i.test(email.trim())) {
      setError("Saisissez une adresse Gmail valide (@gmail.com).");
      return;
    }
    setLoading(true);
    try {
      const data = await callApi('check', { email: email.trim().toLowerCase() });
      setAuthorization(data.authorization as Authorization);
      setEmail(data.authorization.email);
      setPhase('form');
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setLoading(false);
    }
  }

  async function requestCode(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError('');
    setNotice('');
    if (password.length < 8) { setError('Le mot de passe doit faire au moins 8 caractères.'); return; }
    if (password !== confirmPassword) { setError('Les mots de passe ne correspondent pas.'); return; }
    setLoading(true);
    try {
      await callApi('otp', { email });
      setCode('');
      setNotice(`Un code de vérification à 6 chiffres a été envoyé à ${email}.`);
      setPhase('code');
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setLoading(false);
    }
  }

  async function resendCode() {
    setError('');
    setNotice('');
    setLoading(true);
    try {
      await callApi('otp', { email });
      setNotice('Un nouveau code de vérification a été envoyé.');
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setLoading(false);
    }
  }

  async function createAccount(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError('');
    if (!/^\d{6}$/.test(code.trim())) { setError('Le code doit contenir 6 chiffres.'); return; }
    setLoading(true);
    try {
      const data = await callApi('complete', {
        email,
        code: code.trim(),
        sexe,
        telephone,
        profilePhotoUrl: profilePhotoUrl || undefined,
        password,
      });
      setResultActive(Boolean(data.active));
      setResultMessage(data.message ?? 'Votre compte administrateur est créé.');
      setPhase('done');
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setLoading(false);
    }
  }

  if (phase === 'done') {
    return (
      <div className="reg-fade-up space-y-6 text-center">
        <div className="mx-auto flex h-20 w-20 items-center justify-center rounded-full bg-green-50 ring-4 ring-green-100/60">
          <svg className="h-10 w-10 text-green-600" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
            <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
          </svg>
        </div>
        <div>
          <p className="text-xl font-bold text-slate-900">Compte administrateur créé</p>
          <p className="mt-2 text-sm text-slate-600">{resultMessage}</p>
          <p className="mt-1 text-xs text-slate-500">Adresse Gmail : {email}</p>
        </div>
        <Link href="/login" className="btn-primary w-full px-6 py-3.5 text-sm sm:w-auto sm:min-w-[280px]" style={{ borderRadius: '9999px' }}>
          {resultActive ? 'Se connecter →' : 'Retour à la connexion'}
        </Link>
      </div>
    );
  }

  return (
    <div className="space-y-5">
      {phase === 'gmail' && (
        <form onSubmit={verifyGmail} className="space-y-4" noValidate>
          <StepHeader num={1} title="Adresse Gmail préenregistrée" desc="Saisissez l’adresse Gmail autorisée par le Super Administrateur de School Manager RDC." />
          <div>
            <label className={labelClass} htmlFor="admin-gmail">Saisissez votre adresse Gmail préenregistrée *</label>
            <div className="relative">
              <span className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400">
                <Mail className="h-5 w-5" strokeWidth={1.8} />
              </span>
              <input
                id="admin-gmail"
                type="email"
                className={`${inputClass} pl-11`}
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="administrateur@gmail.com"
                autoComplete="email"
              />
            </div>
            <p className="mt-1 text-xs text-slate-500">
              Aucun lien d’invitation n’est envoyé : votre adresse doit déjà figurer dans la liste du Super Administrateur.
            </p>
          </div>
          <ErrorBanner message={error} />
          <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-between">
            <button type="button" onClick={onCancel} className="btn-secondary-light px-5 py-3 text-sm" style={{ borderRadius: '9999px' }}>
              ← Changer de type de compte
            </button>
            <button type="submit" disabled={loading} className={`btn-primary px-6 py-3 text-sm ${loading ? 'btn-loading' : ''}`} style={{ borderRadius: '9999px' }}>
              {loading ? (<><span className="btn-spinner" /> Vérification…</>) : 'Vérifier mon adresse Gmail'}
            </button>
          </div>
        </form>
      )}

      {phase === 'form' && authorization && (
        <form onSubmit={requestCode} className="space-y-4" noValidate>
          <StepHeader num={2} title="Créer votre compte" desc="Les informations préenregistrées sont verrouillées : seuls vos coordonnées personnelles sont modifiables." />

          <div className="rounded-2xl border border-blue-200 bg-blue-50/40 p-4">
            <div className="mb-3 flex items-center gap-2">
              <Lock className="h-4 w-4 text-blue-600" strokeWidth={2} />
              <p className="text-sm font-semibold text-slate-700">Informations préenregistrées</p>
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label className={labelClass}>Nom</label>
                <input className={lockedClass} value={authorization.nom} readOnly disabled />
              </div>
              <div>
                <label className={labelClass}>Post-nom</label>
                <input className={lockedClass} value={authorization.postNom || '—'} readOnly disabled />
              </div>
              <div>
                <label className={labelClass}>Prénom</label>
                <input className={lockedClass} value={authorization.prenom} readOnly disabled />
              </div>
              <div>
                <label className={labelClass}>Adresse Gmail préenregistrée</label>
                <input className={lockedClass} value={authorization.email} readOnly disabled />
              </div>
              {authorization.fonction && (
                <div className="sm:col-span-2">
                  <label className={labelClass}>Fonction</label>
                  <input className={lockedClass} value={authorization.fonction} readOnly disabled />
                </div>
              )}
            </div>
            <p className="mt-3 text-xs text-slate-500">
              Une erreur ? Contactez l’administration de School Manager RDC : ces champs ne peuvent pas être modifiés ici.
            </p>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className={labelClass} htmlFor="admin-sexe">Sexe</label>
              <select id="admin-sexe" className={inputClass} value={sexe} onChange={(e) => setSexe(e.target.value)}>
                <option value="">—</option>
                <option value="M">Masculin</option>
                <option value="F">Féminin</option>
              </select>
            </div>
            <div>
              <label className={labelClass} htmlFor="admin-telephone">Numéro de téléphone</label>
              <div className="relative">
                <span className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400">
                  <Phone className="h-5 w-5" strokeWidth={1.8} />
                </span>
                <input id="admin-telephone" type="tel" className={`${inputClass} pl-11`} value={telephone} onChange={(e) => setTelephone(e.target.value)} placeholder="+243 ..." />
              </div>
            </div>
          </div>

          <div className="rounded-2xl border border-slate-200 bg-slate-50/50 p-4">
            <div className="mb-3 flex items-center gap-2">
              <User className="h-4 w-4 text-blue-600" strokeWidth={2} />
              <p className="text-sm font-semibold text-slate-700">Photo de profil</p>
            </div>
            <ProfilePhotoUpload value={profilePhotoUrl} onChange={setProfilePhotoUrl} />
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className={labelClass} htmlFor="admin-password">Mot de passe *</label>
              <div className="relative">
                <span className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400"><Lock className="h-5 w-5" strokeWidth={1.8} /></span>
                <input id="admin-password" type={showPassword ? 'text' : 'password'} className={`${inputClass} pl-11 pr-12`} value={password} onChange={(e) => setPassword(e.target.value)} placeholder="Minimum 8 caractères" autoComplete="new-password" />
                <button type="button" onClick={() => setShowPassword(!showPassword)} className="absolute right-3.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600" tabIndex={-1} aria-label={showPassword ? 'Masquer' : 'Afficher'}>
                  {showPassword ? <EyeOff className="h-5 w-5" strokeWidth={1.8} /> : <Eye className="h-5 w-5" strokeWidth={1.8} />}
                </button>
              </div>
            </div>
            <div>
              <label className={labelClass} htmlFor="admin-password-confirm">Confirmation du mot de passe *</label>
              <div className="relative">
                <span className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400"><Lock className="h-5 w-5" strokeWidth={1.8} /></span>
                <input id="admin-password-confirm" type={showPassword ? 'text' : 'password'} className={`${inputClass} pl-11`} value={confirmPassword} onChange={(e) => setConfirmPassword(e.target.value)} placeholder="Confirmer le mot de passe" autoComplete="new-password" />
              </div>
            </div>
          </div>

          <ErrorBanner message={error} />

          <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-between">
            <button type="button" onClick={() => { setError(''); setPhase('gmail'); }} className="btn-secondary-light px-5 py-3 text-sm" style={{ borderRadius: '9999px' }}>
              ← Retour
            </button>
            <button type="submit" disabled={loading} className={`btn-primary px-6 py-3 text-sm ${loading ? 'btn-loading' : ''}`} style={{ borderRadius: '9999px' }}>
              {loading ? (<><span className="btn-spinner" /> Envoi du code…</>) : 'Recevoir mon code de vérification'}
            </button>
          </div>
        </form>
      )}

      {phase === 'code' && (
        <form onSubmit={createAccount} className="space-y-4" noValidate>
          <StepHeader num={3} title="Vérification de votre Gmail" desc="Saisissez le code à 6 chiffres envoyé à votre adresse Gmail préenregistrée." />
          <div className="rounded-xl border border-blue-200 bg-blue-50/50 px-4 py-3 text-sm text-slate-700">
            Code envoyé à <span className="font-semibold text-blue-700">{email}</span>. Il expire au bout de 15 minutes.
          </div>
          <div>
            <label className={labelClass} htmlFor="admin-otp">Code de vérification *</label>
            <input
              id="admin-otp"
              className={`${inputClass} text-center text-lg font-bold tracking-[0.5em]`}
              value={code}
              onChange={(e) => setCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
              placeholder="000000"
              inputMode="numeric"
              autoComplete="one-time-code"
            />
          </div>
          {notice && <p className="rounded-lg bg-green-50 px-3 py-2 text-xs font-medium text-green-700">{notice}</p>}
          <ErrorBanner message={error} />
          <div className="flex flex-col-reverse gap-2 sm:flex-row sm:items-center sm:justify-between">
            <button type="button" onClick={resendCode} disabled={loading} className="text-sm font-medium text-blue-600 hover:underline disabled:opacity-50">
              Renvoyer le code
            </button>
            <button type="submit" disabled={loading} className={`btn-primary px-6 py-3 text-sm ${loading ? 'btn-loading' : ''}`} style={{ borderRadius: '9999px' }}>
              {loading ? (<><span className="btn-spinner" /> Création du compte…</>) : 'Créer mon compte'}
            </button>
          </div>
        </form>
      )}
    </div>
  );
}
