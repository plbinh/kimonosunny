"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const LINKS = [
  { href: "/admin", label: "Hôm nay" },
  { href: "/admin/calendar", label: "Lịch tháng" },
  { href: "/admin/availability", label: "Sức chứa" },
  { href: "/admin/kimonos", label: "Kimono" },
  { href: "/admin/reports", label: "Báo cáo", owner: true },
  { href: "/admin/payments", label: "Thanh toán", owner: true },
  { href: "/admin/bookings/new", label: "+ Tạo lịch hẹn" },
];

/** Reports and payments are for the owner, so staff do not see those links. */
export function AdminNav({ owner }: { owner: boolean }) {
  const pathname = usePathname();
  const active = (href: string) =>
    href === "/admin" ? pathname === "/admin" || /^\/admin\/bookings\/(?!new)/.test(pathname) : pathname.startsWith(href);
  return (
    <nav aria-label="Quản trị" className="no-scrollbar -mx-4 flex gap-1 overflow-x-auto px-4 md:mx-0 md:px-0">
      {LINKS.filter((link) => owner || !link.owner).map((link) => (
        <Link
          key={link.href}
          href={link.href}
          aria-current={active(link.href) ? "page" : undefined}
          className="shrink-0 rounded-full px-4 py-2 text-sm font-medium text-ink-soft transition-colors hover:bg-paper-2 hover:text-ink aria-[current=page]:bg-ink aria-[current=page]:text-paper"
        >
          {link.label}
        </Link>
      ))}
    </nav>
  );
}
