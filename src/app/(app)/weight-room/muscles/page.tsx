import Link from "next/link";
import { Dumbbell, ChevronRight, TrendingUp } from "lucide-react";
import { requireUser } from "@/lib/auth";
import { computeVolumeScore, tierForScore, nextTier, MUSCLE_GROUP_TIERS, OVERALL_TIERS } from "@/lib/rank";
import { MUSCLE_GROUPS, slugForMuscleGroup } from "@/lib/muscleGroups";
import { getAllSetsWithDates, getConfirmedSetsByExercise } from "@/lib/weightRoomStats";
import { isoWeekKey } from "@/lib/streak";
import { ProgressRing } from "@/components/ui/ProgressRing";
import type { MuscleGroup } from "@/lib/supabase/types";
import { LineChart, type LineChartPoint } from "../LineChart";

export default async function MusclesPage() {
  const { supabase } = await requireUser();

  const [setsByExercise, datedSets] = await Promise.all([
    getConfirmedSetsByExercise(supabase),
    getAllSetsWithDates(supabase),
  ]);
  const usedExerciseIds = Array.from(setsByExercise.keys());

  const { data: exercisesUsed } = usedExerciseIds.length
    ? await supabase.from("exercises").select("id, muscle_group").in("id", usedExerciseIds)
    : { data: [] };
  const muscleGroupByExerciseId = new Map((exercisesUsed ?? []).map((e) => [e.id, e.muscle_group]));

  const scoreByMuscleGroup = new Map<MuscleGroup, number>();
  let overallScore = 0;
  for (const [exerciseId, sets] of setsByExercise) {
    const muscleGroup = muscleGroupByExerciseId.get(exerciseId);
    if (!muscleGroup) continue;
    const score = computeVolumeScore(sets);
    scoreByMuscleGroup.set(muscleGroup, (scoreByMuscleGroup.get(muscleGroup) ?? 0) + score);
    overallScore += score;
  }

  const overallTier = tierForScore(overallScore, OVERALL_TIERS);
  const overallNext = nextTier(overallTier, OVERALL_TIERS);
  const ringValue = overallNext ? overallScore - overallTier.threshold : overallScore;
  const ringTarget = overallNext ? overallNext.threshold - overallTier.threshold : Math.max(overallScore, 1);

  const volumeByWeek = new Map<string, number>();
  for (const set of datedSets) {
    if (set.set_type === "warmup" || set.weight == null || set.reps == null) continue;
    const week = isoWeekKey(set.date);
    volumeByWeek.set(week, (volumeByWeek.get(week) ?? 0) + set.weight * set.reps);
  }
  const weeklyVolumeSeries: LineChartPoint[] = Array.from(volumeByWeek.entries())
    .sort(([a], [b]) => a.localeCompare(b))
    .slice(-12)
    .map(([week, value]) => ({ date: week, value: Math.round(value) }));

  return (
    <div className="space-y-6">
      <section className="card-accent flex items-center gap-5">
        <ProgressRing value={ringValue} max={ringTarget} size={88} strokeWidth={7} color={overallTier.color}>
          <Dumbbell className="h-7 w-7" style={{ color: overallTier.color }} />
        </ProgressRing>
        <div>
          <p className="text-sm text-zinc-400">Overall rank</p>
          <p className="text-2xl font-bold text-white">{overallTier.name}</p>
          {overallNext && (
            <p className="mt-1 text-xs text-zinc-500">
              {Math.round(overallScore).toLocaleString()} / {overallNext.threshold.toLocaleString()} to{" "}
              {overallNext.name}
            </p>
          )}
        </div>
      </section>

      <section className="card">
        <h2 className="section-title">
          <TrendingUp className="h-4 w-4 text-zinc-500" /> Weekly training volume
        </h2>
        <p className="mb-2 text-xs text-zinc-500">Weight x reps, confirmed sets only, last 12 weeks — your overall growth trend.</p>
        <LineChart data={weeklyVolumeSeries} unit="" color="#10b981" />
      </section>

      <section>
        <p className="text-xs text-zinc-500">Tap a muscle group to see your rank for each exercise in it.</p>
        <div className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {MUSCLE_GROUPS.map((group) => {
            const score = scoreByMuscleGroup.get(group) ?? 0;
            const tier = tierForScore(score, MUSCLE_GROUP_TIERS);
            return (
              <Link
                key={group}
                href={`/weight-room/muscle/${slugForMuscleGroup(group)}`}
                className="card-interactive flex items-center justify-between"
              >
                <div>
                  <p className="text-sm text-zinc-400">{group}</p>
                  <div className="mt-1 flex items-center gap-2">
                    <span className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: tier.color }} />
                    <span className="font-semibold text-white">{tier.name}</span>
                  </div>
                </div>
                <ChevronRight className="h-4 w-4 text-zinc-600" />
              </Link>
            );
          })}
        </div>
      </section>
    </div>
  );
}
