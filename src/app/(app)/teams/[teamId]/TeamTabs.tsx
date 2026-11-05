"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

export function TeamTabs({ teamId }: { teamId: string }) {
  const pathname = usePathname();
  const tabs = [
    { href: `/teams/${teamId}`, label: "Roster" },
    { href: `/teams/${teamId}/schedule`, label: "Schedule" },
    { href: `/teams/${teamId}/workouts`, label: "Workouts" },
  ];

  return (
    <nav className="flex gap-1 border-b border-white/5 text-sm">
      {tabs.map((tab) => {
        const active = pathname === tab.href;
        return (
          <Link
            key={tab.href}
            href={tab.href}
            className={`relative px-3 pb-3 transition-colors ${active ? "font-medium text-emerald-400" : "text-zinc-400 hover:text-white"}`}
          >
            {tab.label}
            {active && <span className="absolute inset-x-0 -bottom-px h-0.5 rounded-full bg-emerald-400" />}
          </Link>
        );
      })}
    </nav>
  );
}
