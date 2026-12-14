"use client";
import Link from "next/link";
import {
  ArrowRight,
  ArrowUpRight,
  ChevronRight,
  History,
  Plus,
  ShieldCheck,
} from "lucide-react";
import { ProductShell } from "@/components/ProductShell";
import {
  Budget,
  Rules,
  Mode,
  ItemIcon,
  examples,
  money,
} from "@/components/Workspace";
import { useAllopalRuntime } from "@/hooks/useAllopalRuntime";

export default function Home() {
  const data = useAllopalRuntime();
  const { mandate, carts, decisions, notice } = data;
  return (
    <ProductShell>
      <div className="titlebar">
        <div>
          <div className="row">
            <h1>Overview</h1>
            <Mode data={data} />
          </div>
          <p className="muted">
            Manage what your shopping agent can buy with PayPal.
          </p>
        </div>
        <Link href="/console" className="selo-button selo-button-primary">
          <Plus size={18} /> New request
        </Link>
      </div>
      {notice && (
        <p role="status" className="note">
          {notice}
        </p>
      )}
      <div className="dashboard">
        <Budget mandate={mandate} />
        <Rules mandate={mandate} />
        <section className="panel">
          <div className="between">
            <h2>Recent activity</h2>
            <Link className="accent row" href="/ledger">
              View all <ArrowUpRight size={16} />
            </Link>
          </div>
          {!decisions.length ? (
            <div className="empty">
              <span className="tile">
                <History />
              </span>
              <h3>No requests yet</h3>
              <p className="muted">Previews and payments will appear here.</p>
              <Link className="accent row" href="/console">
                Preview a purchase <ArrowRight size={16} />
              </Link>
            </div>
          ) : (
            decisions.slice(0, 4).map((d) => {
              const name =
                carts.find((c) => c.id === d.cartId)?.items[0]?.product.name ||
                d.category;
              return (
                <Link key={d.id} className="offer" href="/ledger">
                  <ItemIcon name={name} />
                  <div>
                    <strong>{name}</strong>
                    <small>
                      {d.merchant} ·{" "}
                      {new Date(d.createdAt).toLocaleDateString()}
                    </small>
                  </div>
                  <div className="text-right">
                    <strong>{money(d.amount)}</strong>
                    <small className={d.status === "DENIED" ? "bad" : ""}>
                      {d.paymentStatus?.replaceAll("_", " ").toLowerCase() ||
                        (d.status === "DENIED" ? "Blocked" : "Allowed preview")}
                    </small>
                  </div>
                </Link>
              );
            })
          )}
        </section>
        <section className="panel">
          <div className="between">
            <h2>Try a purchase</h2>
            <ShieldCheck size={20} className="muted" />
          </div>
          <p className="muted">Check your rules without spending money.</p>
          {examples.map(({ id, title, cart }) => {
            const offer = carts.find((c) => c.id === cart);
            return (
              <Link key={id} href={"/console?example=" + id} className="offer">
                <ItemIcon name={title} />
                <div>
                  <strong>{title}</strong>
                  <small>
                    {id === "pens" ? "Compare three stores" : offer?.merchant}
                  </small>
                </div>
                <strong>
                  {offer &&
                    (id === "pens" ? "From " : "") + money(offer.totalAmount)}
                </strong>
                <ChevronRight size={16} />
              </Link>
            );
          })}
        </section>
      </div>
    </ProductShell>
  );
}
