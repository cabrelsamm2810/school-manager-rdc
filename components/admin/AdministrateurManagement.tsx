'use client';

import { useCallback, useEffect, useState } from 'react';
import { Avatar } from '@/components/ui/Avatar';
import { Icon } from '@/components/ui/Icon';
import { ConfirmDialog } from './ConfirmDialog';
import { AdministrateurFormModal, type AdministrateurEditable } from './AdministrateurFormModal';
import { AdministrateurDetailPanel } from './AdministrateurDetailPanel';
import { AdministrateurResetModal } from './AdministrateurResetModal';
import { ADMIN_STATUS_BADGE, formatDate, formatDateTime, fullName } from './administrateur-ui';

type Administrateur = AdministrateurEditable & {
  role: string;
  isActive: boolean;
  createdAt: string;
  lastLoginAt: string | null;
  invitationExpiresAt: string | null;
};

type Stats = { total: number; actifs: number; enAttente: number; suspendus: number };

const STATUS_FILTERS = [
  { value: '', label: 'Tous les statuts' },
  { value: 'ACTIF', label: 'Actifs' },
  { value: 'EN_ATTENTE', label: 'En attente' },
  { value: 'SUSPENDU', label: 'Suspendus' },
];

const selectClass =
  'rounded-xl border border-slate-300 bg-white px-3 py-2.5 text-sm text-slate-700 outline-none transition focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20';

function StatMini({ label, value, icon, color }: { label: string; value: number; icon: string; color: string }) {
  return (
    <div className="rounded-xl border border-slate-200 bg-white px-3.5 py-3">
      <div className="flex items-center gap-2">
        <Icon name={icon} className={`h-4 w-4 ${color}`} />
        <span className="text-[11.5px] font-medium uppercase tracking-wide text-slate-500">{label}</span>
      </div>
      <p className="mt-1 text-xl font-semibold text-slate-900">{value}</p>
    </div>
  );
}

/**
 * Module « Administrateurs » du Super Administrateur.
 *
 * Création, consultation, modification, activation/suspension et
 * réinitialisation des accès des comptes de rôle ADMIN_SCHOOL_MANAGER_RDC.
 * Toutes les vérifications de rôle sont refaites côté serveur.
 */
