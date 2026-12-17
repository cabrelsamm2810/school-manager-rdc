'use client';

import { useEffect, useRef, useState, SyntheticEvent } from 'react';
import { Icon } from '@/components/ui/Icon';

export type AdministrateurEditable = {
  id: string;
  nom: string;
  postNom: string;
  prenom: string;
  email: string;
  telephone: string;
  userStatus: string;
  profilePhotoUrl: string | null;
};

type CreateResult = {
  email: string;
  invitationUrl?: string;
  emailSent?: boolean;
};

const inputClass =
  'w-full rounded-xl border border-slate-300 px-3 py-2.5 text-sm text-slate-900 outline-none transition placeholder:text-slate-400 focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20';
const labelClass = 'mb-1.5 block text-[13px] font-medium text-slate-700';

const emptyForm = {
  nom: '',
  postNom: '',
  prenom: '',
  email: '',
  telephone: '',
  mode: 'invitation' as 'invitation' | 'password',
  password: '',
  statut: 'ACTIF' as 'ACTIF' | 'SUSPENDU' | 'EN_ATTENTE',
};

/**
 * Création / modification d'un administrateur.
 *
 * Création : invitation sécurisée par email (compte « En attente » jusqu'à
 * l'acceptation) ou mot de passe temporaire choisi par le Super Administrateur.
 */
