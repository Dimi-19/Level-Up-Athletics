import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, Users } from "lucide-react";
import { requireUser } from "@/lib/auth";
import { TeamTabs } from "./TeamTabs";

export default async function TeamLayout({
  children,
  params,
}: {
  children: React.ReactNode;
  params: Promise<{ teamId: string }>;
}) {
  const { teamId } = await params;
  const { supabase } = await requireUser();

  const { data: team } = await supabase.from("teams").select("*").eq("id", teamId).single();
  if (!team) notFound();

  return (
    <div className="space-y-6">
      <div>
        <Link href="/community" className="inline-flex items-center gap-1 text-sm text-zinc-400 hover:text-white">
          <ArrowLeft className="h-3.5 w-3.5" /> Community
        </Link>
        <div className="mt-2 flex flex-wrap items-center justify-between gap-2">
          <h1 className="flex items-center gap-2 text-2xl font-bold text-white">
            <Users className="h-6 w-6 text-blue-400" /> {team.name}
          </h1>
          <span className="pill">
            Invite code: <span className="font-mono font-semibold text-emerald-400">{team.invite_code}</span>
          </span>
        </div>
        {team.sport && <p className="mt-1 text-sm text-zinc-400">{team.sport}</p>}
      </div>

      <TeamTabs teamId={teamId} />

      {children}
    </div>
  );
}
