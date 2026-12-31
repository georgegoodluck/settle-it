import { connect } from "../src/db/client";
import { runMigrations } from "../src/db/migrate";

export const TEST_URL =
  process.env.TEST_DATABASE_URL ?? "postgres://postgres:postgres@localhost:5432/settle_test";

export default async function setup() {
  const { pool } = connect(TEST_URL, 1);
  await pool.query(
    "drop schema if exists drizzle cascade; drop schema public cascade; create schema public",
  );
  await pool.end();
  await runMigrations(TEST_URL);
}
