"use client";
import { useEffect, useState } from "react";
import {
  Search,
  Sparkles,
  ArrowRight,
  ChevronRight,
  CheckCircle2,
  XCircle,
  Info,
} from "lucide-react";
import { ProductShell } from "@/components/ProductShell";
import { PayPalCheckoutButton } from "@/components/payment/PayPalCheckoutButton";
import { useAllopalRuntime } from "@/hooks/useAllopalRuntime";
import {
  examples,
  money,
  Mode,
  Rules,
  ItemIcon,
  ruleStatus,
} from "@/components/Workspace";
import Link from "next/link";

export default function ConsolePage() {
  const data = useAllopalRuntime();
  const {
    mandate,
    carts,
    agentRun: run,
    evaluation,
    notice,
    loading,
    handleAgentRequest: request,
  } = data;
  const [catalog, setCatalog] = useState(false);
  const [query, setQuery] = useState("");
  const [task, setTask] = useState(examples[0].task);
  const [sorted, setSorted] = useState(false);
  useEffect(() => {
    const id = new URLSearchParams(location.search).get("example");
    const chosen = examples.find((e) => e.id === id);
    if (chosen) setTask(chosen.task);
  }, []);
  const visible = carts.filter((c) =>
    query
      .trim()
      .toLowerCase()
      .split(/\s+/)
      .every((q) =>
        [
          c.merchant,
          ...c.items.flatMap((i) => [i.product.name, i.product.category]),
        ]
          .join(" ")
          .toLowerCase()
          .includes(q),
      ),
  );
  if (sorted) visible.sort((a, b) => a.totalAmount - b.totalAmount);
  const pending =
    run?.finalDecision === "PENDING_APPROVAL" ||
    run?.finalDecision === "PENDING";
  const current = run && (pending || task.trim() === run.task);
  const blocked = run?.finalDecision === "DENIED";
  const allowed = run?.finalDecision === "ALLOWED";
  const preview = async (text: string, id?: string) => {
    if (loading || pending || text.trim().length < 3) return;
    setTask(text);
    setCatalog(false);
    await request(text.trim(), "DRY_RUN", id);
    requestAnimationFrame(() => document.getElementById("result")?.focus());
  };
  return (
    <ProductShell>
      <div className="titlebar">
        <div>
          <div className="row">
            <h1>Shop</h1>
            <Mode data={data} />
          </div>
          <p className="muted">
            {data.paypalConfigured
              ? "Review your item before starting PayPal Sandbox checkout."
              : "You can test purchases here. PayPal checkout is off for this demo."}
          </p>
        </div>
        <Link href="/ledger" className="accent row">
          View activity <ArrowRight size={16} />
        </Link>
      </div>
      <div className="dashboard items-start">
        <section className="panel">
          <div className="tabs">
            <button aria-pressed={!catalog} onClick={() => setCatalog(false)}>
              <Sparkles size={16} />
              Ask the agent
            </button>
            <button
              aria-pressed={catalog}
              disabled={loading || !!pending}
              onClick={() => setCatalog(true)}
            >
              <Search size={16} />
              Browse catalog
            </button>
          </div>
          {catalog ? (
            <div>
              <label className="label" htmlFor="search">
                Find an offer
              </label>
              <input
                className="selo-input"
                id="search"
                placeholder="Search by product, store or category"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
              />
              <div className="between my-4">
                <span role="status">{visible.length} offers</span>
                <button
                  className="accent"
                  aria-pressed={sorted}
                  onClick={() => setSorted(!sorted)}
                >
                  {sorted ? "✓ " : ""}Lowest price first
                </button>
              </div>
              {!visible.length && (
                <p className="muted">Try a different item or store.</p>
              )}
              {visible.map((c) => {
                const name = c.items.map((i) => i.product.name).join(", ");
                return (
                  <button
                    className="offer"
                    key={c.id}
                    disabled={loading}
                    onClick={() =>
                      preview("Preview " + name + " from " + c.merchant, c.id)
                    }
                  >
                    <ItemIcon name={name} />
                    <div>
                      <strong>{name}</strong>
                      <small>{c.merchant}</small>
                    </div>
                    <strong>{money(c.totalAmount)}</strong>
                    <ChevronRight size={16} />
                  </button>
                );
              })}
            </div>
          ) : (
            <>
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  void preview(task);
                }}
              >
                <label className="label" htmlFor="agent-task">
                  What should your agent find?
                </label>
                <textarea
                  className="selo-input"
                  rows={2}
                  id="agent-task"
                  onKeyDown={(e) => {
                    if (
                      e.key === "Enter" &&
                      !e.shiftKey &&
                      !e.nativeEvent.isComposing
                    ) {
                      e.preventDefault();
                      e.currentTarget.form?.requestSubmit();
                    }
                  }}
                  value={task}
                  maxLength={500}
                  disabled={loading || !!pending}
                  onChange={(e) => setTask(e.target.value)}
                />
                <div className="chips">
                  {examples.map((e) => (
                    <button
                      key={e.id}
                      disabled={loading || !!pending}
                      aria-pressed={task === e.task}
                      type="button"
                      onClick={() => setTask(e.task)}
                    >
                      {e.title}
                    </button>
                  ))}
                </div>
                {!pending && (
                  <button
                    className="selo-button selo-button-primary w-full"
                    disabled={loading || !mandate || task.trim().length < 3}
                  >
                    {loading ? "Checking…" : "Preview purchase"}{" "}
                    <ArrowRight size={17} />
                  </button>
                )}
              </form>
              <div id="result" tabIndex={-1} role="status">
                {notice && <p className="note">{notice}</p>}
                {!run &&
                  evaluation?.status === "PENDING_APPROVAL" &&
                  evaluation.paypalOrderId &&
                  data.paypalConfigured && (
                    <div className="bg-slate-950 rounded-xl mt-4">
                      <PayPalCheckoutButton
                        orderId={evaluation.paypalOrderId}
                        amount={evaluation.amount}
                        approvalToken={evaluation.approvalToken}
                      />
                    </div>
                  )}
                {!run && evaluation?.paypalCaptureId && (
                  <p>PayPal capture · {evaluation.paypalCaptureId}</p>
                )}
                {current && run && (
                  <div className="receipt">
                    <div className="between">
                      <h2
                        className={
                          "row " +
                          (blocked
                            ? "bad"
                            : allowed || run.finalDecision === "COMPLETED"
                              ? "good"
                              : "")
                        }
                      >
                        {blocked ? (
                          <XCircle />
                        ) : allowed || run.finalDecision === "COMPLETED" ? (
                          <CheckCircle2 />
                        ) : (
                          <Info />
                        )}
                        {blocked
                          ? "Purchase blocked"
                          : allowed
                            ? "Within your rules"
                            : run.finalDecision
                                .replaceAll("_", " ")
                                .toLowerCase()}
                      </h2>
                      <span className="muted">{run.source}</span>
                    </div>
                    <div className="offer">
                      <ItemIcon name={run.productName} />
                      <div>
                        <strong>{run.productName}</strong>
                        <small>
                          {run.merchant} · {run.category}
                        </small>
                      </div>
                      <strong>{money(run.amount)}</strong>
                    </div>
                    <p>
                      {allowed && typeof run.after === "number"
                        ? "You’d have " +
                          money(run.after) +
                          " left after payment."
                        : evaluation?.reason || run.policyReason}
                    </p>
                    {run.mode === "DRY_RUN" && (
                      <p className="muted">Preview only. No money has moved.</p>
                    )}
                    {run.alternatives.length > 0 && (
                      <div className="mt-4">
                        <strong>Other stores that pass your rules</strong>
                        {run.alternatives.map((a) => (
                          <button
                            key={a.cartId}
                            className="offer accent"
                            disabled={loading}
                            onClick={() => preview(run.task, a.cartId)}
                          >
                            <span>Preview {a.merchant}</span>
                            <strong>{money(a.amount)}</strong>
                            <ChevronRight size={16} />
                          </button>
                        ))}
                      </div>
                    )}
                    {allowed && run.review && data.paypalConfigured && (
                      <button
                        className="selo-button selo-button-paypal mt-4 w-full"
                        disabled={loading}
                        onClick={() => request(run.task, "EXECUTE")}
                      >
                        Checkout · {money(run.amount)}
                      </button>
                    )}
                    {run.finalDecision === "PENDING_APPROVAL" &&
                      data.paypalConfigured &&
                      run.paypalOrderId && (
                        <div className="bg-slate-950 rounded-xl mt-4">
                          <PayPalCheckoutButton
                            orderId={run.paypalOrderId}
                            amount={run.amount}
                            approvalToken={run.approvalToken}
                          />
                        </div>
                      )}
                    <details>
                      <summary>Selection and rule checks</summary>
                      <p>{run.reasoning}</p>
                      {Object.entries(evaluation?.checks || {}).map(
                        ([key, check]) => (
                          <p key={key}>
                            <strong>
                              {key.toLowerCase().replaceAll("_", " ")}
                            </strong>{" "}
                            ·{" "}
                            {check?.message === "Pending evaluation"
                              ? "Skipped"
                              : check?.message}
                          </p>
                        ),
                      )}
                      {run.paypalOrderId && (
                        <p>PayPal order {run.paypalOrderId}</p>
                      )}
                      {evaluation?.paypalCaptureId && (
                        <p>Capture {evaluation.paypalCaptureId}</p>
                      )}
                    </details>
                  </div>
                )}
              </div>
            </>
          )}
        </section>
        <aside className="grid gap-4">
          <section className="panel between">
            <div>
              <h2>{mandate?.name || "Budget"}</h2>
              <p className="muted">
                {ruleStatus(mandate) === "ACTIVE"
                  ? "Remaining budget"
                  : ruleStatus(mandate)}
              </p>
            </div>
            <strong className="text-2xl">
              {mandate && money(mandate.weeklyLimit - mandate.spentAmount)}
            </strong>
          </section>
          <Rules mandate={mandate} />
        </aside>
      </div>
    </ProductShell>
  );
}
