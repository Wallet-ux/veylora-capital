// Read only the local example product definitions and simulated NAV series.
import { writeFile } from "node:fs/promises";
import { embedded } from "../lib/database";
import { plans, valuations } from "../lib/catalog";
async function snapshot() {
  const db = await embedded();
  try {
    const products = await plans(db.q);
    const values: Record<string, number[]> = {};
    let ending = "";
    for (const product of products) {
      const series = await valuations(db.q, product.id);
      values[product.id] = series.map(([, v]) => v);
      ending = series.at(-1)![0];
    }
    await writeFile(
      "lib/illustrations.json",
      JSON.stringify({ products, ending, values }) + "\n",
    );
  } finally {
    await db.p.close();
  }
}
snapshot().catch(() => {
  console.error("Could not prepare illustrative catalog.");
  process.exitCode = 1;
});
