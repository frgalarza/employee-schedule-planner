"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { ClipboardCheck, UploadCloud, BarChart3 } from "lucide-react";

const NAV_ITEMS = [
  { href: "/", label: "Hoy", icon: ClipboardCheck },
  { href: "/upload", label: "Cargar", icon: UploadCloud },
  { href: "/monthly", label: "Mensual", icon: BarChart3 },
];

export function BottomNav() {
  const pathname = usePathname();

  if (pathname === "/login") return null;

  return (
    <nav
      aria-label="Navegación principal"
      className="fixed bottom-0 inset-x-0 z-40 bg-(--surface-card)/95 backdrop-blur-md shadow-nav pb-[env(safe-area-inset-bottom)]"
    >
      <div className="max-w-2xl mx-auto px-4 h-16 grid grid-cols-3 items-center gap-1">
        {NAV_ITEMS.map(({ href, label, icon: Icon }) => {
          const isActive =
            href === "/" ? pathname === "/" : pathname.startsWith(href);

          return (
            <Link
              key={href}
              href={href}
              className={`flex flex-col items-center justify-center gap-1 py-1.5 rounded-xl transition-[background-color,color,transform] duration-150 active:scale-[0.97] ${
                isActive
                  ? "text-(--peya-pink) bg-(--peya-pink-soft)/75"
                  : "text-(--ink-tertiary) hover:text-(--ink-obsidian)"
              }`}
            >
              <Icon className="w-5 h-5" strokeWidth={isActive ? 2.4 : 1.9} />
              <span
                className={`text-[11px] leading-none tracking-tight ${
                  isActive ? "font-semibold" : "font-medium"
                }`}
              >
                {label}
              </span>
            </Link>
          );
        })}
      </div>
    </nav>
  );
}