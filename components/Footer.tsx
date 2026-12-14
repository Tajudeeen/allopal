"use client";
import { useState } from "react";
import { RotateCcw, ShieldCheck } from "lucide-react";
import Link from "next/link";

export function Footer() {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  async function reset() {
    if (
      !window.confirm(
        "Reset this demo? Your spending rules and activity in this workspace will be cleared.",
      )
    )
      return;
    setBusy(true);
    try {
      const response = await fetch("/api/demo/reset", { method: "POST" });
      if (!response.ok)
        throw new Error(
          (await response.json()).message ||
            "Could not reset the demo. Check for pending payments.",
        );
      window.location.assign("/");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Reset failed.");
      setBusy(false);
    }
  }
  return (
    <footer className="wrap">
      <div className="row">
        <ShieldCheck size={16} />
        Isolated demo workspace
      </div>
      <div className="row flex-wrap">
        <Link href="/judge">Demo guide</Link>
        <a href="https://github.com/Tajudeeen/allopal">GitHub</a>
        <button className="row" onClick={reset} disabled={busy}>
          <RotateCcw size={14} />
          {busy ? "Resetting…" : "Reset demo"}
        </button>
      </div>
      {error && <p role="alert">{error}</p>}
    </footer>
  );
}
