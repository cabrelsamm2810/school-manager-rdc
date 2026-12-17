/** Présentation partagée du module « Administrateurs » (statuts, dates). */

export const ADMIN_STATUS_BADGE: Record<string, { className: string; label: string }> = {
  ACTIF: { className: 'bg-green-100 text-green-700', label: 'Actif' },
  EN_ATTENTE: { className: 'bg-amber-100 text-amber-700', label: 'En attente' },
  SUSPENDU: { className: 'bg-red-100 text-red-700', label: 'Suspendu' },
};

export function formatDate(iso: string | null | undefined): string {
  if (!iso) return '—';
  return new Date(iso).toLocaleDateString('fr-FR', { day: '2-digit', month: 'short', year: 'numeric' });
}

export function formatDateTime(iso: string | null | undefined): string {
  if (!iso) return '—';
  return new Date(iso).toLocaleString('fr-FR', {
    day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit',
  });
}

export function fullName(person: { prenom: string; nom: string; postNom?: string }): string {
  return [person.prenom, person.nom, person.postNom].filter(Boolean).join(' ');
}
