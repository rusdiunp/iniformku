"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const items = [
  { href: "/dashboard", label: "Forms", match: (p: string) => p === "/dashboard" || p.startsWith("/dashboard/forms") },
  { href: "/dashboard/links", label: "Links", match: (p: string) => p.startsWith("/dashboard/links") },
  { href: "/dashboard/domains", label: "Domains", match: (p: string) => p.startsWith("/dashboard/domains") },
];

export function NavLinks() {
  const pathname = usePathname();
  return (
    <nav className="flex gap-1">
      {items.map((i) => (
        <Link
          key={i.href}
          href={i.href}
          className={`rounded-md px-3 py-1.5 text-sm font-medium ${
            i.match(pathname) ? "bg-brand-50 text-brand-700" : "text-slate-600 hover:bg-slate-100"
          }`}
        >
          {i.label}
        </Link>
      ))}
    </nav>
  );
}
