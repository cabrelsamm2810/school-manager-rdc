'use client';

import { useEffect, useState, useCallback } from 'react';
import { clsx } from 'clsx';
import { AppShell } from '@/components/AppShell';
import { Icon } from '@/components/ui/Icon';

type Notification = {
  id: string;
  titre: string;
  message: string;
  type: string;
  lu: boolean;
  createdAt: string;
};

const TYPE_ICONS: Record<string, string> = {
  'Inscription': 'user',
  'Visite': 'visit',
  'Évaluation': 'chart',
  'Dossier': 'folder',
  'Personnel': 'shield',
  'École': 'school',
};

function getTypeIcon(type: string) {
  return TYPE_ICONS[type] ?? 'bell';
}

function formatRelativeDate(dateStr: string): string {
  const date = new Date(dateStr);
  const now = new Date();
  const diff = Math.floor((now.getTime() - date.getTime()) / 1000);
  if (diff < 60) return 'À l\'instant';
  if (diff < 3600) return `Il y a ${Math.floor(diff / 60)} min`;
  if (diff < 86400) return `Il y a ${Math.floor(diff / 3600)} h`;
  if (diff < 604800) return `Il y a ${Math.floor(diff / 86400)} j`;
  return date.toLocaleDateString('fr-FR', { day: 'numeric', month: 'short', year: 'numeric' });
}

function formatFullDate(dateStr: string): string {
  return new Date(dateStr).toLocaleString('fr-FR', {
    day: 'numeric', month: 'short', year: 'numeric',
    hour: '2-digit', minute: '2-digit',
  });
}

function NotificationSkeleton() {
  return (
    <div className="divide-y divide-slate-100">
      {[...Array(4)].map((_, i) => (
        <div key={i} className="flex items-start gap-3 px-4 py-3.5">
          <div className="h-9 w-9 shrink-0 animate-pulse rounded-full bg-slate-100" />
          <div className="flex-1 space-y-2">
            <div className="h-3.5 w-2/5 animate-pulse rounded bg-slate-100" />
            <div className="h-3 w-3/5 animate-pulse rounded bg-slate-50" />
          </div>
        </div>
      ))}
    </div>
  );
}

