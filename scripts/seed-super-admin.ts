/**
 * Crée (ou remet à jour) le compte SUPER_ADMIN d'amorçage, directement dans la
 * base pointée par DATABASE_URL. Sert à préparer une base neuve (Supabase de
 * production) où aucun super administrateur n'existe encore.
 *
 * À exécuter avec :
 *   SUPER_ADMIN_EMAIL=... SUPER_ADMIN_PASSWORD=... npx tsx scripts/seed-super-admin.ts
 * (ou `npm run seed:super-admin`).
 *
 * Le compte est créé actif, sans passer par la validation email.
 */
import { PrismaClient, Role } from '@prisma/client';
import bcrypt from 'bcryptjs';

const prisma = new PrismaClient();

async function main() {
  const email = process.env.SUPER_ADMIN_EMAIL?.trim().toLowerCase();
  const password = process.env.SUPER_ADMIN_PASSWORD;
  if (!email || !password) {
    throw new Error('SUPER_ADMIN_EMAIL et SUPER_ADMIN_PASSWORD sont requis.');
  }
  if (password.length < 8) {
    throw new Error('SUPER_ADMIN_PASSWORD doit contenir au moins 8 caractères.');
  }

  const nom = process.env.SUPER_ADMIN_NOM?.trim() || 'Samm';
  const prenom = process.env.SUPER_ADMIN_PRENOM?.trim() || 'Cabrel';
  const postNom = process.env.SUPER_ADMIN_POSTNOM?.trim() || '';
  const passwordHash = await bcrypt.hash(password, 10);

  const user = await prisma.user.upsert({
    where: { email },
    update: {
      passwordHash,
      role: Role.SUPER_ADMIN,
      isActive: true,
      userStatus: 'ACTIF',
      validationCode: null,
      nom,
      prenom,
      postNom,
    },
    create: {
      email,
      passwordHash,
      role: Role.SUPER_ADMIN,
      isActive: true,
      userStatus: 'ACTIF',
      nom,
      prenom,
      postNom,
    },
  });

  console.log(`Compte SUPER_ADMIN prêt : ${user.email} (${user.prenom} ${user.nom}).`);
}

main()
  .catch((error) => {
    console.error(error instanceof Error ? error.message : error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
