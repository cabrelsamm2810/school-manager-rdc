'use client';

import { AppShell } from '@/components/AppShell';
import { AdministrateurManagement } from '@/components/admin/AdministrateurManagement';

/**
 * Module « Administrateurs » — Super Administrateur uniquement.
 * Accès contrôlé par `middleware.ts` (`/admin/administrateurs` → SUPER_ADMIN)
 * et par chaque route `/api/admin/administrateurs/*`.
 */
export default function AdminAdministrateursPage() {
  return (
    <AppShell>
      <div className="px-3 py-4 sm:px-4 md:px-6 md:py-5">
        <div className="mx-auto max-w-6xl">
          <AdministrateurManagement />
        </div>
      </div>
    </AppShell>
  );
}
