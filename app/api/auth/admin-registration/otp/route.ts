import { NextRequest, NextResponse } from 'next/server';
import prisma from '@/lib/prisma';
import { sendAdminOtpCode } from '@/lib/mail';
import {
  createVerification,
  readVerification,
  refreshVerificationWindows,
  reserveVerificationSend,
  MAX_SENDS_PER_HOUR,
  retrySeconds,
} from '@/lib/email-verification';
import { adminGmailCheckSchema } from '@/lib/admin-registration';
import { loadAdminAuthorization } from '@/lib/admin-signup';

export const runtime = 'nodejs';
export const maxDuration = 60;

/**
 * POST /api/auth/admin-registration/otp
 *
 * Envoie (ou renvoie) le code OTP à l'adresse Gmail préenregistrée.
 * Aucun lien d'invitation : ce code est le seul email automatique du parcours.
 * Le code en attente est réutilisé tant qu'il n'a pas expiré.
 */
export async function POST(request: NextRequest) {
  const parsed = adminGmailCheckSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "L'adresse Gmail est invalide." },
      { status: 400 },
    );
  }

  const { record, verdict, normalizedEmail } = await loadAdminAuthorization(parsed.data.email);
  if (!verdict.ok || !record) {
    return NextResponse.json(
      { error: verdict.ok ? undefined : verdict.error, reason: verdict.ok ? undefined : verdict.reason },
      { status: verdict.ok ? 403 : verdict.status },
    );
  }

  const now = Date.now();
  let state = record.otpState
    ? readVerification(record.otpState, record.otpIssuedAt ?? record.createdAt)
    : null;
  if (!state || state.expiresAt <= now) state = createVerification(now);
  state = refreshVerificationWindows(state, now);

  if (state.sends >= MAX_SENDS_PER_HOUR) {
    return NextResponse.json(
      { error: 'Trop de demandes de code. Réessayez dans une heure.' },
      { status: 429 },
    );
  }
  if (state.resendAfter > now) {
    const wait = retrySeconds(state.resendAfter, now);
    return NextResponse.json(
      { error: `Patientez ${wait} seconde(s) avant de demander un nouveau code.`, retryAfter: wait },
      { status: 429, headers: { 'Retry-After': String(wait) } },
    );
  }

  state = reserveVerificationSend(state, now);

  await prisma.adminPreRegistration.update({
    where: { id: record.id },
    data: { otpState: JSON.stringify(state), otpIssuedAt: new Date(now) },
  });

  try {
    await sendAdminOtpCode(normalizedEmail, state.code, record.prenom);
  } catch {
    return NextResponse.json(
      { error: "Le code de vérification n'a pas pu être envoyé. Réessayez dans un instant." },
      { status: 502 },
    );
  }

  return NextResponse.json({ ok: true, sent: true, expiresInMinutes: 15 });
}
