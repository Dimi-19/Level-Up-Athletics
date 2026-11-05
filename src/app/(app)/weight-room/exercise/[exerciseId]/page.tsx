import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, TrendingUp } from "lucide-react";
import { requireUser } from "@/lib/auth";
import { computeVolumeScore, estimatedOneRepMax, tierForScore, EXERCISE_TIERS } from "@/lib/rank";
import { getExerciseHistory } from "@/lib/weightRoomStats";
import { slugForMuscleGroup } from "@/lib/muscleGroups";
import { kgToLb } from "@/lib/units";
import { LineChart, type LineChartPoint } from "../../LineChart";

export default async function ExerciseDetailPage({
  params,
}: {
  params: Promise<{ exerciseId: string }>;
}) {
  const { exerciseId } = await params;
  const { supabase, profile } = await requireUser();

  const { data: exercise } = await supabase.from("exercises").select("*").eq("id", exerciseId).single();
  if (!exercise) notFound();

  const history = await getExerciseHistory(supabase, exerciseId);
  const unit = profile?.units_weight === "lb" ? "lb" : "kg";
  const toDisplayWeight = (kg: number) => (unit === "lb" ? kgToLb(kg) : kg);

  const score = computeVolumeScore(history.map((s) => ({ weight: s.weight, reps: s.reps, set_type: s.set_type })));
  const tier = tierForScore(score, EXERCISE_TIERS);

  const bestE1rmBySession = new Map<string, number>();
  const bestWeightBySession = new Map<string, number>();
  for (const set of history) {
    if (set.set_type === "warmup" || set.weight == null || set.reps == null) continue;
    const e1rm = estimatedOneRepMax(set.weight, set.reps);
    bestE1rmBySession.set(set.date, Math.max(bestE1rmBySession.get(set.date) ?? 0, e1rm));
    bestWeightBySession.set(set.date, Math.max(bestWeightBySession.get(set.date) ?? 0, set.weight));
  }

  const e1rmSeries: LineChartPoint[] = Array.from(bestE1rmBySession.entries())
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([date, value]) => ({ date, value: Math.round(toDisplayWeight(value) * 10) / 10 }));

  const allTimeBestKg = Math.max(0, ...Array.from(bestWeightBySession.values()));

  return (
    <div className="space-y-6">
      <div>
        <Link
          href={`/weight-room/muscle/${slugForMuscleGroup(exercise.muscle_group)}`}
          className="inline-flex items-center gap-1 text-sm text-zinc-400 hover:text-white"
        >
          <ArrowLeft className="h-3.5 w-3.5" /> {exercise.muscle_group}
        </Link>
        <h1 className="mt-2 text-2xl font-bold text-white">{exercise.name}</h1>
        <p className="mt-1 text-sm text-zinc-400">{exercise.equipment}</p>
      </div>

      <div className="grid gap-3 sm:grid-cols-3">
        <div className="card">
          <p className="text-xs uppercase text-zinc-500">Rank</p>
          <div className="mt-1 flex items-center gap-2">
            <span className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: tier.color }} />
            <span className="font-semibold text-white">{tier.name}</span>
          </div>
        </div>
        <div className="card">
          <p className="text-xs uppercase text-zinc-500">Best weight</p>
          <p className="mt-1 text-lg font-bold text-white">
            {allTimeBestKg > 0 ? `${Math.round(toDisplayWeight(allTimeBestKg))} ${unit}` : "—"}
          </p>
        </div>
        <div className="card">
          <p className="text-xs uppercase text-zinc-500">Sessions logged</p>
          <p className="mt-1 text-lg font-bold text-white">{bestE1rmBySession.size}</p>
        </div>
      </div>

      <div className="card">
        <h2 className="section-title">
          <TrendingUp className="h-4 w-4 text-zinc-500" /> Estimated 1RM trend
        </h2>
        <p className="mb-2 text-xs text-zinc-500">Best set per session, Epley formula — growth over time.</p>
        <LineChart data={e1rmSeries} unit={unit} color="#10b981" />
      </div>
    </div>
  );
}
