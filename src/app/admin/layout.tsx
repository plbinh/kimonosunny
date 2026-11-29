import type { Metadata } from "next";
import { Be_Vietnam_Pro } from "next/font/google";
import Link from "next/link";

import { AdminNav } from "@/components/admin/AdminNav";
import { NoAccess } from "@/components/admin/ui";
import { currentAdmin } from "@/lib/admin/session";
import "../globals.css";

const sans = Be_Vietnam_Pro({ variable: "--font-admin", subsets: ["latin", "vietnamese"], weight: ["400", "500", "600", "700"] });

export const metadata: Metadata = {
  title: "Quản trị — Sunny Kimono",
  robots: { index: false, follow: false },
};

/** The admin is its own root layout: Vietnamese, no animations, behind Cloudflare Access. */
export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const user = await currentAdmin();
  return (
    <html lang="vi" className={sans.variable}>
      <body className="min-h-screen bg-paper text-ink" style={{ fontFamily: "var(--font-admin), system-ui, sans-serif" }}>
        {user ? (
          <>
            <header className="sticky top-0 z-30 border-b border-line bg-paper/90 backdrop-blur">
              <div className="mx-auto flex max-w-6xl flex-col gap-3 px-4 py-3 md:flex-row md:items-center md:justify-between md:px-8">
                <div className="flex items-center justify-between gap-4">
                  <Link href="/admin" className="shrink-0 text-lg font-bold tracking-tight whitespace-nowrap">
                    Sunny <span className="font-normal text-ink-soft">· Quản trị</span>
                  </Link>
                  <p className="text-right text-xs text-ink-soft md:hidden">
                    {user.email} · {user.role === "owner" ? "Chủ tiệm" : "Nhân viên"}
                  </p>
                </div>
                <AdminNav owner={user.role === "owner"} />
                <p className="hidden text-right text-xs text-ink-soft md:block">
                  {user.email}
                  <br />
                  {user.role === "owner" ? "Chủ tiệm" : "Nhân viên"}
                </p>
              </div>
            </header>
            <main className="mx-auto max-w-6xl px-4 py-6 md:px-8 md:py-8">{children}</main>
          </>
        ) : (
          <NoAccess />
        )}
      </body>
    </html>
  );
}