export function AdministrateurManagement() {
  const [administrateurs, setAdministrateurs] = useState<Administrateur[]>([]);
  const [stats, setStats] = useState<Stats>({ total: 0, actifs: 0, enAttente: 0, suspendus: 0 });
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState('');

  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<Administrateur | null>(null);
  const [detailId, setDetailId] = useState<string | null>(null);
  const [resetTarget, setResetTarget] = useState<{ id: string; email: string } | null>(null);
  const [confirmTarget, setConfirmTarget] = useState<Administrateur | null>(null);
  const [toast, setToast] = useState('');
  const [busyId, setBusyId] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (search) params.set('search', search);
      if (status) params.set('status', status);
      const res = await fetch(`/api/admin/administrateurs?${params.toString()}`);
      const data = await res.json();
      if (res.ok) {
        setAdministrateurs(data.administrateurs ?? []);
        setStats(data.stats ?? { total: 0, actifs: 0, enAttente: 0, suspendus: 0 });
      }
    } catch {
      // silencieux : l'écran garde les données précédentes
    } finally {
      setLoading(false);
    }
  }, [search, status]);

  useEffect(() => {
    const timer = setTimeout(load, search ? 350 : 0);
    return () => clearTimeout(timer);
  }, [load, search]);

  useEffect(() => {
    if (!toast) return;
    const timer = setTimeout(() => setToast(''), 4000);
    return () => clearTimeout(timer);
  }, [toast]);

  async function toggleStatus(admin: Administrateur) {
    setBusyId(admin.id);
    try {
      const res = await fetch(`/api/admin/administrateurs/${admin.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ statut: admin.userStatus === 'ACTIF' ? 'SUSPENDU' : 'ACTIF' }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? 'Action impossible.');
      setToast(admin.userStatus === 'ACTIF' ? 'Compte suspendu.' : 'Compte activé.');
      load();
    } catch (err) {
      setToast((err as Error).message);
    } finally {
      setBusyId(null);
      setConfirmTarget(null);
    }
  }

  function rowActions(admin: Administrateur) {
    return (
      <div className="flex items-center justify-end gap-0.5">
        <button
          type="button"
          onClick={() => setDetailId(admin.id)}
          className="flex h-8 w-8 items-center justify-center rounded-lg text-slate-400 transition hover:bg-slate-100 hover:text-slate-700"
          aria-label={`Fiche de ${fullName(admin)}`}
          title="Fiche et historique"
        >
          <Icon name="eye" className="h-4 w-4" />
        </button>
        <button
          type="button"
          onClick={() => { setEditing(admin); setFormOpen(true); }}
          className="flex h-8 w-8 items-center justify-center rounded-lg text-slate-400 transition hover:bg-slate-100 hover:text-blue-600"
          aria-label={`Modifier ${fullName(admin)}`}
          title="Modifier"
        >
          <Icon name="edit" className="h-4 w-4" />
        </button>
        <button
          type="button"
          onClick={() => setConfirmTarget(admin)}
          disabled={busyId === admin.id}
          className="flex h-8 w-8 items-center justify-center rounded-lg text-slate-400 transition hover:bg-slate-100 hover:text-amber-600 disabled:opacity-50"
          aria-label={admin.userStatus === 'ACTIF' ? `Suspendre ${fullName(admin)}` : `Activer ${fullName(admin)}`}
          title={admin.userStatus === 'ACTIF' ? 'Suspendre' : 'Activer'}
        >
          <Icon name={admin.userStatus === 'ACTIF' ? 'lock' : 'check-circle'} className="h-4 w-4" />
        </button>
        <button
          type="button"
          onClick={() => setResetTarget({ id: admin.id, email: admin.email })}
          className="flex h-8 w-8 items-center justify-center rounded-lg text-slate-400 transition hover:bg-slate-100 hover:text-blue-600"
          aria-label={`Réinitialiser les accès de ${fullName(admin)}`}
          title="Réinitialiser les accès"
        >
          <Icon name="refresh" className="h-4 w-4" />
        </button>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {/* ── En-tête ── */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-xl font-semibold tracking-tight text-slate-900 sm:text-2xl">Administrateurs</h1>
          <p className="mt-0.5 text-[13px] text-slate-500">
            Comptes de gestion de School Manager RDC — réservé au Super Administrateur
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={load}
            disabled={loading}
            className="flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-[13px] font-medium text-slate-600 transition hover:bg-slate-50 disabled:opacity-50"
          >
            <Icon name="refresh" className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} />
            <span className="hidden sm:inline">Actualiser</span>
          </button>
          <button
            type="button"
            onClick={() => { setEditing(null); setFormOpen(true); }}
            className="flex items-center gap-1.5 rounded-xl bg-blue-600 px-4 py-2.5 text-[13px] font-semibold text-white transition hover:bg-blue-700"
          >
            <Icon name="plus" className="h-4 w-4" />
            Ajouter un administrateur
          </button>
        </div>
      </div>

      {/* ── Statistiques ── */}
      <div className="grid grid-cols-2 gap-2.5 lg:grid-cols-4">
        <StatMini label="Total" value={stats.total} icon="people" color="text-blue-600" />
        <StatMini label="Actifs" value={stats.actifs} icon="check-circle" color="text-green-600" />
        <StatMini label="En attente" value={stats.enAttente} icon="clock" color="text-amber-600" />
        <StatMini label="Suspendus" value={stats.suspendus} icon="lock" color="text-red-600" />
      </div>

      {/* ── Recherche & filtre ── */}
      <div className="flex flex-col gap-2.5 sm:flex-row">
        <div className="relative flex-1">
          <Icon name="search" className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Rechercher par nom, adresse Gmail ou téléphone…"
            className="w-full rounded-xl border border-slate-300 bg-white py-2.5 pl-10 pr-4 text-sm text-slate-900 outline-none transition placeholder:text-slate-400 focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20"
          />
        </div>
        <select value={status} onChange={(e) => setStatus(e.target.value)} className={selectClass} aria-label="Filtrer par statut">
          {STATUS_FILTERS.map((option) => (
            <option key={option.value} value={option.value}>{option.label}</option>
          ))}
        </select>
      </div>

      {/* ── Liste ── */}
      {loading && administrateurs.length === 0 ? (
        <div className="space-y-2">
          {[0, 1, 2].map((i) => <div key={i} className="h-16 animate-pulse rounded-xl bg-slate-100" />)}
        </div>
      ) : administrateurs.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-200 bg-white px-6 py-14 text-center">
          <Icon name="people" className="mx-auto h-7 w-7 text-slate-300" />
          <p className="mt-3 text-sm font-medium text-slate-700">
            {search || status ? 'Aucun administrateur ne correspond à la recherche.' : 'Aucun administrateur pour le moment.'}
          </p>
          <p className="mt-1 text-[13px] text-slate-400">
            Créez un compte administrateur pour déléguer la gestion de la plateforme.
          </p>
        </div>
      ) : (
        <>
          {/* Tableau (écrans larges) */}
          <div className="hidden overflow-hidden rounded-2xl border border-slate-200 bg-white lg:block">
            <table className="w-full text-left text-[13px]">
              <thead className="border-b border-slate-200 bg-slate-50/70 text-[11.5px] uppercase tracking-wide text-slate-500">
                <tr>
                  <th className="px-4 py-2.5 font-semibold">Administrateur</th>
                  <th className="px-4 py-2.5 font-semibold">Téléphone</th>
                  <th className="px-4 py-2.5 font-semibold">Rôle</th>
                  <th className="px-4 py-2.5 font-semibold">Créé le</th>
                  <th className="px-4 py-2.5 font-semibold">Dernière connexion</th>
                  <th className="px-4 py-2.5 font-semibold">Statut</th>
                  <th className="px-4 py-2.5 text-right font-semibold">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {administrateurs.map((admin) => {
                  const badge = ADMIN_STATUS_BADGE[admin.userStatus] ?? ADMIN_STATUS_BADGE.EN_ATTENTE;
                  return (
                    <tr key={admin.id} className="transition-colors hover:bg-slate-50/70">
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-2.5">
                          <Avatar photoUrl={admin.profilePhotoUrl} prenom={admin.prenom} nom={admin.nom} size="sm" loading="lazy" />
                          <div className="min-w-0">
                            <p className="truncate font-medium text-slate-900">{fullName(admin)}</p>
                            <p className="truncate text-[12px] text-slate-500">{admin.email}</p>
                          </div>
                        </div>
                      </td>
                      <td className="px-4 py-3 text-slate-600">{admin.telephone || '—'}</td>
                      <td className="px-4 py-3 text-slate-600">Administrateur</td>
                      <td className="px-4 py-3 text-slate-600">{formatDate(admin.createdAt)}</td>
                      <td className="px-4 py-3 text-slate-600">
                        {admin.lastLoginAt ? formatDateTime(admin.lastLoginAt) : 'Jamais'}
                      </td>
                      <td className="px-4 py-3">
                        <span className={`inline-flex rounded-full px-2 py-0.5 text-[11px] font-medium ${badge.className}`}>
                          {badge.label}
                        </span>
                      </td>
                      <td className="px-2 py-3">{rowActions(admin)}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          {/* Cartes (mobile / tablette) */}
          <div className="space-y-2.5 lg:hidden">
            {administrateurs.map((admin) => {
              const badge = ADMIN_STATUS_BADGE[admin.userStatus] ?? ADMIN_STATUS_BADGE.EN_ATTENTE;
              return (
                <div key={admin.id} className="rounded-2xl border border-slate-200 bg-white p-3.5">
                  <div className="flex items-start gap-3">
                    <Avatar photoUrl={admin.profilePhotoUrl} prenom={admin.prenom} nom={admin.nom} size="md" loading="lazy" />
                    <div className="min-w-0 flex-1">
                      <div className="flex items-start justify-between gap-2">
                        <p className="truncate text-[14px] font-semibold text-slate-900">{fullName(admin)}</p>
                        <span className={`shrink-0 rounded-full px-2 py-0.5 text-[11px] font-medium ${badge.className}`}>
                          {badge.label}
                        </span>
                      </div>
                      <p className="truncate text-[12.5px] text-slate-500">{admin.email}</p>
                      <p className="mt-0.5 text-[12px] text-slate-500">
                        {admin.telephone || 'Téléphone non renseigné'}
                      </p>
                      <div className="mt-1.5 flex flex-wrap gap-x-3 gap-y-1 text-[11.5px] text-slate-400">
                        <span>Créé le {formatDate(admin.createdAt)}</span>
                        <span>
                          Connexion : {admin.lastLoginAt ? formatDateTime(admin.lastLoginAt) : 'jamais'}
                        </span>
                      </div>
                    </div>
                  </div>
                  <div className="mt-2 border-t border-slate-100 pt-1.5">{rowActions(admin)}</div>
                </div>
              );
            })}
          </div>
        </>
      )}

      {/* ── Modales et panneaux ── */}
      <AdministrateurFormModal
        open={formOpen}
        editing={editing}
        onClose={() => { setFormOpen(false); setEditing(null); }}
        onSaved={(message) => { setToast(message); load(); }}
      />

      <AdministrateurDetailPanel adminId={detailId} onClose={() => setDetailId(null)} />

      <AdministrateurResetModal
        administrateur={resetTarget}
        onClose={() => { setResetTarget(null); load(); }}
        onDone={(message) => { setToast(message); load(); }}
      />

      <ConfirmDialog
        open={confirmTarget !== null}
        title={confirmTarget?.userStatus === 'ACTIF' ? 'Suspendre ce compte ?' : 'Activer ce compte ?'}
        message={
          confirmTarget?.userStatus === 'ACTIF'
            ? `${fullName(confirmTarget)} ne pourra plus se connecter jusqu'à sa réactivation.`
            : `${confirmTarget ? fullName(confirmTarget) : ''} pourra à nouveau se connecter.`
        }
        confirmLabel={confirmTarget?.userStatus === 'ACTIF' ? 'Suspendre' : 'Activer'}
        danger={confirmTarget?.userStatus === 'ACTIF'}
        onConfirm={() => confirmTarget && toggleStatus(confirmTarget)}
        onCancel={() => setConfirmTarget(null)}
      />

      {/* ── Confirmation ── */}
      {toast && (
        <div className="fixed bottom-4 right-4 z-[60] flex items-center gap-2 rounded-xl bg-slate-900 px-4 py-3 text-[13px] font-medium text-white shadow-lg">
          <Icon name="check-circle" className="h-4 w-4 text-green-400" />
          {toast}
        </div>
      )}
    </div>
  );
}
