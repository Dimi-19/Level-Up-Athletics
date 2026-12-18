import Link from "next/link";
import { User, Dumbbell, Trophy, Target, Flame, Award } from "lucide-react";
import { requireUser } from "@/lib/auth";
import { longestStreak } from "@/lib/streak";
import { computeVolumeScore, tierForScore, OVERALL_TIERS } from "@/lib/rank";
import { getConfirmedSetsByExercise } from "@/lib/weightRoomStats";
import { BADGES } from "@/lib/badges";
import { evaluateBadges } from "@/lib/badgeEngine";
import { EmptyState } from "@/components/ui/EmptyState";
import { updateProfile } from "./actions";

export default async function ProfilePage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string }>;
}) {
  const { supabase, user, profile } = await requireUser();
  const params = await searchParams;

  const [{ data: logs }, setsByExercise, { data: skillLogs }, earnedBadgeIds] = await Promise.all([
    supabase.from("workout_logs").select("performed_at").eq("user_id", user.id),
    getConfirmedSetsByExercise(supabase),
    supabase.from("skill_logs").select("skill_id").eq("user_id", user.id).eq("is_confirmed", true),
    evaluateBadges(supabase, user.id),
  ]);

  const totalSessions = logs?.length ?? 0;
  const streak = longestStreak((logs ?? []).map((l) => l.performed_at));
  const joinDate = profile?.created_at
    ? new Date(profile.created_at).toLocaleDateString(undefined, { month: "long", year: "numeric" })
    : "—";

  let overallScore = 0;
  const bestByExercise = new Map<string, { weight: number; reps: number }>();
  for (const [exerciseId, sets] of setsByExercise) {
    overallScore += computeVolumeScore(sets);
    for (const set of sets) {
      if (set.weight == null || set.reps == null || set.set_type === "warmup") continue;
      const current = bestByExercise.get(exerciseId);
      if (!current || set.weight > current.weight) {
        bestByExercise.set(exerciseId, { weight: set.weight, reps: set.reps });
      }
    }
  }
  const overallTier = tierForScore(overallScore, OVERALL_TIERS);

  const exerciseIds = Array.from(bestByExercise.keys());
  const { data: exercises } = exerciseIds.length
    ? await supabase.from("exercises").select("id, name").in("id", exerciseIds)
    : { data: [] };
  const exerciseNameById = new Map((exercises ?? []).map((e) => [e.id, e.name]));
  const topLifts = Array.from(bestByExercise.entries())
    .map(([id, best]) => ({ name: exerciseNameById.get(id) ?? "Exercise", ...best }))
    .sort((a, b) => b.weight - a.weight)
    .slice(0, 3);

  const distinctSkills = new Set((skillLogs ?? []).map((l) => l.skill_id)).size;
  const earnedBadges = BADGES.filter((b) => earnedBadgeIds.has(b.id));

  return (
    <div className="space-y-8">
      <div>
        <h1 className="flex items-center gap-2 text-2xl font-bold text-white">
          <User className="h-6 w-6 text-emerald-400" /> Profile
        </h1>
        <p className="mt-1 text-sm text-zinc-400">Who you are, on and off the record.</p>
      </div>

      {params.error && (
        <p className="rounded-lg border border-red-900/50 bg-red-950/50 px-3 py-2 text-sm text-red-300">
          {params.error}
        </p>
      )}

      <section className="card !p-5">
        <h2 className="font-semibold text-white">Identity</h2>
        <form action={updateProfile} className="mt-4 grid gap-3 sm:grid-cols-2">
          <div>
            <label className="block text-sm font-medium text-zinc-300">Name</label>
            <input name="fullName" defaultValue={profile?.full_name ?? ""} required className="input-field mt-1 w-full" />
          </div>
          <div>
            <label className="block text-sm font-medium text-zinc-300">Sport</label>
            <input name="sport" defaultValue={profile?.sport ?? ""} placeholder="Basketball" className="input-field mt-1 w-full" />
          </div>
          <div>
            <label className="block text-sm font-medium text-zinc-300">Position</label>
            <input name="position" defaultValue={profile?.position ?? ""} placeholder="Guard" className="input-field mt-1 w-full" />
          </div>
          <div>
            <label className="block text-sm font-medium text-zinc-300">Shoe rotation</label>
            <input
              name="shoeRotation"
              defaultValue={(profile?.shoe_rotation ?? []).join(", ")}
              placeholder="Kobe 6 Protro, AE 2"
              className="input-field mt-1 w-full"
            />
            <p className="mt-1 text-xs text-zinc-500">Comma-separated</p>
          </div>
          <div>
            <label className="block text-sm font-medium text-zinc-300">Favorite player</label>
            <input name="favoritePlayer" defaultValue={profile?.favorite_player ?? ""} className="input-field mt-1 w-full" />
          </div>
          <div>
            <label className="block text-sm font-medium text-zinc-300">Favorite team</label>
            <input name="favoriteTeam" defaultValue={profile?.favorite_team ?? ""} className="input-field mt-1 w-full" />
          </div>
          <div className="sm:col-span-2">
            <button type="submit" className="btn-primary">
              Save profile
            </button>
          </div>
        </form>
      </section>

      <section className="grid gap-4 sm:grid-cols-3">
        <div className="card flex items-center gap-3">
          <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-emerald-500/10 text-emerald-400">
            <Dumbbell className="h-[18px] w-[18px]" />
          </span>
          <div>
            <p className="text-xs text-zinc-500">Sessions logged</p>
            <p className="text-xl font-bold text-white">{totalSessions}</p>
          </div>
        </div>
        <div className="card flex items-center gap-3">
          <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-orange-500/10 text-orange-400">
            <Flame className="h-[18px] w-[18px]" fill="currentColor" />
          </span>
          <div>
            <p className="text-xs text-zinc-500">Longest streak</p>
            <p className="text-xl font-bold text-white">
              {streak} {streak === 1 ? "day" : "days"}
            </p>
          </div>
        </div>
        <div className="card flex items-center gap-3">
          <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-sky-500/10 text-sky-400">
            <User className="h-[18px] w-[18px]" />
          </span>
          <div>
            <p className="text-xs text-zinc-500">Member since</p>
            <p className="text-xl font-bold text-white">{joinDate}</p>
          </div>
        </div>
      </section>

      <section className="card">
        <h2 className="section-title">
          <Trophy className="h-4 w-4 text-zinc-500" /> Rank overview
        </h2>
        <div className="mt-3 grid gap-3 sm:grid-cols-2">
          <Link href="/weight-room" className="card-interactive flex items-center justify-between !p-3">
            <span className="flex items-center gap-2 text-sm text-zinc-300">
              <Dumbbell className="h-4 w-4 text-emerald-400" /> Weight Room
            </span>
            <span className="font-semibold" style={{ color: overallTier.color }}>
              {overallTier.name}
            </span>
          </Link>
          <Link href="/training" className="card-interactive flex items-center justify-between !p-3">
            <span className="flex items-center gap-2 text-sm text-zinc-300">
              <Target className="h-4 w-4 text-amber-400" /> Training
            </span>
            <span className="font-semibold text-white">{distinctSkills} skills</span>
          </Link>
        </div>
      </section>

      <section className="card">
        <h2 className="section-title">
          <Award className="h-4 w-4 text-zinc-500" /> Badge case
        </h2>
        {earnedBadges.length > 0 ? (
          <div className="mt-3 flex flex-wrap gap-2">
            {earnedBadges.map((badge) => (
              <Link key={badge.id} href="/badges" className="pill border-emerald-500/20 bg-emerald-500/10 text-emerald-300">
                {badge.name}
              </Link>
            ))}
          </div>
        ) : (
          <div className="mt-3">
            <EmptyState icon={Award} title="No badges earned yet" description="Log something to start unlocking them." />
          </div>
        )}
      </section>

      <section className="card">
        <h2 className="section-title">
          <Trophy className="h-4 w-4 text-zinc-500" /> Personal records
        </h2>
        {topLifts.length > 0 ? (
          <div className="mt-3 grid gap-2 sm:grid-cols-3">
            {topLifts.map((lift) => (
              <div key={lift.name} className="rounded-xl border border-white/5 bg-black/30 p-3">
                <p className="text-sm text-white">{lift.name}</p>
                <p className="text-xs text-zinc-500">
                  {Math.round(lift.weight)} kg x {lift.reps}
                </p>
              </div>
            ))}
          </div>
        ) : (
          <div className="mt-3">
            <EmptyState icon={Trophy} title="No PRs logged yet" description="Log a Weight Room session to start tracking them." />
          </div>
        )}
      </section>
    </div>
  );
}
