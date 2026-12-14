"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { ProductShell } from "@/components/ProductShell";

type Workspace = {
  checkoutUnavailable: string | null;
  aiConfigured: boolean;
  mandate: {
    name: string;
    weeklyLimit: number;
    spentAmount: number;
    status: string;
  } | null;
};

type Step = {
  title: string;
  action: string;
  expected: string;
  href: string;
  link: string;
};

const money = new Intl.NumberFormat("en-US", {
  style: "currency",
  currency: "USD",
});

export default function JudgePage() {
  const [workspace, setWorkspace] = useState<Workspace | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    const controller = new AbortController();
    fetch("/api/state", { cache: "no-store", signal: controller.signal })
      .then(async (response) => {
        if (!response.ok) throw new Error("Workspace unavailable");
        setWorkspace(await response.json());
      })
      .catch(() => {
        if (!controller.signal.aborted) setFailed(true);
      });
    return () => controller.abort();
  }, []);

  const canCheckout = workspace?.checkoutUnavailable === null;
  const mandate = workspace?.mandate;
  const steps: Step[] = [
    {
      title: "Review the $40 spending mandate",
      action:
        "Open School Shopping and check the budget, approved merchants, and School Supplies category. The guide assumes a fresh workspace.",
      expected: "The seeded mandate is active and starts with $40 available.",
      href: "/mandate",
      link: "Review rules",
    },
    {
      title: "Compare the same item at three stores",
      action:
        "Preview “find the cheapest black pen pack under $5”. Compare the provider label, merchant and price, then preview Paper & Pencil if offered.",
      expected:
        "The $3 Corner Shop offer is outside the mandate. Paper & Pencil passes at $4.25. No money moves when you switch previews.",
      href: "/console?example=pens",
      link: "Compare pen prices",
    },
    {
      title: "Block the $90 gaming headset",
      action:
        "Choose “buy me a gaming headset” and click Preview purchase. Check which selector ran.",
      expected:
        "The category check denies the request. The ledger records a denial with no PayPal order.",
      href: "/console?example=headset",
      link: "Test the headset",
    },
    {
      title: canCheckout
        ? "Capture the $18 notebook bundle"
        : "Check the $18 notebook bundle",
      action: canCheckout
        ? "Preview “find the notebook bundle under $20”. Confirm the $18 bundle and $22 projected balance, then click Checkout and approve with a PayPal Sandbox buyer account."
        : "Preview “find the notebook bundle under $20” and compare the projected balance with the available amount.",
      expected: canCheckout
        ? "Confirm a capture ID in Activity and $22 available on the mandate before continuing."
        : "The policy allows the purchase. The dry-run records a decision and leaves the available budget at $40.",
      href: "/console",
      link: "Test the notebook bundle",
    },
    canCheckout
      ? {
          title: "Reject the $25 cart after capture",
          action:
            "Once Activity shows the $18 capture, open Browse catalog and select Deluxe Notebook Set.",
          expected:
            "The budget check denies the $25 cart against $22 of remaining authority.",
          href: "/console",
          link: "Check the remaining budget",
        }
      : {
          title: "Revoke the mandate and retry",
          action:
            "Revoke the rules, then go back to Shop and preview the Notebook Bundle again.",
          expected:
            "The same notebook bundle is denied because the mandate was revoked. To repeat the walkthrough, start a fresh workspace.",
          href: "/mandate",
          link: "Open mandate controls",
        },
  ];

  return (
    <ProductShell className="analytics-shell">
      <div className="mx-auto max-w-4xl space-y-8">
        <header>
          <h1 className="text-4xl font-semibold tracking-tight sm:text-5xl">
            What can an agent buy with $40?
          </h1>
          <p className="mt-4 max-w-2xl text-sm leading-7 text-slate-600">
            Compare offers against the same spending mandate. Check each
            decision in Activity and see how a Sandbox capture affects the
            remaining budget.
          </p>
        </header>

        <section
          className="rounded-3xl border border-slate-200 bg-white/95 p-6"
          aria-label="Current workspace"
        >
          <p role="status" className="text-sm leading-6 text-slate-700">
            {failed
              ? "Workspace status is unavailable. Reload to check whether Sandbox checkout is available here."
              : workspace
                ? (workspace.checkoutUnavailable ??
                  "PayPal Sandbox checkout is available. Use a Sandbox buyer account for the capture step.")
                : "Checking workspace and checkout availability…"}
          </p>
          {workspace && (
            <p className="mt-2 text-sm text-slate-600">
              {workspace.aiConfigured
                ? "Groq is configured. Check the preview label to confirm which selector actually ran."
                : "Local catalog matching is active. Set GROQ_API_KEY to try AI selection."}
            </p>
          )}
          {mandate && (
            <p className="mt-2 text-sm font-semibold text-slate-950">
              {mandate.name} · {mandate.status.toLowerCase()} ·{" "}
              {money.format((mandate.weeklyLimit - mandate.spentAmount) / 100)}{" "}
              available
            </p>
          )}
        </section>

        {workspace && (
          <ol className="space-y-4">
            {steps.map((step, i) => (
              <li
                key={step.title}
                className="rounded-3xl border border-slate-200 bg-white/95 p-6"
              >
                <h2 className="text-xl font-semibold">
                  {i + 1}. {step.title}
                </h2>
                <p className="mt-3 text-sm leading-6 text-slate-700">
                  {step.action}
                </p>
                <p className="mt-2 text-sm leading-6 text-slate-600">
                  {step.expected}
                </p>
                <Link
                  href={step.href}
                  className="mt-4 inline-block text-sm font-semibold text-blue-700 underline underline-offset-4"
                >
                  {step.link}
                </Link>
              </li>
            ))}
          </ol>
        )}

        <section className="rounded-3xl border border-slate-200 bg-white/95 p-6">
          <h2 className="text-xl font-semibold">Review the evidence</h2>
          <p className="mt-3 text-sm leading-6 text-slate-700">
            Compare the policy decisions and payment records for this workspace.
            Match any capture ID with the corresponding PayPal Sandbox record.
          </p>
          <div className="mt-4 flex flex-wrap gap-4 text-sm font-semibold text-blue-700">
            <Link href="/ledger" className="underline underline-offset-4">
              Open activity
            </Link>
            <a href="/api/evidence" className="underline underline-offset-4">
              Export workspace evidence
            </a>
            <Link href="/insights" className="underline underline-offset-4">
              Open spending insights
            </Link>
          </div>
          {workspace?.aiConfigured && (
            <p className="mt-4 text-sm leading-6 text-slate-700">
              To try the AI integration, ask Insights why the headset was denied
              and open the cited decision record.
            </p>
          )}
        </section>
      </div>
    </ProductShell>
  );
}
