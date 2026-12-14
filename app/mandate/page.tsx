"use client";
import { useEffect, useState } from "react";
import { Plus, Sparkles, ShieldOff } from "lucide-react";
import { ProductShell } from "@/components/ProductShell";
import { Budget, Rules, money } from "@/components/Workspace";
import { MandateProposalSchema, type MandateProposal } from "@/lib/ai/types";
import { useAllopalRuntime } from "@/hooks/useAllopalRuntime";

export default function MandatePage() {
  const {
    mandate: m,
    carts,
    loading,
    notice,
    setNotice,
    handleRevokeMandate,
    loadState,
    aiConfigured,
  } = useAllopalRuntime();
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [prompt, setPrompt] = useState(
    "Allow $40 for school supplies from Campus Books for 7 days.",
  );
  const [draft, setDraft] = useState<MandateProposal>({
    name: "School Shopping",
    weeklyLimit: 4000,
    durationDays: 7,
    allowedCategories: ["School Supplies"],
    allowedMerchants: ["Campus Books", "Paper & Pencil"],
  });
  const [amount, setAmount] = useState("40.00");
  const [review, setReview] = useState(false);
  const [error, setError] = useState("");
  useEffect(() => {
    if (location.hash === "#draft") setOpen(true);
  }, []);
  async function submit(action: "propose" | "lock") {
    setBusy(true);
    setError("");
    try {
      const res = await fetch("/api/mandates/" + action, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(action === "propose" ? { prompt } : draft),
      });
      const result = await res.json();
      if (!res.ok)
        throw Error(
          result.message || "Unable to update rules. Please try again.",
        );
      if (action === "propose") {
        const proposed = MandateProposalSchema.parse(result.proposal);
        setDraft(proposed);
        setAmount((proposed.weeklyLimit / 100).toFixed(2));
      } else {
        setOpen(false);
        setReview(false);
        setNotice("Spending rules activated.");
        await loadState().catch(() =>
          setNotice("Rules activated. Reload to see the new budget."),
        );
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to save changes.");
    } finally {
      setBusy(false);
    }
  }
  return (
    <ProductShell>
      <div className="titlebar">
        <div>
          <h1>Spending rules</h1>
          <p className="muted">
            Choose where your agent can shop and how much it can spend.
          </p>
        </div>
        {!open && (
          <button
            className="selo-button selo-button-primary"
            onClick={() => {
              setError("");
              setOpen(true);
            }}
          >
            <Plus size={18} />
            Create rules
          </button>
        )}
      </div>
      {notice && (
        <p className="note" role="status">
          {notice}
        </p>
      )}
      {open ? (
        <section className="panel max-w-2xl mx-auto grid gap-5">
          <h2>{review ? "Review your rules" : "New spending rules"}</h2>
          {review ? (
            <div>
              <strong>
                {draft.name} · {money(draft.weeklyLimit)} for{" "}
                {draft.durationDays} days
              </strong>
              <p className="mt-3">
                Stores · {draft.allowedMerchants.join(", ")}
              </p>
              <p>Categories · {draft.allowedCategories.join(", ")}</p>
              <p className="note">
                This starts a new budget for future requests. Existing orders
                and earlier rules are not cancelled.
              </p>
              <div className="row flex-wrap">
                <button
                  className="selo-button selo-button-primary"
                  disabled={busy}
                  onClick={() => submit("lock")}
                >
                  {busy ? "Saving…" : "Activate rules"}
                </button>
                <button
                  className="selo-button selo-button-secondary"
                  disabled={busy}
                  onClick={() => setReview(false)}
                >
                  Edit
                </button>
              </div>
            </div>
          ) : (
            <>
              {aiConfigured && (
                <div className="grid gap-2">
                  <label htmlFor="intent">
                    Describe your rules for an AI draft
                  </label>
                  <textarea
                    className="selo-input"
                    id="intent"
                    value={prompt}
                    onChange={(e) => setPrompt(e.target.value)}
                  />
                  <button
                    className="selo-button selo-button-secondary"
                    disabled={busy || !prompt.trim()}
                    onClick={() => submit("propose")}
                  >
                    <Sparkles size={16} />
                    {busy ? "Drafting…" : "Fill in with AI"}
                  </button>
                </div>
              )}
              <form
                className="grid gap-5"
                onSubmit={(e) => {
                  e.preventDefault();
                  const [whole, part = ""] = amount.split(".");
                  const candidate = MandateProposalSchema.safeParse({
                    ...draft,
                    name: draft.name.trim(),
                    weeklyLimit:
                      Number(whole) * 100 + Number(part.padEnd(2, "0")),
                  });
                  if (!candidate.success) {
                    setError(candidate.error.issues[0].message);
                    return;
                  }
                  setDraft(candidate.data);
                  setError("");
                  setReview(true);
                }}
              >
                <label>
                  Budget name
                  <input
                    className="selo-input mt-1"
                    required
                    minLength={2}
                    maxLength={100}
                    value={draft.name}
                    onChange={(e) =>
                      setDraft({ ...draft, name: e.target.value })
                    }
                  />
                </label>
                <div className="grid grid-cols-2 gap-4">
                  <label>
                    Limit (USD)
                    <input
                      className="selo-input mt-1"
                      inputMode="decimal"
                      required
                      pattern="[0-9]+([.][0-9]{1,2})?"
                      value={amount}
                      onChange={(e) => setAmount(e.target.value)}
                    />
                  </label>
                  <label>
                    Duration (days)
                    <input
                      className="selo-input mt-1"
                      type="number"
                      required
                      min={1}
                      max={365}
                      value={draft.durationDays || ""}
                      onChange={(e) =>
                        setDraft({
                          ...draft,
                          durationDays: Number(e.target.value),
                        })
                      }
                    />
                  </label>
                </div>
                {(["allowedMerchants", "allowedCategories"] as const).map(
                  (key) => {
                    const stores = key === "allowedMerchants";
                    const values = stores
                      ? carts.map((c) => c.merchant)
                      : carts.flatMap((c) =>
                          c.items.map((i) => i.product.category),
                        );
                    return (
                      <fieldset key={key}>
                        <legend>
                          {stores ? "Allowed stores" : "Allowed categories"}
                        </legend>
                        <div className="row flex-wrap mt-2">
                          {Array.from(new Set([...values, ...draft[key]])).map(
                            (v) => (
                              <label
                                className="row rounded-lg p-2 bg-slate-50"
                                key={v}
                              >
                                <input
                                  type="checkbox"
                                  checked={draft[key].includes(v)}
                                  onChange={(e) =>
                                    setDraft({
                                      ...draft,
                                      [key]: e.target.checked
                                        ? [...draft[key], v]
                                        : draft[key].filter((x) => x !== v),
                                    })
                                  }
                                />
                                {v}
                              </label>
                            ),
                          )}
                        </div>
                      </fieldset>
                    );
                  },
                )}
                <div className="row">
                  <button
                    className="selo-button selo-button-primary"
                    disabled={busy}
                  >
                    Review rules
                  </button>
                  <button
                    className="selo-button selo-button-secondary"
                    disabled={busy}
                    type="button"
                    onClick={() => setOpen(false)}
                  >
                    Cancel
                  </button>
                </div>
              </form>
            </>
          )}
          {error && (
            <p className="bad" role="alert">
              {error}
            </p>
          )}
        </section>
      ) : (
        <>
          <div className="dashboard">
            <Budget mandate={m} />
            <Rules mandate={m} hideLink />
          </div>
          {m && (
            <section className="panel mt-5 between flex-wrap">
              <div>
                <h2>Stop new purchases</h2>
                <p className="muted">
                  Revoking these rules blocks new requests. A payment already
                  processing may still complete.
                </p>
              </div>
              <button
                className="selo-button selo-button-danger"
                disabled={loading || m.status !== "ACTIVE"}
                onClick={() => {
                  if (confirm("Revoke these rules? This cannot be undone."))
                    void handleRevokeMandate(m.id).catch(() =>
                      setNotice("Could not revoke rules. Please try again."),
                    );
                }}
              >
                <ShieldOff size={16} />
                {m.status === "ACTIVE" ? "Revoke rules" : m.status}
              </button>
            </section>
          )}
        </>
      )}
    </ProductShell>
  );
}
