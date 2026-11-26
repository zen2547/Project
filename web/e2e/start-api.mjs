// Starts the ReelRate API for the Playwright run, on its own database and port:
//   1. derive imdb_web_test from TEST_DATABASE_URL in the repo's .env (never the dev DB)
//   2. build the API, `prisma migrate deploy` (adds pending migrations, deletes nothing), then the
//      project's seed, which replaces the catalogue in that test DB (like the API e2e suite does)
//   3. run the built API on PORT 3100 until Playwright stops it
// Kept apart from imdb_test, which the API's own e2e suite truncates.
import { execSync, spawn } from "node:child_process";
import { readFileSync } from "node:fs";
import path from "node:path";

const root = path.resolve(import.meta.dirname, "..", "..");
const env = Object.fromEntries(
  readFileSync(path.join(root, ".env"), "utf8")
    .split(/\r?\n/)
    .filter((line) => /^[A-Z_]+=/.test(line))
    .map((line) => {
      const i = line.indexOf("=");
      return [line.slice(0, i), line.slice(i + 1).replace(/^"(.*)"$/, "$1")];
    }),
);

if (!env.TEST_DATABASE_URL) throw new Error("TEST_DATABASE_URL is missing from .env (see .env.example).");
const url = new URL(env.TEST_DATABASE_URL);
url.pathname = "/imdb_web_test";
const databaseUrl = url.toString();
if (url.pathname !== "/imdb_web_test") throw new Error("Refusing to seed any database other than imdb_web_test.");

const childEnv = { ...process.env, ...env, DATABASE_URL: databaseUrl, PORT: process.env.E2E_API_PORT ?? "3100" };
const run = (cmd) => execSync(cmd, { cwd: root, env: childEnv, stdio: "inherit" });

run("pnpm exec nest build");
run("pnpm exec prisma migrate deploy");
run("pnpm exec prisma db seed");

const api = spawn(process.execPath, ["dist/main.js"], { cwd: root, env: childEnv, stdio: "inherit" });
const stop = () => api.kill();
process.on("SIGINT", stop);
process.on("SIGTERM", stop);
api.on("exit", (code) => process.exit(code ?? 0));
