import { NextRequest, NextResponse } from 'next/server';
import { adminGmailCheckSchema } from '@/lib/admin-registration';
import { loadAdminAuthorization } from '@/lib/admin-signup';

export const runtime = 'nodejs';

/**
 * POST /api/auth/admin-registration/check
 *
 * « Vérifier mon adresse Gmail » : contrôle serveur de l'allowlist du Super
 * Administrateur avant d'afficher le formulaire de création de compte.
 * Toutes les décisions sont prises ici ; le navigateur ne reçoit que les
 * informations nécessaires au formulaire.
 */
export async function POST(request: NextRequest) {
  const parsed = adminGmailCheckSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "L'adresse Gmail est invalide." },
      { status: 400 },
    );
  }

  const { record, verdict } = await loadAdminAuthorization(parsed.data.email);
  if (!verdict.ok || !record) {
    return NextResponse.json(
      { error: verdict.ok ? undefined : verdict.error, reason: verdict.ok ? undefined : verdict.reason },
      { status: verdict.ok ? 403 : verdict.status },
    );
  }

  return NextResponse.json({
    ok: true,
    authorization: {
      email: record.email,
      nom: record.nom,
      postNom: record.postNom,
      prenom: record.prenom,
      role: record.role,
      fonction: record.fonction,
      permissions: record.permissions,
      statutPrevu: record.statutPrevu,
      expiresAt: record.expiresAt,
    },
  });
}
