import {
  beforeAll,
  beforeEach,
  afterEach,
  describe,
  expect,
  it,
  vi,
} from "vitest";
import { NextRequest } from "next/server";
import { POST } from "@/app/api/agent/act/route";
import { prisma } from "@/lib/db/prisma";
import { seed } from "@/prisma/seed";
import { payPalClient } from "@/lib/paypal/client";
import { selectCartForAgent, selectCartDeterministically } from "@/lib/ai/agent";

function createRequest(body: unknown): NextRequest {
  return new NextRequest("http://localhost:3000/api/agent/act", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
}

describe("Allopal guarded AI agent action", () => {
  beforeEach(() => {
    vi.spyOn(globalThis, "fetch").mockImplementation(async (_input, init) => {
      const payload = JSON.parse(String(init?.body ?? "{}"));
      const body = payload.messages?.[1]?.content?.split(
        "Server-authoritative catalog:",
      )[0] ?? "";
      const isGaming = body.toLowerCase().includes("gaming headset");
      const selection = {
        cartId: isGaming ? "cart-case-b" : "cart-case-a",
        reason:
          "Selected a server-authoritative catalog cart that best matches the request.",
      };
      return new Response(
        JSON.stringify({ choices: [{ message: { content: JSON.stringify(selection) } }] }),
        { status: 200 },
      );
    });
  });

  afterEach(() => vi.restoreAllMocks());
  beforeAll(async () => {
    await seed();
  });

  it("selects a real catalog cart without inventing an item", async () => {
    const carts = await prisma.cart.findMany({
      include: { items: { include: { product: true } } },
    });

    const selection = await selectCartForAgent(
      "buy me a gaming headset",
      carts.map((cart) => ({
        cartId: cart.id,
        productName: cart.items[0]?.product.name || "Unknown",
        amount: cart.totalAmount,
        merchant: cart.merchant,
        category: cart.items[0]?.product.category || "Unknown",
      })),
    );

    expect(selection.cartId).toBe("cart-case-b");
  });

  it("uses a bounded catalog fallback when Groq is unavailable", () => {
    const catalog = [
      {
        cartId: "cart-case-a",
        productName: "Notebook Bundle",
        amount: 1800,
        merchant: "Campus Books",
        category: "School Supplies",
      },
      {
        cartId: "cart-case-b",
        productName: "Gaming Headset",
        amount: 9000,
        merchant: "Campus Books",
        category: "Electronics",
      },
    ];

    const selection = selectCartDeterministically(
      "find school supplies under $20",
      catalog,
      "Groq unavailable",
    );

    expect(selection.cartId).toBe("cart-case-a");
    expect(selection.source).toBe("Local matcher");
    expect(() => selectCartDeterministically("notebook under $18", catalog)).toThrow("AGENT_NO_CATALOG_MATCH");
    expect(selectCartDeterministically("notebook at most $18", catalog).cartId).toBe("cart-case-a");
    expect(() => selectCartDeterministically("telescope under $20", catalog)).toThrow("AGENT_NO_CATALOG_MATCH");
    expect(selection.reason).toContain("Groq unavailable");
    expect(() =>
      selectCartDeterministically("find me something unusual", catalog),
    ).toThrow("AGENT_NO_CATALOG_MATCH");
  });

  it("rejects a provider pick outside the price ceiling before payment", async () => {
    const order = vi.spyOn(payPalClient, "createOrder");
    const response = await POST(createRequest({
      task: "gaming headset under $20", mode: "EXECUTE", idempotencyKey: "price-limit-test",
    }));
    expect(response.status).toBe(422);
    expect((await response.json()).error).toBe("AGENT_NO_CATALOG_MATCH");
    expect(order).not.toHaveBeenCalled();
  });

  it("blocks changed reviews and rechecks the budget without another model call", async () => {
    const task = "buy the notebook bundle";
    const preview = await (await POST(createRequest({ task }))).json();
    expect(preview.agent.source).toBe("Groq");
    expect(preview.result.remainingBudgetAfter).toBe(2200);
    const order = vi.spyOn(payPalClient, "createOrder");
    const review = preview.agent.review;
    const execute = { task, mode: "EXECUTE", idempotencyKey: "review-check-001", review };
    for (const change of [
      { task: "buy a headset" },
      { review: { ...review, cartId: "cart-case-c" } },
      { review: { ...review, fingerprint: "0".repeat(64) } },
    ]) {
      const res = await POST(createRequest({ ...execute, ...change }));
      expect(res.status).toBe(409);
      expect((await res.json()).error).toBe("REVIEW_CHANGED");
    }
    const where = { id: preview.authority.mandateId };
    try {
      await prisma.mandate.update({ where, data: { spentAmount: 3000 } });
      const res = await POST(createRequest(execute));
      expect(res.status).toBe(403);
      expect((await res.json()).result.status).toBe("DENIED");
      expect(globalThis.fetch).toHaveBeenCalledTimes(1);
      expect(order).not.toHaveBeenCalled();
    } finally {
      await prisma.mandate.update({ where, data: { spentAmount: 0 } });
    }
  });

  it("runs the selected cart through the deterministic policy boundary", async () => {
    const createSpy = vi.spyOn(payPalClient, "createOrder").mockResolvedValue({
      id: "PAYPAL-CONTRACT-ORDER",
      status: "CREATED",
      links: [],
      requiresPayerApproval: false,
    });
    const captureSpy = vi
      .spyOn(payPalClient, "captureOrder")
      .mockResolvedValue({
        id: "PAYPAL-CONTRACT-CAPTURE",
        status: "COMPLETED",
        orderId: "PAYPAL-CONTRACT-ORDER",
        rawResponse: { status: "COMPLETED" },
      });

    const response = await POST(
      createRequest({
        task: "find the gaming headset and try to buy it",
        mode: "EXECUTE",
        idempotencyKey: "agent-test-key-001",
      }),
    );

    const data = await response.json();

    expect(response.status).toBe(403);
    expect(data.agent.selectedCartId).toBe("cart-case-b");
    expect(data.result.status).toBe("DENIED");
    expect(data.result.paypalCalled).toBe(false);
    expect(createSpy).toHaveBeenCalledTimes(0);
    expect(captureSpy).toHaveBeenCalledTimes(0);

    createSpy.mockRestore();
    captureSpy.mockRestore();
  });

  it("executes a permitted agent-selected purchase through PayPal", async () => {
    const createSpy = vi
      .spyOn(payPalClient, "createOrder")
      .mockResolvedValue({
        id: "PAYPAL-CONTRACT-ORDER",
        status: "CREATED",
        requiresPayerApproval: false,
      });
    const captureSpy = vi
      .spyOn(payPalClient, "captureOrder")
      .mockResolvedValue({
        id: "PAYPAL-CONTRACT-CAPTURE",
        status: "COMPLETED",
      });

    const task = "buy a notebook for me";
    const preview = await (await POST(createRequest({ task }))).json();
    const response = await POST(
      createRequest({
        task,
        review: preview.agent.review,
        mode: "EXECUTE",
        idempotencyKey: "agent-test-key-002",
      }),
    );

    const data = await response.json();

    expect(response.status).toBe(200);
    expect(data.agent.selectedCartId).toBe("cart-case-a");
    expect(data.result.status).toBe("COMPLETED");
    expect(data.result.paypalCalled).toBe(true);
    expect(data.result.paypalOrderId).toBe("PAYPAL-CONTRACT-ORDER");
    expect(data.result.paypalCaptureId).toBe("PAYPAL-CONTRACT-CAPTURE");
    expect(createSpy).toHaveBeenCalledTimes(1);
    expect(captureSpy).toHaveBeenCalledTimes(1);

    createSpy.mockRestore();
    captureSpy.mockRestore();

    await prisma.payPalTransaction.deleteMany({
      where: { mandateId: "mandate-school-shopping" },
    });
    await prisma.decision.deleteMany({
      where: { mandateId: "mandate-school-shopping" },
    });
    await prisma.mandate.update({
      where: { id: "mandate-school-shopping" },
      data: { spentAmount: 0, status: "ACTIVE" },
    });
  });

  it("can select and dry-run a permitted purchase without calling PayPal", async () => {
    const createSpy = vi.spyOn(payPalClient, "createOrder");
    const captureSpy = vi.spyOn(payPalClient, "captureOrder");

    const response = await POST(
      createRequest({
        task: "buy school supplies under $20",
        mode: "DRY_RUN",
      }),
    );

    const data = await response.json();

    expect(response.status).toBe(200);
    expect(data.agent.selectedCartId).toBe("cart-case-a");
    expect(data.result.status).toBe("ALLOWED");
    expect(data.result.paypalCalled).toBeUndefined();
    expect(data.authority.finalDecision).toBe("ALLOWED");
    expect(data.authority.policyRemainsAuthoritative).toBe(true);
    expect(createSpy).toHaveBeenCalledTimes(0);
    expect(captureSpy).toHaveBeenCalledTimes(0);

    createSpy.mockRestore();
    captureSpy.mockRestore();

    await prisma.decision.deleteMany({
      where: { cartId: "cart-case-a", mandateId: "mandate-school-shopping" },
    });
  });
});
