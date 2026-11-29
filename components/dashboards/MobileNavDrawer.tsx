'use client';

import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { clsx } from 'clsx';
import type { NavGroup } from '@/lib/navigation';
import { ROLE_LABELS, hasAtLeastRole } from '@/lib/rbac';
import { Icon } from '@/components/ui/Icon';
import { Avatar } from '@/components/ui/Avatar';
import { SchoolChatMark } from '@/components/ui/SchoolChatMark';
import { useChatUnreadCount } from '@/lib/use-chat-unread';
import type { SessionUser } from '@/lib/use-session-user';

/**
 * Rôle minimal attendu par les API `/api/eleves` et `/api/enseignants`.
 * La recherche du menu ne propose donc que ce que le rôle peut déjà consulter.
 */
const SCHOOL_SEARCH_MIN_ROLE = 'DIRECTION_ECOLE';

/** Nombre de résultats affichés par catégorie dans le menu. */
const RESULTS_PER_CATEGORY = 4;

type EleveResult = {
  id: string;
  matricule: string;
  nom: string;
  prenom: string;
  classe: string;
  ecole?: { nom: string } | null;
};

type EnseignantResult = {
  id: string;
  nom: string;
  matricule: string;
  grade?: string;
  ecole?: string;
  specialite?: string;
};

/** Ignore la casse et les accents : « eleve » retrouve « Élèves ». */
function normalize(value: string) {
  return value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase();
}

/** Assemble les informations secondaires d'un résultat (« matricule · classe · école »). */
function details(parts: (string | undefined | null)[]) {
  return parts.filter((part) => !!part && part !== '').join(' · ');
}

/**
 * Menu latéral mobile (drawer sombre).
 *
 * Présentation uniquement : les groupes et les droits viennent toujours de
 * `visibleNavigationGroups`, et les liens pointent sur les routes existantes.
 * La recherche filtre le menu, puis interroge les modules Élèves et Enseignants
 * par leurs API existantes (mêmes contrôles de rôle que ces modules).
 */
