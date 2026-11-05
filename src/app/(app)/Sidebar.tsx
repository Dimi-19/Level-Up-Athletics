"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import { Menu, X, LogOut, Zap } from "lucide-react";
import { NAV_SECTIONS, type NavItem } from "@/lib/nav";
import { signOut } from "./actions";

function NavLink({ item, active, onClick }: { item: NavItem; active: boolean; onClick?: () => void }) {
  const Icon = item.icon;
  return (
    <Link
      href={item.href}
      onClick={onClick}
      className={`group relative flex items-center gap-3 rounded-xl px-3 py-2 text-sm transition-all duration-150 ${
        active ? "bg-emerald-500/10 font-medium text-emerald-400" : "text-zinc-400 hover:bg-white/[0.05] hover:text-white"
      }`}
    >
      {active && <span className="absolute left-0 top-1/2 h-4 w-0.5 -translate-y-1/2 rounded-full bg-emerald-400" />}
      <Icon className={`h-[18px] w-[18px] shrink-0 transition-transform ${active ? "" : "group-hover:scale-110"}`} />
      <span className="truncate">{item.label}</span>
    </Link>
  );
}

function Logo() {
  return (
    <Link href="/home" className="flex items-center gap-2 font-bold text-white">
      <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-gradient-to-br from-emerald-400 to-emerald-600 shadow-[0_2px_12px_-2px_rgba(16,185,129,0.6)]">
        <Zap className="h-4 w-4 text-black" fill="black" />
      </span>
      <span className="text-[15px] leading-tight">
        Level Up <span className="text-emerald-400">Athletics</span>
      </span>
    </Link>
  );
}

export function Sidebar() {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);

  const isActive = (href: string) => pathname === href || pathname?.startsWith(`${href}/`);

  return (
    <>
      <div className="flex items-center justify-between border-b border-white/5 bg-zinc-950/80 px-4 py-3 backdrop-blur sm:hidden">
        <Logo />
        <button
          type="button"
          onClick={() => setOpen((v) => !v)}
          className="rounded-lg border border-white/10 p-2 text-zinc-300 transition hover:border-white/20"
          aria-label="Toggle menu"
        >
          {open ? <X className="h-4 w-4" /> : <Menu className="h-4 w-4" />}
        </button>
      </div>

      {open && (
        <nav className="animate-fade-in flex flex-col gap-1 border-b border-white/5 bg-zinc-950/95 px-2 py-3 backdrop-blur sm:hidden">
          {NAV_SECTIONS.map((section) => (
            <div key={section.title} className="mb-1">
              <p className="px-3 pb-1 pt-2 text-[10px] font-semibold uppercase tracking-wider text-zinc-600">
                {section.title}
              </p>
              {section.items.map((item) => (
                <NavLink key={item.href} item={item} active={isActive(item.href)} onClick={() => setOpen(false)} />
              ))}
            </div>
          ))}
          <form action={signOut} className="px-3 pt-2">
            <button type="submit" className="flex items-center gap-2 text-sm text-zinc-500 hover:text-white">
              <LogOut className="h-4 w-4" /> Log out
            </button>
          </form>
        </nav>
      )}

      <aside className="hidden w-60 shrink-0 border-r border-white/5 bg-zinc-950/60 sm:flex sm:flex-col">
        <div className="px-4 py-5">
          <Logo />
        </div>
        <nav className="flex flex-1 flex-col gap-4 overflow-y-auto px-3 pb-4">
          {NAV_SECTIONS.map((section) => (
            <div key={section.title}>
              <p className="px-3 pb-1 text-[10px] font-semibold uppercase tracking-wider text-zinc-600">
                {section.title}
              </p>
              <div className="flex flex-col gap-0.5">
                {section.items.map((item) => (
                  <NavLink key={item.href} item={item} active={isActive(item.href)} />
                ))}
              </div>
            </div>
          ))}
        </nav>
      </aside>
    </>
  );
}
