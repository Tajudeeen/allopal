import "@fontsource-variable/inter/index.css";
import { DemoAccessGate } from "@/components/DemoAccessGate";
import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Allopal | Spending Authorization Layer for PayPal Agentic Commerce",
  description:
    "Set spending rules and preview purchases before PayPal checkout.",
  icons: {
    icon: "/mark.svg",
    shortcut: "/mark.svg",
    apple: "/logo.png",
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" suppressHydrationWarning>
      <body>
        <script
          dangerouslySetInnerHTML={{
            __html: `try{document.documentElement.dataset.theme=localStorage.getItem("allopal-theme")||"light"}catch{}`,
          }}
        />
        <DemoAccessGate>{children}</DemoAccessGate>
      </body>
    </html>
  );
}
