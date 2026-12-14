import { execFileSync, spawnSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { join } from "node:path";
const dir = "node_modules/secretlint";
const bin = JSON.parse(readFileSync(join(dir, "package.json"), "utf8")).bin;
const path = join(dir, typeof bin === "string" ? bin : bin.secretlint);
const names = execFileSync(
  "git",
  ["diff", "--cached", "--name-only", "--diff-filter=ACMR", "-z"],
  { encoding: "utf8" },
)
  .split("\0")
  .filter(Boolean);
for (const name of names) {
  if (/(^|\/)\.env(?!\.example$)|\.(key|p12|pem|dump|backup)$/.test(name))
    throw Error("Refusing sensitive path");
  const input = execFileSync("git", ["show", ":" + name], {
    maxBuffer: 5000000,
  });
  if (/\.(png|webp)$/.test(name)) continue;
  const r = spawnSync(
    process.execPath,
    [path, "--stdinFileName", name],
    { input, stdio: ["pipe", "inherit", "inherit"] },
  );
  if (r.status !== 0) throw Error("Staged secret check failed");
}
