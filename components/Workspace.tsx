import Link from "next/link";
import {
  CalendarDays,
  Store,
  Shapes,
  ArrowUpRight,
  BookOpen,
  Headphones,
  PenTool,
  ShoppingBag,
} from "lucide-react";
import type { useAllopalRuntime } from "@/hooks/useAllopalRuntime";

type Data = ReturnType<typeof useAllopalRuntime>;
export const money = (value: number) =>
  new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" }).format(
    value / 100,
  );
export const examples = [
  {
    id: "notebook",
    title: "Notebook bundle",
    task: "Find the notebook bundle under $20",
    icon: BookOpen,
    cart: "cart-case-a",
  },
  {
    id: "headset",
    title: "Gaming headset",
    task: "Buy me a gaming headset",
    icon: Headphones,
    cart: "cart-case-b",
  },
  {
    id: "pens",
    title: "Compare pen prices",
    task: "Find the cheapest black pen pack under $5",
    icon: PenTool,
    cart: "cart-case-h",
  },
];
export function ItemIcon({ name }: { name: string }) {
  const item = examples.find((x) =>
    name.toLowerCase().includes(x.id === "pens" ? "pen" : x.id),
  );
  const Icon = item?.icon || ShoppingBag;
  return (
    <span className={"tile " + (item?.id || "")}>
      <Icon size={21} />
    </span>
  );
}
export function Rules({
  mandate: m,
  hideLink,
}: Pick<Data, "mandate"> & { hideLink?: boolean }) {
  return (
    <section className="panel rules">
      <div className="between">
        <h2>Spending rules</h2>
        {!hideLink && (
          <Link className="accent row" href="/mandate">
            Manage <ArrowUpRight size={16} />
          </Link>
        )}
      </div>
      {m ? (
        <dl>
          <div>
            <Store />
            <dt>Allowed stores</dt>
            <dd>{m.allowedMerchants.join(", ") || "None"}</dd>
          </div>
          <div>
            <Shapes />
            <dt>Categories</dt>
            <dd>{m.allowedCategories.join(", ") || "None"}</dd>
          </div>
          <div>
            <CalendarDays />
            <dt>Valid until</dt>
            <dd>
              {new Date(m.validUntil).toLocaleDateString("en-US", {
                month: "long",
                day: "numeric",
                year: "numeric",
              })}
            </dd>
          </div>
        </dl>
      ) : (
        <p className="muted">Waiting for your spending rules…</p>
      )}
    </section>
  );
}
export function ruleStatus(m: Data["mandate"]) {
  if (!m || m.status !== "ACTIVE") return m?.status;
  if (Date.parse(m.validUntil) <= Date.now()) return "EXPIRED";
  return Date.parse(m.validFrom) > Date.now() ? "SCHEDULED" : "ACTIVE";
}
export function Budget({ mandate: m }: Pick<Data, "mandate">) {
  const status = ruleStatus(m);
  const remaining = m ? m.weeklyLimit - m.spentAmount : 0;
  return (
    <section className="balance">
      <svg
        className="wave"
        viewBox="0 0 560 300"
        preserveAspectRatio="none"
        aria-hidden="true"
      >
        {Array.from({ length: 40 }, (_, i) => (
          <path
            key={i}
            d={`M 30 ${350 + i * 3} C ${275 + i * 5} ${360 - i * 7}, ${410 - i * 3} ${-10 + i * 6}, 620 ${5 + i * 4}`}
            fill="none"
            stroke="white"
            strokeOpacity=".23"
            strokeWidth="1.1"
          />
        ))}
      </svg>
      <div className="between">
        <h2>{m?.name || "Your budget"}</h2>
        {status && (
          <span className="flag" data-state={status}>
            {status.toLowerCase()}
          </span>
        )}
      </div>
      <div>
        <p>{status === "ACTIVE" ? "Available to spend" : "Unused budget"}</p>
        <div className="amount">
          {m ? money(remaining) : "—"} <small>USD</small>
        </div>
      </div>
      {m && (
        <div>
          <div className="meter">
            <div
              style={{
                width:
                  Math.min(
                    100,
                    (100 * m.spentAmount) / Math.max(1, m.weeklyLimit),
                  ) + "%",
              }}
            />
          </div>
          <div className="between">
            <span>{money(m.spentAmount)} used or held</span>
            <span>{money(m.weeklyLimit)} limit</span>
          </div>
        </div>
      )}
    </section>
  );
}
export function Mode({ data }: { data: Data }) {
  if (!data.mandate) return null;
  return (
    <span
      className="mode"
      title={data.checkoutUnavailable || "Sandbox funds only"}
    >
      {data.paypalConfigured ? "PayPal Sandbox" : "Preview only"}
    </span>
  );
}
