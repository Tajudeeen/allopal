"use client";
import { useState } from "react";
import Link from "next/link";
import { Download, RefreshCw, History } from "lucide-react";
import { ProductShell } from "@/components/ProductShell";
import { ItemIcon, money } from "@/components/Workspace";
import { useAllopalRuntime } from "@/hooks/useAllopalRuntime";

export default function Activity() {
  const { decisions, transactions, carts, notice, setNotice, loadState } =
    useAllopalRuntime();
  const [filter, select] = useState("All");
  const [busy, setBusy] = useState(false);
  const entries = decisions.filter(
    (d) =>
      filter === "All" ||
      (filter === "Blocked"
        ? d.status === "DENIED"
        : filter === "Payments"
          ? !!d.paymentStatus
          : d.status === "ALLOWED" && !d.paymentStatus),
  );
  return (
    <ProductShell>
      <div className="titlebar">
        <div>
          <h1>Activity</h1>
          <p className="muted">
            Open a request to see why it passed or stopped. Previews are never
            charges.
          </p>
        </div>
        <div className="row flex-wrap">
          <button
            className="selo-button selo-button-secondary"
            disabled={busy}
            onClick={async () => {
              setBusy(true);
              setNotice(null);
              try {
                await loadState();
              } catch {
                setNotice("Could not refresh activity.");
              } finally {
                setBusy(false);
              }
            }}
          >
            <RefreshCw size={16} className={busy ? "animate-spin" : ""} />
            Refresh
          </button>
          <a
            download
            className="selo-button selo-button-secondary"
            href="/api/evidence"
          >
            <Download size={16} />
            Export records
          </a>
        </div>
      </div>
      {notice && (
        <p role="status" className="note">
          {notice}
        </p>
      )}
      <section className="panel">
        <div className="between flex-wrap">
          <h2>Recent requests</h2>
          <Link href="/insights" className="accent">
            Spending insights →
          </Link>
        </div>
        <div className="chips">
          {["All", "Previews", "Blocked", "Payments"].map((f) => (
            <button
              key={f}
              aria-pressed={filter === f}
              onClick={() => select(f)}
            >
              {f}
            </button>
          ))}
        </div>
        {entries.length === 0 && (
          <div className="empty">
            <History />
            <h3>No matching activity</h3>
            <Link href="/console" className="accent">
              Preview a purchase →
            </Link>
          </div>
        )}
        {entries.map((d) => {
          const name =
            carts.find((c) => c.id === d.cartId)?.items[0]?.product.name ||
            d.category;
          const payment = transactions.find((t) => t.decisionId === d.id);
          return (
            <details key={d.id} className="activity">
              <summary className="offer">
                <ItemIcon name={name} />
                <div>
                  <strong>{name}</strong>
                  <small>
                    {d.merchant} · {new Date(d.createdAt).toLocaleString()}
                  </small>
                </div>
                <div className="text-right">
                  <strong>{money(d.amount)}</strong>
                  <small className={d.status === "DENIED" ? "bad" : ""}>
                    {d.paymentStatus?.replaceAll("_", " ").toLowerCase() ||
                      (d.status === "DENIED" ? "Blocked" : "Allowed preview")}
                  </small>
                </div>
              </summary>
              <div className="note">
                <p>{d.reason}</p>
                <p>Category · {d.category}</p>
                <p>Decision · {d.id}</p>
                <p>
                  {d.paypalCalled
                    ? "PayPal contacted"
                    : "No PayPal call recorded"}
                </p>
                {d.paypalOrderId && <p>Order · {d.paypalOrderId}</p>}
                {d.paypalCaptureId && <p>Capture · {d.paypalCaptureId}</p>}
                {payment &&
                  ["CREATED", "PENDING_APPROVAL"].includes(payment.status) &&
                  payment.orderId && (
                    <Link
                      className="accent"
                      href={
                        "/console?order=" + encodeURIComponent(payment.orderId)
                      }
                    >
                      Check payment status →
                    </Link>
                  )}
              </div>
            </details>
          );
        })}
        <p className="muted text-xs mt-5">
          Showing {entries.length} of the latest {decisions.length} requests ·
          Up to 100 records
        </p>
      </section>
      {transactions.length > 0 && (
        <section className="panel mt-5">
          <h2>PayPal payments</h2>
          {transactions.map((t) => (
            <details className="receipt" key={t.id}>
              <summary>
                {money(t.amount)} ·{" "}
                {t.status.replaceAll("_", " ").toLowerCase()} ·{" "}
                {new Date(t.createdAt).toLocaleDateString()}
              </summary>
              <p>Order · {t.orderId || "Not yet confirmed"}</p>
              <p>Capture · {t.captureId || "None recorded"}</p>
              <p>Rules · {t.mandateId}</p>
            </details>
          ))}
        </section>
      )}
    </ProductShell>
  );
}
