"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { ConnectButton } from "./ConnectButton";

const links = [
  { href: "/", label: "Swap" },
  { href: "/history", label: "History" },
  { href: "/solver", label: "Solver" },
];

export function NavLinks() {
  const pathname = usePathname();

  return (
    <div className="flex items-center gap-2">
      <div className="flex items-center gap-1 mr-4">
        {links.map(({ href, label }) => {
          const isActive =
            href === "/" ? pathname === "/" : pathname.startsWith(href);
          return (
            <Link
              key={href}
              href={href}
              className={`px-3 py-1.5 rounded-lg text-sm font-medium transition-all duration-200 ${
                isActive
                  ? "text-white bg-white/10"
                  : "text-slate-400 hover:text-white hover:bg-white/5"
              }`}
            >
              {label}
            </Link>
          );
        })}
      </div>
      <ConnectButton />
    </div>
  );
}
