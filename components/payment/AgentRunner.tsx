"use client";

import React, { useState } from "react";
import { PayPalCheckoutButton } from "./PayPalCheckoutButton";
import {
  ArrowRight,
  Bot,
  CheckCircle2,
  LockKeyhole,
  ShieldCheck,
  Sparkles,
  XCircle,
} from "lucide-react";

import type { AgentRunState } from "@/hooks/useAllopalRuntime";

const usd = (cents: number) => "$" + (cents / 100).toFixed(2);

interface AgentRunnerProps {
  onRunAgent: (task: string, mode: "DRY_RUN" | "EXECUTE", preferredCartId?: string) => Promise<void>;
  checkoutEnabled: boolean;
  loading: boolean;
  agentRun: AgentRunState | null;
}

const examples = [
  "buy me a gaming headset",
  "find the notebook bundle under $20",
  "find the cheapest black pen pack under $5",
];

export function AgentRunner({
  onRunAgent,
  checkoutEnabled,
  loading,
  agentRun,
}: AgentRunnerProps) {
  const [task, setTask] = useState("find the notebook bundle under $20");

  const handleSubmit = async (mode: "DRY_RUN" | "EXECUTE") => {
    const trimmed = task.trim();
    if (!trimmed || loading) return;
    await onRunAgent(trimmed, mode);
  };

  const reviewed = agentRun?.review && task.trim() === agentRun.task;
  const passed =
    agentRun?.finalDecision === "ALLOWED" ||
    agentRun?.finalDecision === "COMPLETED";
  const denied = agentRun?.finalDecision === "DENIED";

  return (
    <section className="selo-dark-card relative overflow-hidden rounded-[26px] border p-5 shadow-2xl sm:p-6">
      <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_100%_0%,rgba(31,79,224,0.12),transparent_34%)]" />

      <div className="relative">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
          <div className="flex gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-blue-300/15 bg-blue-400/10 text-blue-200">
              <Bot className="h-5 w-5" />
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <p className="text-[10px] font-mono font-bold uppercase tracking-[0.18em] text-blue-300">
                  Shopping request
                </p>
                <span className="rounded-full border border-white/10 bg-white/[0.04] px-2 py-0.5 text-[9px] font-semibold uppercase tracking-wider text-white/55">
                  Preview before checkout
                </span>
              </div>
              <h2 className="mt-2 text-xl font-bold tracking-tight text-white">
                What should the agent look for?
              </h2>
              <p className="mt-1 max-w-2xl text-xs leading-5 text-slate-300/75">
                Preview a catalog item against your spending rules for free.
                Checkout checks the rules again and requires PayPal approval.
              </p>
            </div>
          </div>

          <div className="hidden shrink-0 items-center gap-1.5 rounded-full border border-emerald-400/15 bg-emerald-400/10 px-2.5 py-1 text-[9px] font-mono font-bold uppercase tracking-wider text-emerald-300 sm:flex">
            <ShieldCheck className="h-3 w-3" />
            guarded
          </div>
        </div>

        <div className="mt-5 flex flex-wrap gap-2">
          {examples.map((example) => (
            <button
              key={example}
              type="button"
              onClick={() => setTask(example)}
              className="rounded-full border border-white/10 bg-white/[0.035] px-3 py-1.5 text-[10px] font-semibold text-slate-300 transition hover:border-white/20 hover:bg-white/[0.07] hover:text-white"
            >
              {example}
            </button>
          ))}
        </div>

        <div className="mt-4 grid gap-3 lg:grid-cols-[1fr_auto_auto]">
          <label className="sr-only" htmlFor="agent-task">
            Agent shopping request
          </label>
          <input
            id="agent-task"
            maxLength={500}
            value={task}
            onChange={(event) => setTask(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === "Enter") {
                void handleSubmit("DRY_RUN");
              }
            }}
            placeholder="e.g. buy school supplies under $20"
            className="selo-input min-h-[46px] w-full rounded-xl border-white/10 bg-white/[0.045] px-4 text-sm text-white placeholder:text-slate-500 focus:border-blue-400/50 focus:bg-white/[0.07] focus:ring-0"
          />

          <button
            type="button"
            onClick={() => void handleSubmit("DRY_RUN")}
            disabled={loading || task.trim().length < 3}
            className="selo-button selo-button-secondary min-h-[46px] w-full lg:w-auto"
          >
            <Sparkles className="h-4 w-4 text-amber-300" />
            Preview purchase
          </button>

          <button
            type="button"
            onClick={() => void handleSubmit("EXECUTE")}
            disabled={!checkoutEnabled || loading || !reviewed}
            className="selo-button selo-button-paypal min-h-[46px] w-full lg:w-auto"
          >
            {reviewed ? `Checkout · ${usd(agentRun.amount)}` : "PayPal checkout"}
            <ArrowRight className="h-4 w-4" />
          </button>
        </div>

        {agentRun && (
          <div role="status" className="mt-5 rounded-[20px] border border-white/10 bg-black/20 p-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                {passed ? (
                  <CheckCircle2 className="h-4 w-4 text-emerald-400" />
                ) : denied ? (
                  <XCircle className="h-4 w-4 text-rose-400" />
                ) : (
                  <LockKeyhole className="h-4 w-4 text-amber-300" />
                )}
                <span className="text-xs font-bold uppercase tracking-wider text-white">
                  {agentRun.mode === "DRY_RUN" ? "Preview" : "Checkout"} · {agentRun.source}
                </span>
              </div>
              <span
                className={
                  "rounded-full border px-2.5 py-1 text-[9px] font-bold uppercase tracking-wider " +
                  (passed
                    ? "border-emerald-500/25 bg-emerald-500/10 text-emerald-300"
                    : denied
                      ? "border-rose-500/25 bg-rose-500/10 text-rose-300"
                      : "border-amber-500/25 bg-amber-500/10 text-amber-300")
                }
              >
                {agentRun.finalDecision}
              </span>
            </div>

            <div className="mt-4 grid gap-2 md:grid-cols-4">
              {[
                ["request", agentRun.task],
                ["selected", agentRun.productName],
                ["price", usd(agentRun.amount)],
                [
                  "PayPal",
                  agentRun.paypalCalled
                    ? agentRun.finalDecision === "PENDING_APPROVAL"
                      ? "order created"
                      : "called"
                    : "not called",
                ],
              ].map(([label, value]) => (
                <div
                  key={label}
                  className="min-w-0 rounded-xl border border-white/10 bg-white/[0.03] p-3"
                >
                  <p className="text-[9px] font-mono font-bold uppercase tracking-wider text-white/40">
                    {label}
                  </p>
                  <p className="mt-1 break-words text-xs font-semibold text-white">
                    {value}
                  </p>
                </div>
              ))}
            </div>

            {agentRun.mode === "DRY_RUN" && (
              <div className="mt-3 rounded-xl border border-white/10 p-3 text-sm text-slate-200">
                <p className="font-semibold">{agentRun.policyReason}</p>
                {typeof agentRun.before === "number" && typeof agentRun.after === "number" && (
                  <p className="mt-1 text-xs leading-5">
                    {usd(agentRun.before)} available. {denied
                      ? "No funds reserved."
                      : `You’d have ${usd(agentRun.after)} left after payment. No funds reserved yet.`}
                  </p>
                )}
                {task.trim() !== agentRun.task && (
                  <p className="mt-2 text-amber-200">Your request changed. Preview it again to update this result.</p>
                )}
              </div>
            )}

            {task.trim() === agentRun.task && agentRun.alternatives.length > 0 && (
              <div className="mt-4 text-xs text-slate-200">
                <p className="font-semibold">Other stores that pass your rules for this item</p>
                <div className="mt-2 flex flex-wrap gap-2">
                  {agentRun.alternatives.map(offer => (
                    <button type="button" key={offer.cartId} disabled={loading}
                      onClick={() => void onRunAgent(agentRun.task, "DRY_RUN", offer.cartId)}
                      className="selo-button selo-button-secondary">
                      Preview {offer.merchant} · {usd(offer.amount)}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {agentRun.finalDecision === "PENDING_APPROVAL" &&
              agentRun.paypalOrderId && (
                <div className="mt-4">
                  <PayPalCheckoutButton
                    orderId={agentRun.paypalOrderId}
                    amount={agentRun.amount}
                    approvalToken={agentRun.approvalToken}
                  />
                </div>
              )}

            <div className="mt-3 grid gap-2 sm:grid-cols-[1fr_auto]">
              <div className="rounded-xl border border-white/10 bg-white/[0.03] p-3">
                <p className="text-[9px] font-mono font-bold uppercase tracking-wider text-white/40">
                  Why this item
                </p>
                <p className="mt-1 text-xs leading-5 text-slate-300">
                  {agentRun.reasoning}
                </p>
              </div>
              <div className="rounded-xl border border-blue-400/15 bg-blue-400/[0.06] p-3 sm:min-w-44">
                <p className="text-[9px] font-mono font-bold uppercase tracking-wider text-blue-300/70">
                  candidate
                </p>
                <p className="mt-1 text-xs font-bold text-white">
                  {agentRun.merchant}
                </p>
                <p className="mt-0.5 text-[11px] text-slate-300">
                  {agentRun.category} · ${(agentRun.amount / 100).toFixed(2)}
                </p>
              </div>
            </div>
          </div>
        )}
      </div>
    </section>
  );
}
