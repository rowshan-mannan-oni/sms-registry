import "dotenv/config";
import { defineConfig } from "prisma/config";

// Prisma 7 reads the database URL from here (not from schema.prisma).
// process.env (not Prisma's env() helper) so `npm install` → `prisma generate`
// still works before .env exists; migrate commands report a missing URL clearly.
export default defineConfig({
  schema: "prisma/schema.prisma",
  migrations: {
    path: "prisma/migrations",
    seed: "tsx prisma/seed.ts",
  },
  datasource: {
    url: process.env.DATABASE_URL,
  },
});
