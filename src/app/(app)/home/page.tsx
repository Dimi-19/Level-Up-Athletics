import Link from "next/link";
import { Flame, Plus, Dumbbell, Footprints, Target, Apple, Trophy, Sparkles, Check, X } from "lucide-react";
import { requireUser } from "@/lib/auth";
import { getMyTeams } from "@/lib/queries";
import { getTodaysQuote } from "@/lib/motivation";
import { BADGES } from "@/lib/badges";
import { evaluateBadges } from "@/lib/badgeEngine";
import { currentStreak } from "@/lib/streak";
import { tierForScore, OVERALL_TIERS } from "@/lib/rank";
import { getOverallVolumeScore } from "@/lib/weightRoomStats";
import { ProgressRing } from "@/components/ui/ProgressRing";
import { EmptyState } from "@/components/ui/EmptyState";
import { addGoal, toggleGoal, deleteGoal, saveJournalEntry } from "./actions";

const READINESS_LEVELS = ["low", "medium", "high"] as const;

function formatTime(iso: string) {
  return new Date(iso).toLocaleTimeString(undefined, { hour: "numeric", minute: "2-digit" });
}

function todayRange() {
  const start = new Date();
  start.setHours(0, 0, 0, 0);
  const end = new Date();
  end.setHours(23, 59, 59, 999);
  return { start: start.toISOString(), end: end.toISOString(), dateKey: start.toISOString().slice(0, 10) };
}

function greeting() {
  const hour = new Date().getHours();
  if (hour < 5) return "Still up?";
  if (hour < 12) return "Good morning";
  if (hour < 18) return "Good afternoon";
  return "Good evening";
}

