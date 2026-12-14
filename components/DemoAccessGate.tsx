"use client";

import { FormEvent, ReactNode, useEffect, useState } from "react";

class SessionError extends Error {
  constructor(public code: string) {
    super(code);
  }
}

async function ensureDemoSession() {
  const check = () =>
    fetch("/api/demo/session", { cache: "no-store", credentials: "same-origin" });
  const existing = await check();
  if (existing.ok) return;
  if (existing.status !== 401) throw new SessionError("SESSION_UNAVAILABLE");

  const created = await fetch("/api/demo/session", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: "{}",
    cache: "no-store",
    credentials: "same-origin",
  });
  if (!created.ok) {
    const payload = await created.json().catch(() => ({}));
    throw new SessionError(payload.error || "SESSION_UNAVAILABLE");
  }
  // Retry reads only. A second POST would create another workspace.
  for (const delay of [0, 350, 1000]) {
    if (delay) await new Promise(resolve => setTimeout(resolve, delay));
    const confirmed = await check().catch(() => null);
    if (confirmed?.ok) return;
    if (confirmed?.status === 403) break;
  }
  throw new SessionError("SESSION_UNAVAILABLE");
}

let bootstrap: Promise<void> | undefined;

export function DemoAccessGate({ children }: { children: ReactNode }) {
  const [ready, setReady] = useState(false);
  const [busy, setBusy] = useState(true);
  const [code, setCode] = useState("");
  function finish() {
    setReady(true);
    setBusy(false);
  }

  function fail(error: unknown) {
    setCode(error instanceof SessionError ? error.code : "SESSION_UNAVAILABLE");
    setBusy(false);
  }

  useEffect(() => {
    let active = true;
    bootstrap ??= ensureDemoSession().finally(() => { bootstrap = undefined; });
    bootstrap.then(
      () => { if (active) finish(); },
      (error: unknown) => { if (active) fail(error); },
    );
    return () => { active = false; };
  }, []);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    setBusy(true);
    try {
      await ensureDemoSession();
      finish();
    } catch (error) {
      fail(error);
    }
  }

  if (ready) return <>{children}</>;

  const message = "Allopal couldn’t open your workspace. Check that cookies are allowed and try again.";

  return (
    <main className="flex min-h-screen items-center justify-center bg-slate-950 px-6 text-white">
      <form onSubmit={submit} className="w-full max-w-md rounded-2xl border border-white/10 bg-white/[0.04] p-6">
        <h1 className="text-xl font-semibold">Allopal</h1>
        <p id="demo-access-message" role="status" className="mt-2 text-sm leading-6 text-slate-300">
          {busy ? "Connecting to your workspace…" : message}
        </p>
        {code && (
          <button type="submit" disabled={busy} className="mt-5 rounded-xl bg-blue-700 px-4 py-2.5 text-sm font-semibold text-white hover:bg-blue-600 disabled:opacity-60">
            Try again
          </button>
        )}
      </form>
    </main>
  );
}
