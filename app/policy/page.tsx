"use client";
import { useState } from "react";
import { ProductShell } from "@/components/ProductShell";
import { money, Rules } from "@/components/Workspace";
import { useAllopalRuntime } from "@/hooks/useAllopalRuntime";

export default function Policy() {
  const { carts, mandate, handleAuthorize, evaluation, loading, notice } =
    useAllopalRuntime();
  const [selected, choose] = useState("cart-case-a");
  const [checked, setChecked] = useState("");
  return (
    <ProductShell>
      <div className="titlebar">
        <div>
          <h1>Rule checks</h1>
          <p className="muted">
            Test a catalog item against your rules. This records a decision
            without placing an order.
          </p>
        </div>
      </div>
      <div className="dashboard items-start">
        <section className="panel">
          <label className="label" htmlFor="offer">
            Choose an offer
          </label>
          <select
            className="selo-input"
            id="offer"
            value={selected}
            disabled={loading}
            onChange={(e) => choose(e.target.value)}
          >
            {carts.map((c) => (
              <option value={c.id} key={c.id}>
                {c.items[0]?.product.name} · {money(c.totalAmount)} ·{" "}
                {c.merchant}
              </option>
            ))}
          </select>
          <button
            className="selo-button selo-button-primary w-full mt-4"
            disabled={!mandate || loading}
            onClick={() => {
              setChecked(selected);
              void handleAuthorize(selected);
            }}
          >
            {loading ? "Checking…" : "Check rules"}
          </button>
          {notice && (
            <p className="note" role="status">
              {notice}
            </p>
          )}
          {evaluation && checked === selected && !loading && (
            <div className="receipt" role="status">
              <h2 className={evaluation.status === "ALLOWED" ? "good" : "bad"}>
                {evaluation.status === "ALLOWED" ? "Allowed" : "Blocked"} ·{" "}
                {money(evaluation.amount)}
              </h2>
              <p>{evaluation.reason}</p>
              {Object.entries(evaluation.checks || {}).map(([key, check]) => {
                const skipped = check?.message === "Pending evaluation";
                return (
                  <details key={key}>
                    <summary className="capitalize">
                      {key.replaceAll("_", " ").toLowerCase()} ·{" "}
                      {skipped
                        ? "Skipped"
                        : check?.passed
                          ? "Passed"
                          : "Failed"}
                    </summary>
                    <p>
                      {skipped
                        ? "An earlier rule stopped this request."
                        : check?.message}
                    </p>
                  </details>
                );
              })}
              {evaluation.aiExplanation && <p>{evaluation.aiExplanation}</p>}
            </div>
          )}
        </section>
        <Rules mandate={mandate} />
      </div>
    </ProductShell>
  );
}
