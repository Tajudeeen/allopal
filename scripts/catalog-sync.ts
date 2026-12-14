import { readFileSync } from "node:fs";
import { PrismaClient } from "@prisma/client";
import { syncCatalog } from "../lib/db/catalog";

async function main() {
  const path = process.argv[2];
  if (!path) throw new Error("Usage: npm run catalog:sync -- path/to/offers.json");
  const db = new PrismaClient();
  try {
    const input: unknown = JSON.parse(readFileSync(path, "utf8"));
    const { ids, retired } = await syncCatalog(db, input);
    console.log(`${ids.length} imported offers active, ${retired} retired.`);
  } finally {
    await db.$disconnect();
  }
}
main().catch(error => {
  console.error(error.message);
  process.exitCode = 1;
});
