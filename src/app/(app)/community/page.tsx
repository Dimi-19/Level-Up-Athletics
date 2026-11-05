import Link from "next/link";
import { Users, UserPlus, Shield } from "lucide-react";
import { requireUser } from "@/lib/auth";
import { getMyTeams } from "@/lib/queries";
import { EmptyState } from "@/components/ui/EmptyState";
import { createTeam, joinTeam } from "../actions";

export default async function CommunityPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string }>;
}) {
  const { supabase, user } = await requireUser();
  const teams = await getMyTeams(supabase, user.id);
  const params = await searchParams;

  return (
    <div className="space-y-10">
      <div>
        <h1 className="flex items-center gap-2 text-2xl font-bold text-white">
          <Users className="h-6 w-6 text-blue-400" /> Community
        </h1>
        <p className="mt-1 text-sm text-zinc-400">Your teams, roster, and shared schedule.</p>
      </div>

      {params.error && (
        <p className="rounded-lg border border-red-900/50 bg-red-950/50 px-3 py-2 text-sm text-red-300">{params.error}</p>
      )}

      {teams.length > 0 ? (
        <div>
          <h2 className="mb-3 font-semibold text-white">Your teams</h2>
          <ul className="grid gap-3 sm:grid-cols-2">
            {teams.map((team) => (
              <li key={team.id}>
                <Link
                  href={`/teams/${team.id}`}
                  className="block card-interactive"
                >
                  <div className="flex items-center justify-between">
                    <span className="font-medium text-white">{team.name}</span>
                    <span className="rounded bg-zinc-800 px-2 py-0.5 text-xs uppercase text-zinc-400">
                      {team.role}
                    </span>
                  </div>
                  {team.sport && <p className="mt-1 text-sm text-zinc-400">{team.sport}</p>}
                </Link>
              </li>
            ))}
          </ul>
        </div>
      ) : (
        <EmptyState icon={Shield} title="No teams yet" description="Create one or join with an invite code below." />
      )}

      <div className="grid gap-6 sm:grid-cols-2">
        <div className="card !p-5">
          <h2 className="section-title">
            <Shield className="h-4 w-4 text-zinc-500" /> Create a team
          </h2>
          <p className="mt-1 text-sm text-zinc-400">
            You&apos;ll become the team&apos;s coach and get an invite code to share.
          </p>
          <form action={createTeam} className="mt-4 space-y-3">
            <div>
              <label htmlFor="name" className="block text-sm font-medium text-zinc-300">
                Team name
              </label>
              <input
                id="name"
                name="name"
                type="text"
                required
                className="input-field mt-1 w-full"
              />
            </div>
            <div>
              <label htmlFor="sport" className="block text-sm font-medium text-zinc-300">
                Sport (optional)
              </label>
              <input
                id="sport"
                name="sport"
                type="text"
                className="input-field mt-1 w-full"
              />
            </div>
            <button type="submit" className="btn-primary w-full">
              Create team
            </button>
          </form>
        </div>

        <div className="card !p-5">
          <h2 className="section-title">
            <UserPlus className="h-4 w-4 text-zinc-500" /> Join a team
          </h2>
          <p className="mt-1 text-sm text-zinc-400">Ask your coach or captain for the team&apos;s invite code.</p>
          <form action={joinTeam} className="mt-4 space-y-3">
            <div>
              <label htmlFor="inviteCode" className="block text-sm font-medium text-zinc-300">
                Invite code
              </label>
              <input
                id="inviteCode"
                name="inviteCode"
                type="text"
                required
                placeholder="ABC123"
                className="input-field mt-1 w-full uppercase"
              />
            </div>
            <button type="submit" className="btn-secondary w-full">
              Join team
            </button>
          </form>
        </div>
      </div>

      <p className="text-sm text-zinc-500">
        Friends, teammate activity feeds, and shared challenges built on your logged data are planned next.
      </p>
    </div>
  );
}
