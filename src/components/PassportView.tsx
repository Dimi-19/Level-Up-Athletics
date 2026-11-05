import { BadgeCheck, Dumbbell, Flame, Award, Footprints, Target } from "lucide-react";
import type { PassportSnapshot } from "@/lib/supabase/types";

function formatDuration(totalSeconds: number): string {
  const m = Math.floor(totalSeconds / 60);
  const s = totalSeconds % 60;
  return `${m}:${String(s).padStart(2, "0")}`;
}

export function PassportView({ snapshot }: { snapshot: PassportSnapshot }) {
  return (
    <div className="relative space-y-6 overflow-hidden rounded-2xl border border-emerald-500/20 bg-gradient-to-b from-zinc-900 via-zinc-950 to-black p-6 shadow-[0_0_60px_-20px_rgba(16,185,129,0.35)]">
      <div className="pointer-events-none absolute -right-20 -top-20 h-56 w-56 rounded-full bg-emerald-500/10 blur-3xl" />

      <div className="relative flex items-start justify-between">
        <div>
          <p className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-emerald-400">
            <BadgeCheck className="h-3.5 w-3.5" /> Verified Athlete Passport
          </p>
          <h2 className="mt-1 text-2xl font-bold text-white">{snapshot.fullName}</h2>
          <p className="text-sm text-zinc-400">
            {[snapshot.sport, snapshot.position].filter(Boolean).join(" · ") || "Sport not set"}
          </p>
        </div>
        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-emerald-500/10 text-emerald-400">
          <BadgeCheck className="h-5 w-5" />
        </span>
      </div>

      <div className="relative grid gap-3 sm:grid-cols-3">
        <div className="rounded-xl border border-white/5 bg-black/40 p-3">
          <p className="flex items-center gap-1 text-xs uppercase text-zinc-500">
            <Dumbbell className="h-3 w-3" /> Weight Room
          </p>
          {snapshot.weightRoom ? (
            <p className="mt-1 text-lg font-bold" style={{ color: snapshot.weightRoom.tierColor }}>
              {snapshot.weightRoom.tierName}
            </p>
          ) : (
            <p className="mt-1 text-sm text-zinc-600">No data yet</p>
          )}
        </div>
        <div className="rounded-xl border border-white/5 bg-black/40 p-3">
          <p className="flex items-center gap-1 text-xs uppercase text-zinc-500">
            <Flame className="h-3 w-3" /> Longest Streak
          </p>
          <p className="mt-1 text-lg font-bold text-white">{snapshot.longestStreakDays} days</p>
        </div>
        <div className="rounded-xl border border-white/5 bg-black/40 p-3">
          <p className="flex items-center gap-1 text-xs uppercase text-zinc-500">
            <Award className="h-3 w-3" /> Badges Earned
          </p>
          <p className="mt-1 text-lg font-bold text-white">{snapshot.badges.length}</p>
        </div>
      </div>

      {snapshot.topLifts.length > 0 && (
        <div className="relative">
          <h3 className="flex items-center gap-1.5 text-sm font-semibold text-white">
            <Dumbbell className="h-3.5 w-3.5 text-zinc-500" /> Top lifts
          </h3>
          <div className="mt-2 grid gap-2 sm:grid-cols-2">
            {snapshot.topLifts.map((lift) => (
              <div key={lift.exerciseName} className="rounded-xl border border-white/5 bg-black/40 px-3 py-2">
                <p className="text-sm text-white">{lift.exerciseName}</p>
                <p className="text-xs text-zinc-500">
                  {Math.round(lift.weightKg)} kg x {lift.reps}
                </p>
              </div>
            ))}
          </div>
        </div>
      )}

      {snapshot.runningPrs.length > 0 && (
        <div className="relative">
          <h3 className="flex items-center gap-1.5 text-sm font-semibold text-white">
            <Footprints className="h-3.5 w-3.5 text-zinc-500" /> Running PRs
          </h3>
          <div className="mt-2 grid gap-2 sm:grid-cols-3">
            {snapshot.runningPrs.map((pr) => (
              <div key={pr.label} className="rounded-xl border border-white/5 bg-black/40 px-3 py-2">
                <p className="text-xs uppercase text-zinc-500">{pr.label}</p>
                <p className="text-sm font-semibold text-white">{formatDuration(pr.durationSeconds)}</p>
              </div>
            ))}
          </div>
        </div>
      )}

      {snapshot.skillRanks.length > 0 && (
        <div className="relative">
          <h3 className="flex items-center gap-1.5 text-sm font-semibold text-white">
            <Target className="h-3.5 w-3.5 text-zinc-500" /> Skill ranks
          </h3>
          <div className="mt-2 grid gap-2 sm:grid-cols-2">
            {snapshot.skillRanks.map((skill) => (
              <div key={`${skill.sport}-${skill.name}`} className="rounded-xl border border-white/5 bg-black/40 px-3 py-2">
                <p className="text-sm text-white">{skill.name}</p>
                <p className="text-xs text-zinc-500">{skill.sport}</p>
                <p className="mt-1 text-sm font-semibold" style={{ color: skill.tierColor }}>
                  {skill.tierName}
                </p>
              </div>
            ))}
          </div>
        </div>
      )}

      {snapshot.badges.length > 0 && (
        <div className="relative">
          <h3 className="flex items-center gap-1.5 text-sm font-semibold text-white">
            <Award className="h-3.5 w-3.5 text-zinc-500" /> Badges
          </h3>
          <div className="mt-2 flex flex-wrap gap-2">
            {snapshot.badges.map((badge) => (
              <span key={badge.name} className="pill border-emerald-500/20 bg-emerald-500/10 text-emerald-300">
                {badge.name}
              </span>
            ))}
          </div>
        </div>
      )}

      <p className="relative text-xs text-zinc-600">
        Generated {new Date(snapshot.generatedAt).toLocaleDateString(undefined, { month: "short", day: "numeric", year: "numeric" })}
      </p>
    </div>
  );
}
