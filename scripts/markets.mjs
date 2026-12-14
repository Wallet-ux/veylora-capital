import { writeFile, mkdir } from "node:fs/promises";
import { history, fx } from "../lib/history.mjs";
await mkdir(".sandbox", { recursive: true });
for (const key of [
  "SP500",
  "NASDAQ100",
  "DJIA",
  "DGS10",
  "XAU",
  "XAG",
  "EUR",
  "GBP",
  "IRLTLT01DEM156N",
]) {
  try {
    const values = await history(key);
    console.log(key, values.length, values.at(-1));
    await writeFile(".sandbox/" + key + ".json", JSON.stringify(values));
  } catch {
    console.log(key, "unavailable");
  }
}
console.log(await fx());
