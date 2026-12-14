import { beforeAll, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";
import { syncCatalog } from "@/lib/db/catalog";
import { prisma } from "@/lib/db/prisma";
import { seed } from "@/prisma/seed";
import { POST } from "@/app/api/agent/act/route";
import { beginPayment } from "@/lib/payments/lifecycle";
import { payPalClient } from "@/lib/paypal/client";

const offer = { sku: "math", name: "Geometry Kit", merchant: "Campus Books", category: "School Supplies", priceCents: 1495 };
const task = "find the cheapest black pen pack under $5";
async function request(body: object) {
  return POST(new NextRequest("http://localhost:3000/api/agent/act", {
    method: "POST", body: JSON.stringify(body),
  }));
}

describe("Offer comparison and catalog updates", () => {
  beforeAll(async () => { await seed(); });

  it("offers the approved store and requires an explicit second preview", async () => {
    const first = await (await request({ task })).json();
    expect(first.agent.amount).toBe(300);
    expect(first.result.status).toBe("DENIED");
    expect(first.agent.review).toBeUndefined();
    expect(first.agent.alternatives).toEqual([expect.objectContaining({
      merchant: "Paper & Pencil", amount: 425,
    })]);
    const next = await (await request({ task, preferredCartId: first.agent.alternatives[0].cartId })).json();
    expect(next.agent.source).toBe("Your selection");
    expect(next.result.status).toBe("ALLOWED");
    expect(next.result.remainingBudgetAfter).toBe(3575);
    expect(next.agent.review.cartId).toBe("cart-case-g");
    expect((await request({ task, preferredCartId: "cart-case-f" })).status).toBe(422);
  });

  it("rejects invalid replacements without retiring valid offers", async () => {
    const original = await syncCatalog(prisma, [offer]);
    expect(await syncCatalog(prisma, [offer])).toEqual(original);
    await expect(syncCatalog(prisma, [offer, offer])).rejects.toThrow();
    await expect(syncCatalog(prisma, [{ ...offer, priceCents: 12.5 }])).rejects.toThrow();
    await expect(syncCatalog(prisma, [])).rejects.toThrow();
    expect(await prisma.cart.count({ where: { active: true, id: original.ids[0] } })).toBe(1);
  });

  it("preserves old prices and blocks stale agent and direct purchases after repricing", async () => {
    const order = vi.spyOn(payPalClient, "createOrder");
    const { ids: [id] } = await syncCatalog(prisma, [offer]);
    const task = "geometry kit";
    const { agent } = await (await request({ task, preferredCartId: id })).json();
    expect(agent.review.cartId).toBe(id);
    const updated = await syncCatalog(prisma, [{ ...offer, priceCents: 1995 }]);
    expect(updated.retired).toBe(1);
    expect(updated.ids[0]).not.toBe(id);
    expect(await prisma.cart.findUnique({ where: { id } })).toMatchObject({ active: false, totalAmount: 1495 });
    const res = await request({ task, review: agent.review, mode: "EXECUTE", idempotencyKey: "stale-agent-key" });
    expect(res.status).toBe(422);
    const direct = await beginPayment("demo", "mandate-school-shopping", id, "stale-cart-key", "http://localhost:3000");
    expect(direct.httpStatus).toBe(403);
    expect(order).not.toHaveBeenCalled();
  });
});
