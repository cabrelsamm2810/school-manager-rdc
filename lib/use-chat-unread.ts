'use client';

import { useEffect, useState } from 'react';
import { usePathname } from 'next/navigation';

/**
 * Compteur partagé des messages non lus (badge SchoolChat).
 *
 * Un seul appel réseau pour toutes les barres de navigation : l'état vit au
 * niveau du module et chaque composant s'y abonne. Rafraîchissement à chaque
 * changement de page, au retour sur l'application et toutes les 60 s.
 */
let unread = 0;
let lastFetch = 0;
let timer: ReturnType<typeof setInterval> | null = null;
const listeners = new Set<(value: number) => void>();

function publish(value: number) {
  unread = value;
  listeners.forEach((listener) => listener(value));
}

async function refresh() {
  lastFetch = Date.now();
  try {
    const res = await fetch('/api/chat/unread');
    if (!res.ok) return;
    const data = await res.json();
    if (typeof data.count === 'number' && data.count !== unread) publish(data.count);
  } catch {
    // silencieux : un compteur indisponible ne doit pas gêner la navigation
  }
}

function refreshIfStale() {
  if (Date.now() - lastFetch > 1000) refresh();
}

function onVisibilityChange() {
  if (document.visibilityState === 'visible') refresh();
}

function start() {
  if (timer) return;
  refresh();
  timer = setInterval(refresh, 60_000);
  document.addEventListener('visibilitychange', onVisibilityChange);
}

/** Arrête le polling dès que plus aucun composant n'écoute le compteur. */
function stop() {
  if (timer) {
    clearInterval(timer);
    timer = null;
  }
  document.removeEventListener('visibilitychange', onVisibilityChange);
}

/** Nombre total de messages non lus de l'utilisateur connecté. */
export function useChatUnreadCount(): number {
  const pathname = usePathname();
  const [value, setValue] = useState(unread);

  useEffect(() => {
    listeners.add(setValue);
    setValue(unread);
    start();
    return () => {
      listeners.delete(setValue);
      if (listeners.size === 0) stop();
    };
  }, []);

  // Après lecture des messages (retour depuis /schoolchat), le compteur se met à jour
  useEffect(() => {
    refreshIfStale();
  }, [pathname]);

  return value;
}
