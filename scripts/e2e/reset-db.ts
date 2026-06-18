import { execFileSync } from "node:child_process";

const databaseUrl = process.env.DATABASE_URL ?? process.env.DATABASE_URL_UNPOOLED;

function assertE2eDatabase() {
  if (!databaseUrl) {
    throw new Error("DATABASE_URL or DATABASE_URL_UNPOOLED must be set for E2E DB setup.");
  }

  const allowed = /(?:e2e|test)/i.test(databaseUrl);
  const override = process.env.E2E_ALLOW_NON_TEST_DATABASE === "true";
  if (!allowed && !override) {
    throw new Error(
      [
        "Refusing to reset a database whose URL does not contain 'e2e' or 'test'.",
        "Use a dedicated E2E database, or set E2E_ALLOW_NON_TEST_DATABASE=true intentionally.",
      ].join(" "),
    );
  }
}

function run(command: string, args: string[]) {
  execFileSync(command, args, {
    stdio: "inherit",
    env: process.env,
  });
}

assertE2eDatabase();
run("npx", ["prisma", "migrate", "deploy"]);
run("npx", ["prisma", "db", "seed"]);
