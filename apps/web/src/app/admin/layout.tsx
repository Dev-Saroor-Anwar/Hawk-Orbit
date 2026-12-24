import type { Metadata } from "next";

import { fontVariables } from "@/lib/fonts";
import { siteUrl } from "@/lib/seo";

import "../globals.css";

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl),
  title: { default: "Admin", template: "%s | Hawk Orbit Admin" },
  robots: { index: false, follow: false },
};

/** The admin panel has its own root layout, separate from the public website's languages. */
export default function AdminRootLayout({ children }: LayoutProps<"/admin">) {
  return (
    <html lang="en" className={`${fontVariables} h-full antialiased`}>
      <body className="flex min-h-full flex-col font-sans">
        <div className="flex min-h-full flex-1 flex-col bg-sky-50">{children}</div>
      </body>
    </html>
  );
}
