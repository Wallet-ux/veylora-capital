// Run on a dedicated backup worker. PGSERVICE points to a restricted TLS-only profile.
import { spawn } from "node:child_process";
import { createWriteStream } from "node:fs";
import { join } from "node:path";
import { pipeline } from "node:stream/promises";
import { once } from "node:events";
const { PGSERVICE, BACKUP_DIR, BACKUP_RECIPIENT } = process.env;
if (
  !["veylora-staging", "veylora-production"].includes(PGSERVICE) ||
  !BACKUP_DIR ||
  !/^age1[a-z0-9]{58}$/.test(BACKUP_RECIPIENT || "")
)
  throw Error("Dedicated database profile and backup recipient required");
const dump = spawn(
  "pg_dump",
  ["--format=custom", "--no-owner", "--no-password"],
  { stdio: ["ignore", "pipe", "inherit"] },
);
const encrypt = spawn("age", ["-r", BACKUP_RECIPIENT], {
  stdio: ["pipe", "pipe", "inherit"],
});
const path = join(BACKUP_DIR, PGSERVICE + "-" + Date.now() + ".dump.age");
const [d, e] = await Promise.all([
  once(dump, "close"),
  once(encrypt, "close"),
  pipeline(dump.stdout, encrypt.stdin),
  pipeline(
    encrypt.stdout,
    createWriteStream(path, { flags: "wx", mode: 0o600 }),
  ),
]);
if (d[0] !== 0 || e[0] !== 0)
  throw Error("Do not retain failed backup as a recovery point");
console.log("Encrypted dump completed. Verify restore separately.");
