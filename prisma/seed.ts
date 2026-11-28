// Entry point for `pnpm prisma db seed` (wired in prisma.config.ts).
// Admin → catalogue (12 Movies) → 3 Members with 20 Reviews.
// `pnpm seed:admin` (--admin-only) creates or updates the Admin and nothing else: for a real
// deployment, where the catalogue comes from `pnpm import:tmdb` and nobody wants demo Members.
// ⚠️ Re-running REPLACES the catalogue (Movies, People, Genres…) in the
// database DATABASE_URL points at, and with it every Review, Watchlist and
// Watched entry. User accounts are kept.
import 'dotenv/config';
import { PrismaPg } from '@prisma/adapter-pg';
import { PrismaClient } from '../src/prisma/generated/prisma/client.js';
import { adminEnvSchema, seedAdmin } from './seed/admin.js';
import { seedCatalogue } from './seed/catalogue.js';
import { seedMembersAndReviews } from './seed/reviews.js';

async function main() {
  const databaseUrl = process.env['DATABASE_URL'];
  if (!databaseUrl) throw new Error('DATABASE_URL is not set');

  // Fail fast with a readable message if ADMIN_* is missing or invalid.
  const adminEnv = adminEnvSchema.parse(process.env);

  const prisma = new PrismaClient({
    adapter: new PrismaPg({ connectionString: databaseUrl }),
  });
  try {
    const admin = await seedAdmin(prisma, adminEnv);
    console.log(`✔ Admin ready: ${admin.email} (id ${admin.id})`);
    if (process.argv.includes('--admin-only')) return;

    const catalogue = await seedCatalogue(prisma);
    console.log(
      `✔ Catalogue replaced: ${catalogue.movies} Movies, ${catalogue.people} People`,
    );

    const reviews = await seedMembersAndReviews(prisma);
    console.log(
      `✔ ${reviews.members} Members with ${reviews.reviews} Reviews (password in prisma/seed-data/reviews.ts)`,
    );
  } finally {
    await prisma.$disconnect();
  }
}

main().catch((error: unknown) => {
  console.error(error);
  process.exitCode = 1;
});
