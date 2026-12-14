import { writeFile } from "node:fs/promises";
import { eurHistory } from "../lib/history.mjs";
const rows = await eurHistory("2021-01-01");
if (rows.length < 100) throw Error("Incomplete reference rates");
await writeFile("lib/ecb.json", JSON.stringify(rows) + "\n");
console.log("ECB via Frankfurter", rows.length, rows[0][0], rows.at(-1)[0]);
