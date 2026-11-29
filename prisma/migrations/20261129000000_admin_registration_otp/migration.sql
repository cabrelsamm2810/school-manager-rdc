-- Autorisation Gmail : fonction, permissions, expiration, consommation et état OTP.
-- Le statut SUSPENDU bloque une inscription sans consommer l'autorisation.

ALTER TYPE "AdminAuthorizationStatus" ADD VALUE IF NOT EXISTS 'SUSPENDU';

ALTER TABLE "admin_pre_registrations"
  ADD COLUMN "fonction" TEXT NOT NULL DEFAULT '',
  ADD COLUMN "permissions" TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[],
  ADD COLUMN "expiresAt" TIMESTAMP(3),
  ADD COLUMN "usedAt" TIMESTAMP(3),
  ADD COLUMN "otpState" TEXT,
  ADD COLUMN "otpIssuedAt" TIMESTAMP(3);
