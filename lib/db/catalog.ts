import { createHash } from "node:crypto";
import type { PrismaClient } from "@prisma/client";
import { z } from "zod/v3";

const label = z.string().trim().min(1).max(80).regex(/^[^\x00-\x1f\x7f]+$/);
const feed = z.array(z.object({
  sku: z.string().regex(/^[a-zA-Z0-9_-]{1,48}$/),
  name: label,
  merchant: label,
  category: label,
  priceCents: z.number().int().positive().max(100_000_000),
}).strict()).min(1).max(100);

// Only operator-managed offers are replaced. Keep historical prices and receipts intact.
export async function syncCatalog(db: PrismaClient, input: unknown) {
  const offers = feed.parse(input);
  if (new Set(offers.map(o => o.sku)).size !== offers.length) {
    throw new Error("Each offer needs a unique SKU.");
  }
  return db.$transaction(async tx => {
    const ids: string[] = [];
    for (const offer of offers) {
      const version = createHash("sha256").update(JSON.stringify(offer)).digest("hex");
      const productId = "product-" + version;
      const id = "offer-" + version;
      const { name, merchant, category, priceCents: price } = offer;
      await tx.product.upsert({
        where: { id: productId }, update: {},
        create: { id: productId, name, merchant, category, price },
      });
      await tx.cart.upsert({
        where: { id }, update: { active: true },
        create: {
          id, merchant, totalAmount: price,
          items: { create: { productId, price, quantity: 1 } },
        },
      });
      ids.push(id);
    }
    const retired = await tx.cart.updateMany({
      where: { active: true, id: { startsWith: "offer-", notIn: ids } },
      data: { active: false },
    });
    return { ids, retired: retired.count };
  }, { timeout: 30000 });
}
