import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { randomUUID } from "node:crypto";
import { readFileSync } from "node:fs";

const db = "hirono_test_" + randomUUID().replaceAll("-", "");
const docker = (...args) =>
  execFileSync("docker", ["exec", "supabase_db_hirono", ...args], {
    encoding: "utf8",
  });
const sql = (statement) =>
  docker(
    "psql",
    "-U",
    "postgres",
    "-d",
    db,
    "-At",
    "-v",
    "ON_ERROR_STOP=1",
    "-c",
    statement,
  ).trim();
const migrate = (name) =>
  sql(
    readFileSync(
      new URL("../supabase/migrations/" + name + ".sql", import.meta.url),
      "utf8",
    ),
  );
docker("createdb", "-U", "postgres", "-T", "template0", db);
try {
  sql(
    "create schema extensions; create extension pgcrypto with schema extensions",
  );
  migrate("20261004000000_create_collection_items");
  sql("insert into public.collection_items(item_id) values ('legacy-figure')");
  migrate("20261012000000_scope_collections_by_account");
  migrate("20261012010000_create_accounts");
  assert.equal(
    sql(
      "select username || '/' || item_id from public.accounts join public.collection_items on username = account_username",
    ),
    "min/legacy-figure",
  );
  console.log("Populated legacy database upgraded successfully.");
} finally {
  docker("dropdb", "-U", "postgres", db);
}
