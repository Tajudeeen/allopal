import type { ReactNode } from "react";
import { Navbar } from "./Navbar";
import { Footer } from "./Footer";

export function ProductShell({
  children,
  className = "",
}: {
  children: ReactNode;
  className?: string;
}) {
  return (
    <div className={"selo-page " + className}>
      <a href="#workspace" className="sr-only focus:not-sr-only">
        Skip navigation
      </a>
      <Navbar />
      <main id="workspace" className="wrap">
        {children}
      </main>
      <Footer />
    </div>
  );
}
