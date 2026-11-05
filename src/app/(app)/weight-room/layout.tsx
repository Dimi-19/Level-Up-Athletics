"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Dumbbell } from "lucide-react";

const TABS = [
  { href: "/weight-room", label: "Overview" },
  { href: "/weight-room/muscles", label: "Muscles" },
  { href: "/weight-room/progress", label: "Progress" },
];

export default function WeightRoomLayout({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();

  return (
    <div className="space-y-6">
      <div>
        <h1 className="flex items-center gap-2 text-2xl font-bold text-white">
          <Dumbbell className="h-6 w-6 text-emerald-400" /> Weight Room
        </h1>
        <p className="mt-1 text-sm text-zinc-400">Templates, live logging, muscle rank, and body tracking.</p>
      </div>
      <nav className="flex gap-1 border-b border-white/5 text-sm">
        {TABS.map((tab) => {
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
      {children}
    </div>
  );
}
