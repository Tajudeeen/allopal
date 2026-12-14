"use client";
import { useState } from "react";
import { Menu, X, Sun, Moon, CircleHelp } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";

const links = [
  ["/", "Overview"],
  ["/console", "Shop"],
  ["/mandate", "Spending rules"],
  ["/ledger", "Activity"],
  ["/insights", "Insights"],
  ["/policy", "Rule checks"],
];

export function Navbar() {
  const path = usePathname();
  const [open, setOpen] = useState(false);
  function toggleTheme() {
    const root = document.documentElement;
    const theme = root.dataset.theme === "dark" ? "light" : "dark";
    root.dataset.theme = theme;
    try {
      localStorage.setItem("allopal-theme", theme);
    } catch {}
  }
  return (
    <header
      className="mast"
      onKeyDown={(e) => {
        if (e.key === "Escape") setOpen(false);
      }}
    >
      <div className="wrap mastrow">
        <Link className="wordmark" href="/" aria-label="Allopal overview">
          <svg width="36" height="36" viewBox="0 0 36 36" aria-hidden="true">
            <rect width="36" height="36" rx="11" fill="#305BF5" />
            <path d="M6 27 15 9q3-5 6 0l9 18h-6L18 14l-6 13Z" fill="white" />
            <circle cx="18" cy="24.5" r="3" fill="#a2f3e3" />
          </svg>
          Allopal
        </Link>
        <nav id="links" aria-label="Workspace" data-open={open}>
          {links.map(([href, title]) => (
            <Link
              key={href}
              href={href}
              onClick={() => setOpen(false)}
              aria-current={path === href ? "page" : undefined}
            >
              {title}
            </Link>
          ))}
        </nav>
        <div className="row tools">
          <Link href="/judge" aria-label="Demo guide" title="Demo guide">
            <CircleHelp />
          </Link>
          <button
            aria-label="Switch color theme"
            title="Switch color theme"
            onClick={toggleTheme}
          >
            <Moon className="night" />
            <Sun className="day" />
          </button>
          <button
            className="menu"
            aria-label="Toggle navigation"
            aria-expanded={open}
            aria-controls="links"
            onClick={() => setOpen(!open)}
          >
            {open ? <X /> : <Menu />}
          </button>
        </div>
      </div>
    </header>
  );
}