export function MobileNavDrawer({
  open,
  groups,
  pathname,
  user,
  onClose,
  onLogout
}: {
  open: boolean;
  groups: NavGroup[];
  pathname: string;
  user: SessionUser | null;
  onClose: () => void;
  onLogout: () => void;
}) {
  const chatUnread = useChatUnreadCount();
  const [query, setQuery] = useState('');
  const [results, setResults] = useState<{ eleves: EleveResult[]; enseignants: EnseignantResult[] }>({
    eleves: [],
    enseignants: []
  });
  const [searching, setSearching] = useState(false);

  const trimmed = query.trim();
  const canSearchSchool = !!user && hasAtLeastRole(user.role, SCHOOL_SEARCH_MIN_ROLE);

  // Recherche remise à zéro à la fermeture : le menu se rouvre toujours complet
  useEffect(() => {
    if (!open) {
      setQuery('');
      setResults({ eleves: [], enseignants: [] });
      setSearching(false);
    }
  }, [open]);

  // Recherche des élèves et des enseignants (mêmes API et mêmes droits que les modules)
  useEffect(() => {
    if (!canSearchSchool || trimmed.length < 2) {
      setResults({ eleves: [], enseignants: [] });
      setSearching(false);
      return;
    }

    const controller = new AbortController();
    const timer = setTimeout(async () => {
      setSearching(true);
      try {
        const params = `search=${encodeURIComponent(trimmed)}`;
        const [elevesRes, enseignantsRes] = await Promise.all([
          fetch(`/api/eleves?${params}`, { signal: controller.signal }),
          fetch(`/api/enseignants?${params}`, { signal: controller.signal })
        ]);
        const elevesJson = elevesRes.ok ? await elevesRes.json() : null;
        const enseignantsJson = enseignantsRes.ok ? await enseignantsRes.json() : null;
        setResults({
          eleves: (elevesJson?.eleves ?? []).slice(0, RESULTS_PER_CATEGORY),
          enseignants: (enseignantsJson?.enseignants ?? []).slice(0, RESULTS_PER_CATEGORY)
        });
      } catch {
        // Requête annulée (frappe suivante) ou réseau indisponible : aucun résultat
      } finally {
        setSearching(false);
      }
    }, 300);

    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [trimmed, canSearchSchool]);

  const filteredGroups = useMemo(() => {
    const q = normalize(trimmed);
    if (!q) return groups;
    return groups
      .map((group) => ({ ...group, items: group.items.filter((item) => normalize(item.label).includes(q)) }))
      .filter((group) => group.items.length > 0);
  }, [groups, trimmed]);

  const resultCount = results.eleves.length + results.enseignants.length;

  return (
    <>
      {/* Fond assombri */}
      <div
        className={clsx(
          'fixed inset-0 z-40 bg-slate-950/60 transition-opacity duration-300 lg:hidden',
          open ? 'opacity-100' : 'pointer-events-none opacity-0'
        )}
        onClick={onClose}
        aria-hidden="true"
      />

      {/* Tiroir */}
      <aside
        className={clsx(
          'fixed left-0 top-0 z-50 flex h-full w-[85vw] max-w-[20rem] flex-col overflow-hidden bg-gradient-to-b from-[#14243f] via-sidebar to-[#0a1220] shadow-sidebar transition-transform duration-300 ease-out lg:hidden',
          open ? 'translate-x-0' : '-translate-x-full'
        )}
        aria-label="Navigation principale"
      >
        {/* Marque + fermeture */}
        <div className="flex shrink-0 items-center gap-2.5 border-b border-white/[0.06] px-4 py-3.5">
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-white p-1 shadow-sm shadow-black/30">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/logo.png" alt="School Manager RDC" className="h-full w-full object-contain" />
          </span>
          <div className="min-w-0 flex-1">
            <p className="truncate text-[14px] font-bold leading-tight tracking-tight text-white">
              School Manager
            </p>
            <p className="truncate text-[10px] font-medium uppercase leading-tight tracking-[0.14em] text-slate-500">
              RDC · Skybox Business
            </p>
          </div>
          <button
            onClick={onClose}
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg text-slate-400 transition hover:bg-white/10 hover:text-white"
            aria-label="Fermer le menu"
          >
            <Icon name="close" className="h-[18px] w-[18px]" />
          </button>
        </div>

        {/* Recherche : menu, élèves et enseignants */}
        <div className="shrink-0 px-3.5 pb-2.5">
          <div className="flex items-center gap-2 rounded-xl bg-white/5 px-3 py-2.5">
            <Icon name="search" className="h-4 w-4 shrink-0 text-slate-500" />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={canSearchSchool ? 'Rechercher élève, enseignant…' : 'Rechercher dans le menu'}
              aria-label={canSearchSchool ? 'Rechercher un élève, un enseignant ou un module' : 'Rechercher dans le menu'}
              className="min-w-0 flex-1 bg-transparent text-[13px] text-white outline-none placeholder:text-slate-500"
            />
            {query && (
              <button
                type="button"
                onClick={() => setQuery('')}
                className="shrink-0 text-slate-500 transition hover:text-white"
                aria-label="Effacer la recherche"
              >
                <Icon name="close" className="h-3.5 w-3.5" />
              </button>
            )}
          </div>
        </div>

        {/* Navigation */}
        <nav className="sidebar-scroll min-h-0 flex-1 overflow-y-auto px-3.5 pb-3" aria-label="Navigation principale">
          {/* Résultats : élèves */}
          {results.eleves.length > 0 && (
            <section className="mb-4">
              <h2 className="px-2.5 pb-1.5 text-[10px] font-semibold uppercase tracking-[0.14em] text-slate-500">
                Élèves
              </h2>
              <ul className="space-y-1">
                {results.eleves.map((eleve) => (
                  <li key={eleve.id}>
                    <Link
                      href={`/recherche-eleves?search=${encodeURIComponent(`${eleve.nom} ${eleve.prenom}`)}`}
                      onClick={onClose}
                      className="flex items-center gap-2.5 rounded-xl px-3 py-2 transition hover:bg-white/5"
                    >
                      <Icon name="users" className="h-[18px] w-[18px] shrink-0 text-[#7d8798]" />
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-[13px] font-medium text-white">
                          {eleve.nom} {eleve.prenom}
                        </span>
                        <span className="block truncate text-[11px] text-[#8b94a6]">
                          {details([eleve.matricule, eleve.classe, eleve.ecole?.nom])}
                        </span>
                      </span>
                    </Link>
                  </li>
                ))}
              </ul>
            </section>
          )}

          {/* Résultats : enseignants */}
          {results.enseignants.length > 0 && (
            <section className="mb-4">
              <h2 className="px-2.5 pb-1.5 text-[10px] font-semibold uppercase tracking-[0.14em] text-slate-500">
                Enseignants
              </h2>
              <ul className="space-y-1">
                {results.enseignants.map((enseignant) => (
                  <li key={enseignant.id}>
                    <Link
                      href="/enseignants"
                      onClick={onClose}
                      className="flex items-center gap-2.5 rounded-xl px-3 py-2 transition hover:bg-white/5"
                    >
                      <Icon name="teacher" className="h-[18px] w-[18px] shrink-0 text-[#7d8798]" />
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-[13px] font-medium text-white">{enseignant.nom}</span>
                        <span className="block truncate text-[11px] text-[#8b94a6]">
                          {details([enseignant.matricule, enseignant.grade, enseignant.ecole])}
                        </span>
                      </span>
                    </Link>
                  </li>
                ))}
              </ul>
            </section>
          )}

          {/* État de la recherche */}
          {canSearchSchool && trimmed.length >= 2 && searching && (
            <p className="px-2.5 pb-3 text-[12px] text-slate-500">Recherche…</p>
          )}
          {canSearchSchool && trimmed.length >= 2 && !searching && resultCount === 0 && (
            <p className="px-2.5 pb-3 text-[12px] text-slate-500">
              Aucun élève ni enseignant ne correspond à « {trimmed} ».
            </p>
          )}

          {/* Menu filtré */}
          {filteredGroups.map((group) => (
            <section key={group.title} className="mb-4 last:mb-0">
              <div className="flex items-center gap-2 px-2.5 pb-1.5">
                <h2 className="text-[10px] font-semibold uppercase tracking-[0.16em] text-slate-500">
                  {group.title}
                </h2>
                <span className="h-px flex-1 bg-gradient-to-r from-white/[0.08] to-transparent" aria-hidden="true" />
              </div>
              <ul className="space-y-0.5">
                {group.items.map((item) => {
                  const active = pathname === item.href || pathname.startsWith(`${item.href}/`);
                  return (
                    <li key={item.href}>
                      <Link
                        href={item.href}
                        onClick={onClose}
                        aria-current={active ? 'page' : undefined}
                        className={clsx(
                          'group relative flex items-center gap-2.5 rounded-xl px-2.5 py-2.5 text-[13px] font-medium transition-colors duration-150',
                          active
                            ? 'bg-gradient-to-r from-brand-600 to-brand-500 text-white shadow-lg shadow-brand-950/40 ring-1 ring-inset ring-white/10'
                            : 'text-slate-400 hover:bg-white/[0.06] hover:text-white'
                        )}
                      >
                        {active && (
                          <span
                            className="absolute left-0 top-1/2 h-5 w-[3px] -translate-y-1/2 rounded-r-full bg-white/70"
                            aria-hidden="true"
                          />
                        )}
                        {item.href === '/schoolchat' ? (
                          <SchoolChatMark className="h-[21px] w-[21px] rounded-[5px]" />
                        ) : (
                          <Icon
                            name={item.icon}
                            className={clsx(
                              'h-[18px] w-[18px] shrink-0 transition-colors duration-150',
                              active ? 'text-white' : 'text-slate-500 group-hover:text-slate-300'
                            )}
                          />
                        )}
                        <span className="min-w-0 truncate">{item.label}</span>
                        {item.href === '/schoolchat' && chatUnread > 0 && (
                          <span
                            className={clsx(
                              'ml-auto flex h-[18px] min-w-[18px] items-center justify-center rounded-full px-1 text-[10px] font-bold leading-none',
                              active ? 'bg-white text-brand-700' : 'bg-blue-500 text-white'
                            )}
                          >
                            {chatUnread > 99 ? '99+' : chatUnread}
                          </span>
                        )}
                      </Link>
                    </li>
                  );
                })}
              </ul>
            </section>
          ))}

          {filteredGroups.length === 0 && resultCount === 0 && (
            <p className="px-2.5 py-8 text-center text-[13px] text-slate-500">Aucun élément ne correspond.</p>
          )}
        </nav>

        {/* Profil + déconnexion */}
        {user && (
          <div className="shrink-0 border-t border-white/[0.06] p-3">
            <div className="flex items-center gap-1.5 rounded-2xl bg-white/[0.04] p-2 ring-1 ring-inset ring-white/[0.06]">
              <Link
                href="/profile"
                onClick={onClose}
                className="flex min-w-0 flex-1 items-center gap-2.5 rounded-xl px-1 py-1 transition hover:bg-white/[0.04]"
              >
                <Avatar
                  photoUrl={user.profilePhotoUrl}
                  prenom={user.prenom}
                  nom={user.nom}
                  size="sm"
                  className="ring-2 ring-white/10"
                />
                <div className="min-w-0">
                  <p className="truncate text-[12.5px] font-semibold leading-tight text-white">
                    {user.prenom} {user.nom}
                  </p>
                  <p className="mt-0.5 truncate text-[10px] leading-tight text-slate-400">
                    {ROLE_LABELS[user.role] ?? user.role}
                  </p>
                </div>
              </Link>
              <button
                onClick={onLogout}
                className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-slate-400 transition hover:bg-red-500/10 hover:text-red-400"
                aria-label="Déconnexion"
                title="Déconnexion"
              >
                <Icon name="logout" className="h-4 w-4" />
              </button>
            </div>
          </div>
        )}
      </aside>
    </>
  );
}