export function AdministrateurFormModal({
  open,
  editing,
  onClose,
  onSaved,
}: {
  open: boolean;
  editing: AdministrateurEditable | null;
  onClose: () => void;
  onSaved: (message: string) => void;
}) {
  const [form, setForm] = useState(emptyForm);
  const [photo, setPhoto] = useState<File | null>(null);
  const [photoPreview, setPhotoPreview] = useState<string | null>(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [created, setCreated] = useState<CreateResult | null>(null);
  const [copied, setCopied] = useState(false);
  const fileInput = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!open) return;
    setError('');
    setCreated(null);
    setCopied(false);
    setPhoto(null);
    setPhotoPreview(null);
    setForm(
      editing
        ? {
            nom: editing.nom,
            postNom: editing.postNom,
            prenom: editing.prenom,
            email: editing.email,
            telephone: editing.telephone,
            mode: 'invitation',
            password: '',
            // Un compte en attente garde son statut : le passer ACTIF tuerait son invitation.
            statut:
              editing.userStatus === 'SUSPENDU'
                ? 'SUSPENDU'
                : editing.userStatus === 'EN_ATTENTE'
                  ? 'EN_ATTENTE'
                  : 'ACTIF',
          }
        : emptyForm
    );
  }, [open, editing]);

  useEffect(() => {
    if (!photo) return;
    const url = URL.createObjectURL(photo);
    setPhotoPreview(url);
    return () => URL.revokeObjectURL(url);
  }, [photo]);

  if (!open) return null;

  function update<K extends keyof typeof form>(key: K, value: (typeof form)[K]) {
    setForm((prev) => ({ ...prev, [key]: value }));
  }

  async function handleSubmit(event: SyntheticEvent) {
    event.preventDefault();
    setError('');
    setLoading(true);
    try {
      if (editing) {
        const res = await fetch(`/api/admin/administrateurs/${editing.id}`, {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            nom: form.nom,
            postNom: form.postNom,
            prenom: form.prenom,
            email: form.email,
            telephone: form.telephone,
            // Envoyé uniquement s'il a changé : un simple changement de téléphone
            // ne doit pas modifier le statut d'un compte invité.
            ...(form.statut !== editing.userStatus ? { statut: form.statut } : {}),
          }),
        });
        const result = await res.json();
        if (!res.ok) throw new Error(result.error ?? 'Enregistrement impossible.');
        onSaved('Profil de l’administrateur mis à jour.');
        onClose();
        return;
      }

      const body = new FormData();
      body.set('nom', form.nom);
      body.set('postNom', form.postNom);
      body.set('prenom', form.prenom);
      body.set('email', form.email);
      body.set('telephone', form.telephone);
      body.set('mode', form.mode);
      if (form.mode === 'password') {
        body.set('password', form.password);
        body.set('statut', form.statut);
      }
      if (photo) body.set('photo', photo);

      const res = await fetch('/api/admin/administrateurs', { method: 'POST', body });
      const result = await res.json();
      if (!res.ok) throw new Error(result.error ?? 'Création impossible.');

      onSaved(
        form.mode === 'invitation'
          ? 'Administrateur créé — invitation générée.'
          : 'Administrateur créé avec un mot de passe temporaire.'
      );

      if (form.mode === 'invitation') {
        setCreated({
          email: result.administrateur?.email ?? form.email,
          invitationUrl: result.invitationUrl,
          emailSent: result.emailSent,
        });
      } else {
        onClose();
      }
    } catch (err) {
      setError((err as Error).message || 'Une erreur est survenue.');
    } finally {
      setLoading(false);
    }
  }

  async function copyLink() {
    if (!created?.invitationUrl) return;
    try {
      await navigator.clipboard.writeText(created.invitationUrl);
      setCopied(true);
    } catch {
      setCopied(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-slate-900/50 p-0 backdrop-blur-sm sm:items-center sm:p-4">
      <div className="flex max-h-[92dvh] w-full max-w-lg flex-col overflow-hidden rounded-t-2xl bg-white shadow-xl sm:rounded-2xl">
        <div className="flex items-start justify-between gap-3 border-b border-slate-200 px-5 py-4">
          <div>
            <h2 className="text-base font-semibold text-slate-900">
              {editing ? 'Modifier l’administrateur' : 'Nouvel administrateur'}
            </h2>
            <p className="mt-0.5 text-[12.5px] text-slate-500">
              {editing ? editing.email : 'Rôle : Administrateur School Manager RDC'}
            </p>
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

        {created ? (
          <div className="space-y-4 px-5 py-5">
            <div className="flex items-start gap-3 rounded-xl border border-green-200 bg-green-50 px-4 py-3">
              <Icon name="check-circle" className="mt-0.5 h-4 w-4 shrink-0 text-green-600" />
              <div className="text-[13px] text-green-800">
                <p className="font-medium">Compte administrateur créé.</p>
                <p className="mt-0.5">
                  {created.emailSent
                    ? `Invitation envoyée à ${created.email}.`
                    : `L’email n’a pas pu être envoyé : transmettez le lien ci-dessous à ${created.email}.`}
                </p>
              </div>
            </div>

            {created.invitationUrl && (
              <div>
                <p className={labelClass}>Lien d’invitation sécurisé (valable 7 jours)</p>
                <div className="flex items-center gap-2">
                  <input readOnly value={created.invitationUrl} className={`${inputClass} truncate bg-slate-50`} />
                  <button
                    type="button"
                    onClick={copyLink}
                    className="shrink-0 rounded-xl border border-slate-200 px-3 py-2.5 text-[13px] font-medium text-slate-700 transition hover:bg-slate-50"
                  >
                    {copied ? 'Copié' : 'Copier'}
                  </button>
                </div>
              </div>
            )}

            <button
              type="button"
              onClick={onClose}
              className="w-full rounded-xl bg-blue-600 py-2.5 text-sm font-semibold text-white transition hover:bg-blue-700"
            >
              Terminer
            </button>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="flex min-h-0 flex-1 flex-col">
            <div className="min-h-0 flex-1 space-y-3.5 overflow-y-auto px-5 py-4">
              {!editing && (
                <div className="flex items-center gap-3">
                  <div className="flex h-14 w-14 shrink-0 items-center justify-center overflow-hidden rounded-full bg-slate-100 text-slate-400">
                    {photoPreview ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img src={photoPreview} alt="Aperçu" className="h-full w-full object-cover" />
                    ) : (
                      <Icon name="photo" className="h-5 w-5" />
                    )}
                  </div>
                  <div>
                    <p className={labelClass}>Photo de profil (facultatif)</p>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => fileInput.current?.click()}
                        className="rounded-lg border border-slate-200 px-2.5 py-1.5 text-[12.5px] font-medium text-slate-700 transition hover:bg-slate-50"
                      >
                        Choisir une photo
                      </button>
                      {photo && (
                        <button
                          type="button"
                          onClick={() => setPhoto(null)}
                          className="text-[12.5px] font-medium text-slate-500 hover:text-slate-700"
                        >
                          Retirer
                        </button>
                      )}
                    </div>
                    <input
                      ref={fileInput}
                      type="file"
                      accept="image/*"
                      className="hidden"
                      onChange={(e) => setPhoto(e.target.files?.[0] ?? null)}
                    />
                  </div>
                </div>
              )}

              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label className={labelClass} htmlFor="adm-nom">Nom</label>
                  <input id="adm-nom" required value={form.nom} onChange={(e) => update('nom', e.target.value)} className={inputClass} placeholder="Mukendi" />
                </div>
                <div>
                  <label className={labelClass} htmlFor="adm-postnom">Post-nom</label>
                  <input id="adm-postnom" value={form.postNom} onChange={(e) => update('postNom', e.target.value)} className={inputClass} placeholder="Kalonji" />
                </div>
              </div>

              <div>
                <label className={labelClass} htmlFor="adm-prenom">Prénom</label>
                <input id="adm-prenom" required value={form.prenom} onChange={(e) => update('prenom', e.target.value)} className={inputClass} placeholder="Joseph" />
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label className={labelClass} htmlFor="adm-email">Adresse Gmail</label>
                  <input id="adm-email" type="email" required value={form.email} onChange={(e) => update('email', e.target.value)} className={inputClass} placeholder="administrateur@gmail.com" />
                </div>
                <div>
                  <label className={labelClass} htmlFor="adm-tel">Téléphone</label>
                  <input id="adm-tel" value={form.telephone} onChange={(e) => update('telephone', e.target.value)} className={inputClass} placeholder="+243 …" />
                </div>
              </div>

              {!editing && (
                <>
                  <div>
                    <p className={labelClass}>Accès initial</p>
                    <div className="grid gap-2 sm:grid-cols-2">
                      {([
                        { value: 'invitation', title: 'Invitation sécurisée', hint: 'Lien envoyé par email' },
                        { value: 'password', title: 'Mot de passe temporaire', hint: 'Saisi par vous' },
                      ] as const).map((option) => (
                        <button
                          key={option.value}
                          type="button"
                          onClick={() => update('mode', option.value)}
                          className={`rounded-xl border px-3 py-2.5 text-left transition ${
                            form.mode === option.value
                              ? 'border-blue-500 bg-blue-50/60 ring-1 ring-blue-500/30'
                              : 'border-slate-200 hover:bg-slate-50'
                          }`}
                        >
                          <span className="block text-[13px] font-semibold text-slate-800">{option.title}</span>
                          <span className="mt-0.5 block text-[11.5px] text-slate-500">{option.hint}</span>
                        </button>
                      ))}
                    </div>
                  </div>

                  {form.mode === 'password' ? (
                    <div className="grid gap-3 sm:grid-cols-2">
                      <div>
                        <label className={labelClass} htmlFor="adm-password">Mot de passe temporaire</label>
                        <input
                          id="adm-password"
                          type="text"
                          minLength={8}
                          required
                          value={form.password}
                          onChange={(e) => update('password', e.target.value)}
                          className={inputClass}
                          placeholder="8 caractères minimum"
                        />
                      </div>
                      <div>
                        <label className={labelClass} htmlFor="adm-statut">Statut</label>
                        <select id="adm-statut" value={form.statut} onChange={(e) => update('statut', e.target.value as 'ACTIF' | 'SUSPENDU')} className={inputClass}>
                          <option value="ACTIF">Actif</option>
                          <option value="SUSPENDU">Suspendu</option>
                        </select>
                      </div>
                    </div>
                  ) : (
                    <p className="rounded-xl bg-slate-50 px-3 py-2.5 text-[12.5px] leading-relaxed text-slate-500">
                      Le compte reste <strong className="font-semibold text-slate-700">en attente</strong> jusqu’à ce que
                      l’administrateur confirme son adresse, choisisse son mot de passe et ajoute sa photo.
                    </p>
                  )}
                </>
              )}

              {editing && (
                <div>
                  <label className={labelClass} htmlFor="adm-statut-edit">Statut</label>
                  <select
                    id="adm-statut-edit"
                    value={form.statut}
                    disabled={editing.userStatus === 'EN_ATTENTE'}
                    onChange={(e) => update('statut', e.target.value as 'ACTIF' | 'SUSPENDU')}
                    className={`${inputClass} disabled:cursor-not-allowed disabled:bg-slate-50 disabled:text-slate-500`}
                  >
                    {editing.userStatus === 'EN_ATTENTE' && (
                      <option value="EN_ATTENTE">En attente d’invitation</option>
                    )}
                    <option value="ACTIF">Actif</option>
                    <option value="SUSPENDU">Suspendu</option>
                  </select>
                  {editing.userStatus === 'EN_ATTENTE' && (
                    <p className="mt-1.5 text-[12px] text-slate-500">
                      Le statut change à l’acceptation de l’invitation. Utilisez « Réinitialiser » pour renvoyer un lien.
                    </p>
                  )}
                </div>
              )}

              {error && (
                <p className="flex items-start gap-2 rounded-xl bg-red-50 px-3 py-2.5 text-[12.5px] font-medium text-red-700">
                  <Icon name="alert" className="mt-0.5 h-4 w-4 shrink-0" />
                  {error}
                </p>
              )}
            </div>

            <div className="flex items-center justify-end gap-2 border-t border-slate-200 px-5 py-3.5">
              <button
                type="button"
                onClick={onClose}
                className="rounded-xl border border-slate-200 px-4 py-2.5 text-[13px] font-medium text-slate-600 transition hover:bg-slate-50"
              >
                Annuler
              </button>
              <button
                type="submit"
                disabled={loading}
                className="flex items-center gap-2 rounded-xl bg-blue-600 px-4 py-2.5 text-[13px] font-semibold text-white transition hover:bg-blue-700 disabled:opacity-60"
              >
                {loading && <span className="btn-spinner h-3.5 w-3.5" />}
                {editing ? 'Enregistrer' : 'Créer l’administrateur'}
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
