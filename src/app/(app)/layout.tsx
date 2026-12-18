import { redirect } from "next/navigation";
import { LogOut } from "lucide-react";
import { requireUser } from "@/lib/auth";
import { signOut } from "./actions";
import { Sidebar } from "./Sidebar";
import { AssistantWidget } from "./assistant/AssistantWidget";

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const { profile } = await requireUser();

  if (!profile?.onboarding_completed) {
    redirect("/onboarding");
  }

  const initials = (profile?.full_name ?? "?")
    .split(" ")
    .map((p) => p[0])
    .slice(0, 2)
    .join("")
    .toUpperCase();

  return (
    <div className="flex min-h-screen">
      <Sidebar />
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="hidden items-center justify-end gap-4 border-b border-white/5 bg-zinc-950/40 px-6 py-3 backdrop-blur sm:flex">
          <div className="flex items-center gap-2.5">
            <span className="flex h-8 w-8 items-center justify-center rounded-full bg-gradient-to-br from-emerald-500/30 to-emerald-700/30 text-xs font-semibold text-emerald-300 ring-1 ring-emerald-500/20">
              {initials}
            </span>
            <span className="text-sm text-zinc-300">{profile?.full_name}</span>
          </div>
          <form action={signOut}>
            <button
              type="submit"
              className="btn-ghost !px-3 !py-1.5 text-xs"
            >
              <LogOut className="h-3.5 w-3.5" /> Log out
            </button>
          </form>
        </header>
        <main className="mx-auto w-full max-w-5xl flex-1 px-4 py-8 sm:px-8">{children}</main>
      </div>
      <AssistantWidget />
    </div>
  );
}
