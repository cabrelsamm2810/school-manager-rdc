'use client';

import { useEffect, useState } from 'react';
import { Avatar } from '@/components/ui/Avatar';
import { Icon } from '@/components/ui/Icon';
import { ADMIN_STATUS_BADGE, formatDate, formatDateTime } from './administrateur-ui';

type Detail = {
  id: string;
  nom: string;
  postNom: string;
  prenom: string;
  email: string;
  telephone: string;
  role: string;
  userStatus: string;
  createdAt: string;
  lastLoginAt: string | null;
  profilePhotoUrl: string | null;
  invitationExpiresAt: string | null;
};

type HistoriqueEntry = {
  id: string;
  userName: string;
  action: string;
  module: string;
  details: string;
  createdAt: string;
  direction: 'par' | 'sur';
};

const ACTION_LABELS: Record<string, string> = {
  CREATE_ADMIN: 'Administrateur créé',
  UPDATE_ADMIN: 'Profil modifié',
  UPDATE_ADMIN_STATUS: 'Statut modifié',
  RESET_ADMIN_ACCESS: 'Accès réinitialisés',
  ACCEPT_INVITATION: 'Invitation acceptée',
};

/** Fiche d'un administrateur : identité, statut et historique des actions. */
export function AdministrateurDetailPanel({
  adminId,
  onClose,
}: {
  adminId: string | null;
  onClose: () => void;
}) {
  const [detail, setDetail] = useState<Detail | null>(null);
  const [historique, setHistorique] = useState<HistoriqueEntry[]>([]);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!adminId) return;
    let active = true;
    setLoading(true);
    setDetail(null);
    setHistorique([]);
    fetch(`/api/admin/administrateurs/${adminId}`)
      .then((res) => res.json())
      .then((data) => {
        if (!active) return;
        if (data.administrateur) setDetail(data.administrateur);
        setHistorique(data.historique ?? []);
      })
      .catch(() => undefined)
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [adminId]);

  if (!adminId) return null;

  const badge = detail ? ADMIN_STATUS_BADGE[detail.userStatus] ?? ADMIN_STATUS_BADGE.EN_ATTENTE : null;

  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-slate-900/40 backdrop-blur-sm">
      <button type="button" className="flex-1 cursor-default" aria-label="Fermer" onClick={onClose} />
      <aside className="flex h-full w-full max-w-md flex-col bg-white shadow-xl">
        <div className="flex items-start justify-between gap-3 border-b border-slate-200 px-5 py-4">
          <h2 className="text-base font-semibold text-slate-900">Fiche administrateur</h2>
          <button
            type="button"
            onClick={onClose}
            className="flex h-8 w-8 items-center justify-center rounded-full text-slate-400 transition hover:bg-slate-100 hover:text-slate-600"
            aria-label="Fermer"
          >
            <Icon name="close" className="h-4 w-4" />
          </button>
        </div>

        <div className="min-h-0 flex-1 overflow-y-auto px-5 py-4">
          {loading && !detail ? (
            <div className="space-y-3">
              <div className="h-16 animate-pulse rounded-xl bg-slate-100" />
              <div className="h-24 animate-pulse rounded-xl bg-slate-50" />
            </div>
          ) : detail ? (
            <>
              <div className="flex items-center gap-3">
                <Avatar photoUrl={detail.profilePhotoUrl} prenom={detail.prenom} nom={detail.nom} size="lg" />
                <div className="min-w-0">
                  <p className="truncate text-[15px] font-semibold text-slate-900">
                    {detail.prenom} {detail.nom} {detail.postNom}
                  </p>
                  <p className="truncate text-[12.5px] text-slate-500">{detail.email}</p>
                  {badge && (
                    <span className={`mt-1 inline-flex rounded-full px-2 py-0.5 text-[11px] font-medium ${badge.className}`}>
                      {badge.label}
                    </span>
                  )}
                </div>
              </div>

              <dl className="mt-4 space-y-2.5 rounded-xl border border-slate-200 p-3.5 text-[13px]">
                <div className="flex justify-between gap-3">
                  <dt className="text-slate-500">Téléphone</dt>
                  <dd className="text-right font-medium text-slate-800">{detail.telephone || '—'}</dd>
                </div>
                <div className="flex justify-between gap-3">
                  <dt className="text-slate-500">Rôle</dt>
                  <dd className="text-right font-medium text-slate-800">Administrateur SMD</dd>
                </div>
                <div className="flex justify-between gap-3">
                  <dt className="text-slate-500">Créé le</dt>
                  <dd className="text-right font-medium text-slate-800">{formatDate(detail.createdAt)}</dd>
                </div>
                <div className="flex justify-between gap-3">
                  <dt className="text-slate-500">Dernière connexion</dt>
                  <dd className="text-right font-medium text-slate-800">
                    {detail.lastLoginAt ? formatDateTime(detail.lastLoginAt) : 'Jamais'}
                  </dd>
                </div>
                {detail.invitationExpiresAt && (
                  <div className="flex justify-between gap-3">
                    <dt className="text-slate-500">Invitation valable jusqu’au</dt>
                    <dd className="text-right font-medium text-slate-800">{formatDate(detail.invitationExpiresAt)}</dd>
                  </div>
                )}
              </dl>

              <h3 className="mb-2 mt-5 text-[13px] font-semibold text-slate-900">Historique des actions</h3>
              {historique.length === 0 ? (
                <p className="rounded-xl border border-dashed border-slate-200 px-3 py-6 text-center text-[12.5px] text-slate-400">
                  Aucune action enregistrée.
                </p>
              ) : (
                <ul className="space-y-2">
                  {historique.map((entry) => (
                    <li key={entry.id} className="rounded-xl border border-slate-200 px-3 py-2.5">
                      <div className="flex items-start justify-between gap-2">
                        <p className="text-[12.5px] font-medium text-slate-800">
                          {ACTION_LABELS[entry.action] ?? entry.action}
                        </p>
                        <span className="shrink-0 text-[11px] text-slate-400">{formatDateTime(entry.createdAt)}</span>
                      </div>
                      {entry.details && <p className="mt-0.5 text-[12px] leading-snug text-slate-500">{entry.details}</p>}
                      <p className="mt-1 text-[11px] text-slate-400">
                        {entry.direction === 'sur' ? 'Par ' : 'Action de '}
                        {entry.userName || 'Système'}
                      </p>
                    </li>
                  ))}
                </ul>
              )}
            </>
          ) : (
            <p className="py-10 text-center text-[13px] text-slate-500">Administrateur introuvable.</p>
          )}
        </div>
      </aside>
    </div>
  );
}