export default function NotificationsPage() {
  const [notifications, setNotifications] = useState<Notification[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);
  const [markingAll, setMarkingAll] = useState(false);
  const [processingId, setProcessingId] = useState<string | null>(null);

  const fetchNotifications = useCallback(async () => {
    setLoading(true);
    setError(false);
    try {
      const res = await fetch('/api/notifications');
      if (!res.ok) throw new Error();
      const data = await res.json();
      setNotifications(data.notifications ?? []);
    } catch {
      setError(true);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchNotifications();
  }, [fetchNotifications]);

  const unreadCount = notifications.filter((n) => !n.lu).length;

  async function handleMarkAsRead(id: string) {
    const notif = notifications.find((n) => n.id === id);
    if (!notif || notif.lu) return;
    setProcessingId(id);
    // Optimistic update
    setNotifications((prev) => prev.map((n) => (n.id === id ? { ...n, lu: true } : n)));
    try {
      await fetch(`/api/notifications/${id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ titre: notif.titre, message: notif.message, type: notif.type, lu: true }),
      });
    } catch {
      // Revert on failure
      setNotifications((prev) => prev.map((n) => (n.id === id ? { ...n, lu: false } : n)));
    } finally {
      setProcessingId(null);
    }
  }

  async function handleMarkAllRead() {
    const unread = notifications.filter((n) => !n.lu);
    if (unread.length === 0) return;
    setMarkingAll(true);
    // Optimistic update
    setNotifications((prev) => prev.map((n) => ({ ...n, lu: true })));
    try {
      await Promise.all(
        unread.map((n) =>
          fetch(`/api/notifications/${n.id}`, {
            method: 'PUT',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ titre: n.titre, message: n.message, type: n.type, lu: true }),
          })
        )
      );
    } catch {
      // Revert
      fetchNotifications();
    } finally {
      setMarkingAll(false);
    }
  }

  async function handleDelete(id: string) {
    setProcessingId(id);
    try {
      const res = await fetch(`/api/notifications/${id}`, { method: 'DELETE' });
      if (res.ok) {
        setNotifications((prev) => prev.filter((n) => n.id !== id));
      }
    } catch {
      // ignore
    } finally {
      setProcessingId(null);
    }
  }

  return (
    <AppShell>
      <div className="p-4 md:p-6">
        <div className="mx-auto max-w-3xl">
          {/* ── En-tête ── */}
          <header className="mb-4 flex items-end justify-between gap-3">
            <div className="min-w-0">
              <h1 className="text-xl font-semibold tracking-tight text-slate-900">Notifications</h1>
              <p className="mt-1 text-[13px] text-slate-500">
                {unreadCount > 0
                  ? `${unreadCount} notification${unreadCount > 1 ? 's non lues' : ' non lue'}`
                  : 'Toutes vos notifications sont lues'}
              </p>
            </div>
            {unreadCount > 0 && !loading && !error && (
              <button
                type="button"
                onClick={handleMarkAllRead}
                disabled={markingAll}
                className="flex shrink-0 items-center gap-1.5 pb-0.5 text-[13px] font-medium text-blue-600 transition hover:text-blue-700 hover:underline disabled:opacity-50"
              >
                {markingAll && <span className="btn-spinner h-3.5 w-3.5" />}
                Tout marquer comme lu
              </button>
            )}
          </header>

          {/* ── Contenu ── */}
          {loading ? (
            <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white">
              <NotificationSkeleton />
            </div>
          ) : error ? (
            <div className="rounded-2xl border border-slate-200 bg-white px-6 py-12 text-center">
              <Icon name="bell" className="mx-auto h-7 w-7 text-slate-300" />
              <p className="mt-3 text-sm font-medium text-slate-700">Impossible de charger les notifications.</p>
              <button
                type="button"
                onClick={fetchNotifications}
                className="mt-4 rounded-lg border border-slate-200 px-3.5 py-1.5 text-[13px] font-medium text-slate-700 transition hover:bg-slate-50"
              >
                Réessayer
              </button>
            </div>
          ) : notifications.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-slate-200 bg-white px-6 py-14 text-center">
              <Icon name="bell" className="mx-auto h-7 w-7 text-slate-300" />
              <p className="mt-3 text-sm font-medium text-slate-700">Aucune notification</p>
              <p className="mt-1 text-[13px] text-slate-400">Vous serez notifié des nouveautés ici.</p>
            </div>
          ) : (
            <div className="divide-y divide-slate-100 overflow-hidden rounded-2xl border border-slate-200 bg-white">
              {notifications.map((notif) => (
                <div
                  key={notif.id}
                  className={clsx(
                    'flex items-start gap-3 px-4 py-3.5 transition-colors',
                    notif.lu ? 'bg-white hover:bg-slate-50/70' : 'bg-blue-50/30 hover:bg-blue-50/60'
                  )}
                >
                  <span
                    className={clsx(
                      'mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-full',
                      notif.lu ? 'bg-slate-100 text-slate-500' : 'bg-blue-50 text-blue-600'
                    )}
                  >
                    <Icon name={getTypeIcon(notif.type)} className="h-[18px] w-[18px]" />
                  </span>

                  <div className="min-w-0 flex-1">
                    <div className="flex items-baseline gap-2">
                      {!notif.lu && <span className="h-1.5 w-1.5 shrink-0 self-center rounded-full bg-blue-500" />}
                      <p
                        className={clsx(
                          'min-w-0 flex-1 truncate text-[14px] leading-tight',
                          notif.lu ? 'font-medium text-slate-700' : 'font-semibold text-slate-900'
                        )}
                      >
                        {notif.titre}
                      </p>
                      <span
                        className="shrink-0 text-[11px] tabular-nums text-slate-400"
                        title={formatFullDate(notif.createdAt)}
                      >
                        {formatRelativeDate(notif.createdAt)}
                      </span>
                    </div>
                    {notif.message && (
                      <p className="mt-1 line-clamp-2 text-[13px] leading-snug text-slate-500">{notif.message}</p>
                    )}
                  </div>

                  <div className="flex shrink-0 items-center gap-0.5">
                    {!notif.lu && (
                      <button
                        type="button"
                        onClick={() => handleMarkAsRead(notif.id)}
                        disabled={processingId === notif.id}
                        className="flex h-8 w-8 items-center justify-center rounded-full text-slate-400 transition hover:bg-slate-100 hover:text-blue-600 disabled:opacity-50"
                        aria-label="Marquer comme lu"
                        title="Marquer comme lu"
                      >
                        {processingId === notif.id ? (
                          <span className="btn-spinner h-3.5 w-3.5" />
                        ) : (
                          <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.8}>
                            <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
                          </svg>
                        )}
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => handleDelete(notif.id)}
                      disabled={processingId === notif.id}
                      className="flex h-8 w-8 items-center justify-center rounded-full text-slate-300 transition hover:bg-slate-100 hover:text-slate-500 disabled:opacity-50"
                      aria-label="Supprimer"
                      title="Supprimer"
                    >
                      <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.8}>
                        <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
                      </svg>
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </AppShell>
  );
}
