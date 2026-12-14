import { createHash } from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod/v3";
import { prisma } from "@/lib/db/prisma";
import { selectCartForAgent, withinRequest } from "@/lib/ai/agent";
import { evaluateMandate } from "@/lib/policy/engine";
import { beginPayment } from "@/lib/payments/lifecycle";
import {
  requireWorkspace,
  paymentOrigin,
  accessResponse,
} from "@/lib/security/access";
import { checkRateLimit, RATE_LIMITS } from "@/lib/ratelimit";
export const dynamic = "force-dynamic";
const schema = z.object({
  task: z.string().trim().min(3).max(500),
  mode: z.enum(["DRY_RUN", "EXECUTE"]).default("DRY_RUN"),
  preferredCartId: z.string().min(1).max(100).optional(),
  review: z.object({ cartId: z.string().min(1), fingerprint: z.string().length(64) }).optional(),
  idempotencyKey: z.string().min(8).max(200).optional(),
});
export async function POST(req: NextRequest) {
  try {
    const workspaceId = await requireWorkspace(req);
    const rl = checkRateLimit(`agent:${workspaceId}`, RATE_LIMITS.AI);
    if (!rl.allowed) {
      return NextResponse.json(
        { error: "RATE_LIMIT_EXCEEDED", message: "Too many agent requests. Please wait before trying again." },
        { status: 429, headers: { "Retry-After": String(Math.ceil((rl.resetAt - Date.now()) / 1000)) } },
      );
    }
    let body: unknown;
    try {
      body = await req.json();
    } catch {
      return NextResponse.json({ error: "INVALID_JSON" }, { status: 400 });
    }
    const parsed = schema.safeParse(body);
    if (!parsed.success)
      return NextResponse.json(
        { error: "INVALID_AGENT_REQUEST", details: parsed.error.issues },
        { status: 400 },
      );
    const { task, mode } = parsed.data;
    const key =
      parsed.data.idempotencyKey || req.headers.get("Idempotency-Key");
    if (mode === "EXECUTE" && !key)
      return NextResponse.json(
        { error: "IDEMPOTENCY_KEY_REQUIRED" },
        { status: 400 },
      );
    if (key && !z.string().min(8).max(200).safeParse(key).success)
      return NextResponse.json(
        { error: "INVALID_IDEMPOTENCY_KEY" },
        { status: 400 },
      );
    const taskHash = createHash("sha256").update(task).digest("hex");
    const prior = mode === "EXECUTE" && key
      ? await prisma.idempotencyRecord.findUnique({
          where: {
            key: createHash("sha256")
              .update(`${workspaceId}:${key}`)
              .digest("hex"),
          },
        })
      : null;
    if (prior && prior.taskHash !== taskHash)
      return NextResponse.json(
        { error: "IDEMPOTENCY_KEY_REUSED" },
        { status: 409 },
      );
    const mandate = prior
      ? await prisma.mandate.findFirst({
          where: { id: prior.mandateId, workspaceId },
        })
      : await prisma.mandate.findFirst({
          where: { workspaceId },
          orderBy: { createdAt: "desc" },
        });
    if (!mandate)
      return NextResponse.json({ error: "MANDATE_NOT_FOUND" }, { status: 404 });
    const carts = await prisma.cart.findMany({
      where: prior ? { id: prior.cartId } : { active: true },
      orderBy: { createdAt: "asc" },
      include: { items: { include: { product: true } } },
    });
    const catalog = carts.map((cart) => ({
      cartId: cart.id,
      productName: cart.items
        .map((item) => `${item.quantity} × ${item.product.name}`)
        .join(", "),
      amount: cart.totalAmount,
      merchant: cart.merchant,
      category: cart.items[0]?.product.category || "Unknown",
    }));
    const review = mode === "EXECUTE" ? parsed.data.review : undefined;
    const preferred = mode === "DRY_RUN" ? parsed.data.preferredCartId : undefined;
    const candidates = withinRequest(task, catalog);
    if (preferred && !candidates.some(item => item.cartId === preferred)) {
      return NextResponse.json({ error: "OFFER_UNAVAILABLE", message: "Preview this request again to see current offers." }, { status: 422 });
    }
    const pinnedId = prior?.cartId ?? review?.cartId ?? preferred;
    const selection = pinnedId
      ? {
          cartId: pinnedId,
          source: preferred ? "Your selection" : prior ? "Original order" : "Reviewed cart",
          reason: preferred ? "You chose this merchant for a fresh policy check." : prior ? "Resuming the original agent purchase." : "Using the cart you reviewed without asking the agent to choose again.",
        }
      : await selectCartForAgent(task, catalog);
    const cart = carts.find((cart) => cart.id === selection.cartId);
    if (!cart)
      return NextResponse.json(
        { error: "AGENT_CART_NOT_FOUND", message: "This offer is no longer available. Preview your request again." },
        { status: 422 },
      );
    // A consistency check only. beginPayment still authorizes from current DB records.
    const fingerprint = createHash("sha256")
      .update(JSON.stringify([workspaceId, mandate.id, taskHash, cart.id, cart.merchant,
        cart.totalAmount, cart.items.map(({ product, quantity, price }) =>
          [product.id, product.name, product.category, product.merchant, product.price, quantity, price]
        ).sort()]))
      .digest("hex");
    if (review && (review.cartId !== cart.id || review.fingerprint !== fingerprint)) {
      return NextResponse.json({
        error: "REVIEW_CHANGED",
        message: "The request, cart or spending mandate changed. Preview the purchase again.",
      }, { status: 409 });
    }
    // Compare only offers with identical names, quantities and categories.
    // A suggested switch always needs another preview and explicit checkout.
    const selected = catalog.find(item => item.cartId === cart.id)!;
    const alternatives = mode === "DRY_RUN" ? candidates
      .filter(item => item.cartId !== cart.id && item.productName === selected.productName &&
        item.category === selected.category && item.merchant !== selected.merchant)
      .filter(item => evaluateMandate(mandate, carts.find(c => c.id === item.cartId)!).status === "ALLOWED")
      .sort((a, b) => a.amount - b.amount)
      .slice(0, 3) : [];
    let result: Record<string, unknown>;
    let status = 200;
    if (mode === "EXECUTE") {
      const executed = await beginPayment(
        workspaceId,
        mandate.id,
        cart.id,
        key!,
        paymentOrigin(req),
        taskHash,
      );
      result = executed.body;
      status = executed.httpStatus;
    } else {
      const decision = evaluateMandate(mandate, cart);
      await prisma.decision.create({
        data: {
          mandateId: mandate.id,
          cartId: cart.id,
          amount: decision.amount,
          merchant: decision.merchant,
          category: decision.category,
          status: decision.status,
          reason: decision.reason,
          checks: JSON.stringify(decision.checks),
        },
      });
      result = { ...decision };
    }
    return NextResponse.json(
      {
        agent: {
          task,
          alternatives,
          selectedCartId: cart.id,
          productName: selected.productName,
          amount: cart.totalAmount,
          merchant: cart.merchant,
          category: cart.items[0]?.product.category,
          reasoning: selection.reason,
          source: selection.source,
          review: mode === "DRY_RUN" && result.status === "ALLOWED"
            ? { cartId: cart.id, fingerprint } : undefined,
        },
        authority: {
          mandateId: mandate.id,
          mandateName: mandate.name,
          mode,
          finalDecision: result.status,
          paypalCalled: Boolean(result.paypalCalled),
          policyRemainsAuthoritative: true,
        },
        result,
      },
      { status },
    );
  } catch (error) {
    if (error instanceof Error && error.message === "AGENT_NO_CATALOG_MATCH") {
      return NextResponse.json({
        error: error.message,
        message: "No catalog match for that request and price. Try a different item or limit.",
      }, { status: 422 });
    }
    return accessResponse(error);
  }
}