export default async function HomePage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string }>;
}) {
  const { supabase, user, profile } = await requireUser();
  const params = await searchParams;
  const { start, end, dateKey } = todayRange();

  const teams = await getMyTeams(supabase, user.id);
  const teamIds = teams.map((t) => t.id);

  const [
    { data: todaysEvents },
    { data: goals },
    { data: journalEntry },
    todaysQuote,
    earnedBadgeIds,
    { data: sessions },
    { data: teamLogs },
    { data: todaysMeals },
    overallScore,
  ] = await Promise.all([
    teamIds.length
      ? supabase
          .from("events")
          .select("*")
          .in("team_id", teamIds)
          .gte("starts_at", start)
          .lte("starts_at", end)
          .order("starts_at", { ascending: true })
      : Promise.resolve({ data: [] }),
    supabase.from("goals").select("*").eq("user_id", user.id).order("created_at", { ascending: true }),
    supabase.from("journal_entries").select("*").eq("user_id", user.id).eq("entry_date", dateKey).maybeSingle(),
    getTodaysQuote(supabase, profile?.favorite_player),
    evaluateBadges(supabase, user.id),
    supabase.from("workout_sessions").select("started_at").eq("user_id", user.id),
    supabase.from("workout_logs").select("performed_at").eq("user_id", user.id),
    supabase.from("meal_logs").select("calories, protein_g, carbs_g, fat_g").eq("user_id", user.id).eq("logged_date", dateKey),
    getOverallVolumeScore(supabase),
  ]);

  const hasNutritionTargets = profile?.nutrition_calories != null;
  const openGoals = (goals ?? []).filter((g) => !g.is_completed);
  const doneGoals = (goals ?? []).filter((g) => g.is_completed);
  const earnedBadges = BADGES.filter((b) => earnedBadgeIds.has(b.id));
  const overallTier = tierForScore(overallScore, OVERALL_TIERS);

  const activityDates = [
    ...(sessions ?? []).map((s) => s.started_at),
    ...(teamLogs ?? []).map((l) => l.performed_at),
  ];
  const streak = currentStreak(activityDates);

  const macroTotals = (todaysMeals ?? []).reduce(
    (acc, m) => ({
      calories: acc.calories + m.calories,
      protein: acc.protein + m.protein_g,
      carbs: acc.carbs + m.carbs_g,
      fat: acc.fat + m.fat_g,
    }),
    { calories: 0, protein: 0, carbs: 0, fat: 0 },
  );

  const quickActions = [
    { label: "Start a session", href: "/weight-room", icon: Dumbbell, color: "#10b981" },
    { label: "Log a run", href: "/running", icon: Footprints, color: "#38bdf8" },
    { label: "Log a skill", href: "/training", icon: Target, color: "#f59e0b" },
    { label: "Log a meal", href: "/nutrition", icon: Apple, color: "#f472b6" },
  ];

  return (
    <div className="space-y-8">
      <div className="animate-fade-in flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-white sm:text-3xl">
            {greeting()}, {profile?.full_name?.split(" ")[0]}
          </h1>
          <p className="mt-1 text-sm text-zinc-400">Here&apos;s what&apos;s in front of you today.</p>
        </div>
        {streak > 0 && (
          <div className="card-accent flex items-center gap-3 !py-2.5">
            <Flame className="h-6 w-6 text-orange-400" fill="currentColor" />
            <div>
              <p className="text-lg font-bold leading-none text-white">{streak}</p>
              <p className="text-[11px] text-zinc-400">day streak</p>
            </div>
          </div>
        )}
      </div>

      {params.error && (
        <p className="rounded-lg border border-red-900/50 bg-red-950/50 px-3 py-2 text-sm text-red-300">
          {params.error}
        </p>
      )}

      <section className="animate-fade-in grid gap-3 sm:grid-cols-4">
        {quickActions.map((action) => (
          <Link
            key={action.label}
            href={action.href}
            className="card-interactive group flex flex-col items-start gap-2"
          >
            <span
              className="flex h-9 w-9 items-center justify-center rounded-lg transition-transform group-hover:scale-110"
              style={{ backgroundColor: `${action.color}1a`, color: action.color }}
            >
              <action.icon className="h-[18px] w-[18px]" />
            </span>
            <span className="text-sm font-medium text-zinc-200">{action.label}</span>
          </Link>
        ))}
      </section>

      <section>
        <h2 className="section-title">
          <Sparkles className="h-4 w-4 text-zinc-500" /> Today
        </h2>
        {(todaysEvents ?? []).length > 0 ? (
          <ul className="mt-3 space-y-2">
            {(todaysEvents ?? []).map((event) => (
              <li key={event.id}>
                <Link href={`/teams/${event.team_id}/schedule`} className="card-interactive flex items-center justify-between">
                  <div>
                    <p className="font-medium text-white">{event.title}</p>
                    <p className="text-sm text-zinc-400">{formatTime(event.starts_at)}</p>
                  </div>
                  <span className="pill">{event.type}</span>
                </Link>
              </li>
            ))}
          </ul>
        ) : (
          <div className="mt-3">
            <EmptyState icon={Sparkles} title="Nothing scheduled today" description="Enjoy the rest, or get ahead on tomorrow." />
          </div>
        )}
      </section>

      <section className="grid gap-4 sm:grid-cols-3">
        <Link href="/weight-room" className="card-interactive flex items-center gap-3">
          <ProgressRing value={1} max={1} color={overallTier.color} size={56} strokeWidth={5}>
            <Dumbbell className="h-5 w-5" style={{ color: overallTier.color }} />
          </ProgressRing>
          <div>
            <p className="text-xs text-zinc-500">Weight Room</p>
            <p className="font-semibold text-white">{overallTier.name}</p>
          </div>
        </Link>
        <Link href="/training" className="card-interactive flex items-center gap-3">
          <span className="flex h-14 w-14 items-center justify-center rounded-full bg-amber-500/10">
            <Target className="h-6 w-6 text-amber-400" />
          </span>
          <div>
            <p className="text-xs text-zinc-500">Training</p>
            <p className="font-semibold text-white">Sport-Specific</p>
          </div>
        </Link>
        <Link href="/nutrition" className="card-interactive flex items-center gap-3">
          <span className="flex h-14 w-14 items-center justify-center rounded-full bg-pink-500/10">
            <Apple className="h-6 w-6 text-pink-400" />
          </span>
          <div>
            <p className="text-xs text-zinc-500">Nutrition</p>
            <p className="font-semibold text-white">{hasNutritionTargets ? "On track" : "Set targets"}</p>
          </div>
        </Link>
      </section>

      <section className="grid gap-4 sm:grid-cols-2">
        <Link href="/motivation" className="card-interactive">
          <p className="section-title">
            <Sparkles className="h-4 w-4 text-zinc-500" /> Motivation
          </p>
          <p className="mt-2 text-sm italic text-zinc-400">
            {todaysQuote ? `"${todaysQuote.body}"` : "Check out today's quote →"}
          </p>
        </Link>
        <Link href="/badges" className="card-interactive">
          <p className="section-title">
            <Trophy className="h-4 w-4 text-zinc-500" /> Badges
          </p>
          <p className="mt-2 text-sm text-zinc-400">
            {earnedBadges.length > 0
              ? `${earnedBadges.length} earned — most recent: ${earnedBadges[earnedBadges.length - 1].name}`
              : "No badges yet — get moving to unlock your first."}
          </p>
        </Link>
      </section>

      <section className="card">
        <h2 className="section-title">
          <Apple className="h-4 w-4 text-zinc-500" /> Macros today
        </h2>
        {hasNutritionTargets ? (
          <div className="mt-4 grid grid-cols-2 gap-4 sm:grid-cols-4">
            {[
              { label: "Calories", value: macroTotals.calories, target: profile?.nutrition_calories, color: "#10b981" },
              { label: "Protein", value: macroTotals.protein, target: profile?.nutrition_protein_g, color: "#38bdf8", unit: "g" },
              { label: "Carbs", value: macroTotals.carbs, target: profile?.nutrition_carbs_g, color: "#f59e0b", unit: "g" },
              { label: "Fat", value: macroTotals.fat, target: profile?.nutrition_fat_g, color: "#f472b6", unit: "g" },
            ].map((macro) => (
              <div key={macro.label} className="flex flex-col items-center gap-2 text-center">
                <ProgressRing value={macro.value} max={macro.target ?? 1} color={macro.color} size={64} strokeWidth={6}>
                  <span className="text-xs font-semibold text-white">{macro.value}</span>
                </ProgressRing>
                <p className="text-xs text-zinc-400">
                  {macro.label} <span className="text-zinc-600">/ {macro.target}{macro.unit ?? ""}</span>
                </p>
              </div>
            ))}
          </div>
        ) : (
          <p className="mt-2 text-sm text-zinc-500">
            No nutrition targets set yet.{" "}
            <Link href="/settings" className="text-emerald-400 hover:text-emerald-300">
              Set them in Settings →
            </Link>
          </p>
        )}
      </section>

      <section className="grid gap-6 lg:grid-cols-2">
        <div className="card">
          <h2 className="section-title">
            <Target className="h-4 w-4 text-zinc-500" /> Goals
          </h2>
          <form action={addGoal} className="mt-4 flex gap-2">
            <input name="title" required placeholder="Add a goal..." className="input-field w-full" />
            <button type="submit" className="btn-primary shrink-0 !px-3">
              <Plus className="h-4 w-4" />
            </button>
          </form>

          <ul className="mt-4 space-y-2">
            {openGoals.map((goal) => (
              <li key={goal.id} className="flex items-center justify-between gap-2 rounded-lg border border-white/5 bg-white/[0.02] px-3 py-2">
                <form action={toggleGoal.bind(null, goal.id, true)} className="flex min-w-0 flex-1 items-center gap-2.5">
                  <button
                    type="submit"
                    className="flex h-4 w-4 shrink-0 items-center justify-center rounded-full border border-zinc-600 transition hover:border-emerald-400"
                    aria-label="Mark complete"
                  />
                  <span className="truncate text-sm text-zinc-200">{goal.title}</span>
                </form>
                <form action={deleteGoal.bind(null, goal.id)}>
                  <button type="submit" className="text-zinc-500 hover:text-red-400">
                    <X className="h-3.5 w-3.5" />
                  </button>
                </form>
              </li>
            ))}
            {openGoals.length === 0 && <p className="text-sm text-zinc-500">No open goals — add one above.</p>}
          </ul>

          {doneGoals.length > 0 && (
            <details className="mt-4">
              <summary className="cursor-pointer text-xs text-zinc-500">{doneGoals.length} completed</summary>
              <ul className="mt-2 space-y-2">
                {doneGoals.map((goal) => (
                  <li key={goal.id} className="flex items-center justify-between gap-2 rounded-lg border border-white/5 px-3 py-2">
                    <form action={toggleGoal.bind(null, goal.id, false)} className="flex min-w-0 flex-1 items-center gap-2.5">
                      <span className="flex h-4 w-4 shrink-0 items-center justify-center rounded-full bg-emerald-500">
                        <Check className="h-3 w-3 text-black" />
                      </span>
                      <span className="truncate text-sm text-zinc-500 line-through">{goal.title}</span>
                    </form>
                    <form action={deleteGoal.bind(null, goal.id)}>
                      <button type="submit" className="text-zinc-500 hover:text-red-400">
                        <X className="h-3.5 w-3.5" />
                      </button>
                    </form>
                  </li>
                ))}
              </ul>
            </details>
          )}
        </div>

        <div className="card">
          <h2 className="section-title">
            <Sparkles className="h-4 w-4 text-zinc-500" /> Today&apos;s journal
          </h2>
          <form action={saveJournalEntry} className="mt-4 space-y-3">
            <input type="hidden" name="entryDate" value={dateKey} />

            <div>
              <label className="block text-sm font-medium text-zinc-300">Readiness</label>
              <div className="mt-1.5 flex gap-2">
                {READINESS_LEVELS.map((level) => (
                  <label key={level} className="cursor-pointer">
                    <input
                      type="radio"
                      name="readiness"
                      value={level}
                      defaultChecked={journalEntry?.readiness === level}
                      className="peer sr-only"
                    />
                    <span className="pill capitalize transition peer-checked:border-emerald-500/40 peer-checked:bg-emerald-500/10 peer-checked:text-emerald-400">
                      {level}
                    </span>
                  </label>
                ))}
              </div>
            </div>

            <div>
              <label className="block text-sm font-medium text-zinc-300">How are you feeling?</label>
              <textarea
                name="content"
                defaultValue={journalEntry?.content ?? ""}
                rows={2}
                className="input-field mt-1.5 w-full"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-sm font-medium text-zinc-300">Good habits</label>
                <textarea
                  name="goodHabits"
                  defaultValue={journalEntry?.good_habits ?? ""}
                  rows={2}
                  className="input-field mt-1.5 w-full"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-zinc-300">Bad habits</label>
                <textarea
                  name="badHabits"
                  defaultValue={journalEntry?.bad_habits ?? ""}
                  rows={2}
                  className="input-field mt-1.5 w-full"
                />
              </div>
            </div>

            <button type="submit" className="btn-secondary w-full">
              Save today&apos;s entry
            </button>
          </form>
        </div>
      </section>
    </div>
  );
}
