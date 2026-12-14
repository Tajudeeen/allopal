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
  if (!(await check()).ok) throw new SessionError("COOKIE_UNAVAILABLE");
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

  const messages: Record<string, string> = {
    COOKIE_UNAVAILABLE: "Allow cookies for this site, then try again.",
  };
  const message = messages[code] || "Allopal couldn’t open your workspace. Try again in a moment.";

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
