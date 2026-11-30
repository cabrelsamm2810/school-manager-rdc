'use client';

import { FormEvent, useEffect, useState } from 'react';
import { KeyRound } from 'lucide-react';

const inputClass = 'reg-field';
const labelClass = 'mb-1.5 block text-sm font-medium text-slate-700';

type Etat = 'inconnu' | 'cache' | 'visible' | 'cree';

/**
 * Bloc d'amorçage affiché sur /register uniquement tant qu'aucun SUPER_ADMIN
 * n'existe ET que BOOTSTRAP_TOKEN est défini côté serveur : il disparaît de
 * lui-même après la création du premier compte (et dès que le jeton est retiré).
 * La création passe par POST /api/bootstrap/super-admin, qui exige le même jeton.
 */
export function BootstrapSuperAdminCard() {
  const [etat, setEtat] = useState<Etat>('inconnu');
  const [ownerEmail, setOwnerEmail] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [form, setForm] = useState({ code: '', nom: '', postNom: '', prenom: '', email: '', password: '' });

  useEffect(() => {
    let actif = true;
    fetch('/api/bootstrap/super-admin')
      .then((r) => r.json())
      .then((data) => {
        if (!actif) return;
        if (data?.ownerEmail) {
          setOwnerEmail(data.ownerEmail);
          setForm((prev) => ({ ...prev, email: prev.email || data.ownerEmail }));
        }
        setEtat(data?.enabled && !data?.superAdminExists ? 'visible' : 'cache');
      })
      .catch(() => actif && setEtat('cache'));
    return () => { actif = false; };
  }, []);

  if (etat === 'inconnu' || etat === 'cache') return null;

  if (etat === 'cree') {
    return (
      <div className="mt-6 rounded-2xl border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-800">
        Compte super administrateur créé. Vous pouvez maintenant vous connecter ; ce bloc disparaît définitivement.
      </div>
    );
  }

  const update = (champ: keyof typeof form) => (e: React.ChangeEvent<HTMLInputElement>) =>
    setForm((prev) => ({ ...prev, [champ]: e.target.value }));

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const res = await fetch('/api/bootstrap/super-admin', {
        method: 'POST',
        headers: { 'content-type': 'application/json', 'x-bootstrap-token': form.code },
        body: JSON.stringify({
          email: form.email,
          password: form.password,
          nom: form.nom,
          postNom: form.postNom,
          prenom: form.prenom,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(data?.error ?? 'Création impossible.');
        return;
      }
      setEtat('cree');
    } catch {
      setError('Création impossible : vérifiez votre connexion.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <form onSubmit={submit} className="mt-6 rounded-2xl border border-amber-200 bg-amber-50/70 p-4">
      <p className="flex items-center gap-2 text-sm font-semibold text-amber-900">
        <KeyRound className="h-4 w-4" /> Amorçage du super administrateur
      </p>
      <p className="mt-1 text-xs text-amber-800">
        Visible uniquement tant qu&apos;aucun super administrateur n&apos;existe. Saisissez le code
        d&apos;amorçage (BOOTSTRAP_TOKEN) configuré sur le serveur.
      </p>

      <div className="mt-3 grid gap-3 sm:grid-cols-2">
        <div className="sm:col-span-2">
          <label className={labelClass} htmlFor="boot-code">Code d&apos;amorçage</label>
          <input id="boot-code" type="password" required value={form.code} onChange={update('code')}
            className={inputClass} autoComplete="off" />
        </div>
        <div>
          <label className={labelClass} htmlFor="boot-nom">Nom</label>
          <input id="boot-nom" required value={form.nom} onChange={update('nom')} className={inputClass} />
        </div>
        <div>
          <label className={labelClass} htmlFor="boot-postnom">Post-nom</label>
          <input id="boot-postnom" value={form.postNom} onChange={update('postNom')} className={inputClass} />
        </div>
        <div>
          <label className={labelClass} htmlFor="boot-prenom">Prénom</label>
          <input id="boot-prenom" required value={form.prenom} onChange={update('prenom')} className={inputClass} />
        </div>
        <div>
          <label className={labelClass} htmlFor="boot-email">Email du propriétaire</label>
          <input id="boot-email" type="email" required readOnly value={form.email} className={inputClass} />
          <p className="mt-1 text-xs text-amber-800">Seul {ownerEmail} est autorisé à l&apos;amorçage.</p>
        </div>
        <div className="sm:col-span-2">
          <label className={labelClass} htmlFor="boot-password">Mot de passe (8 caractères minimum)</label>
          <input id="boot-password" type="password" required minLength={8} value={form.password}
            onChange={update('password')} className={inputClass} autoComplete="new-password" />
        </div>
      </div>

      {error && <p className="mt-3 text-sm text-red-600">{error}</p>}

      <button type="submit" disabled={loading}
        className={`btn-primary mt-4 min-h-[2.75rem] px-6 py-2.5 text-sm ${loading ? 'btn-loading' : ''}`}
        style={{ borderRadius: '9999px' }}
      >
        {loading ? (<><span className="btn-spinner" /> Création…</>) : 'Créer le super administrateur'}
      </button>
    </form>
  );
}
