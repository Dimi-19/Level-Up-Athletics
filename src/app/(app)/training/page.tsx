import { Target, TrendingUp, History, PlusCircle, Play } from "lucide-react";
import { requireUser } from "@/lib/auth";
import { tierForLogCount } from "@/lib/trainingRank";
import { isoWeekKey } from "@/lib/streak";
import { EmptyState } from "@/components/ui/EmptyState";
import { LOG_TYPES } from "@/lib/logTypes";
import { addSkill, deleteSkill, deleteSkillLog } from "./actions";
import { startSkillSession } from "./session/actions";
import { SkillLogger } from "./SkillLogger";
import { LineChart, type LineChartPoint } from "../weight-room/LineChart";

export default async function TrainingPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string }>;
}) {
  const { supabase, user, profile } = await requireUser();
  const params = await searchParams;

  const [{ data: skillsData }, { data: allLogDates }, { data: logsData }] = await Promise.all([
    supabase.from("skills").select("*").order("sport", { ascending: true }).order("name", { ascending: true }),
    supabase.from("skill_logs").select("skill_id, logged_date").eq("user_id", user.id).eq("is_confirmed", true),
    supabase
      .from("skill_logs")
      .select("*")
      .eq("user_id", user.id)
      .eq("is_confirmed", true)
      .order("logged_date", { ascending: false })
      .order("created_at", { ascending: false })
      .limit(50),
  ]);

  const skills = skillsData ?? [];
  const skillById = new Map(skills.map((s) => [s.id, s]));
  const logs = (logsData ?? []).map((log) => ({ ...log, skill: skillById.get(log.skill_id) ?? null }));

  const logCountBySkill = new Map<string, number>();
  for (const log of allLogDates ?? []) {
    logCountBySkill.set(log.skill_id, (logCountBySkill.get(log.skill_id) ?? 0) + 1);
  }

  const countByWeek = new Map<string, number>();
  for (const log of allLogDates ?? []) {
    const week = isoWeekKey(log.logged_date);
    countByWeek.set(week, (countByWeek.get(week) ?? 0) + 1);
  }
  const weeklyActivitySeries: LineChartPoint[] = Array.from(countByWeek.entries())
    .sort(([a], [b]) => a.localeCompare(b))
    .slice(-12)
    .map(([week, value]) => ({ date: week, value }));

  const skillRanks = Array.from(logCountBySkill.entries())
    .map(([skillId, count]) => {
      const skill = skills.find((s) => s.id === skillId);
      if (!skill) return null;
      return { skill, count, tier: tierForLogCount(count) };
    })
    .filter((r): r is NonNullable<typeof r> => r !== null)
    .sort((a, b) => b.count - a.count);

  const customSkills = skills.filter((s) => s.created_by === user.id);
  const sports = Array.from(new Set(skills.map((s) => s.sport))).sort();

  return (
    <div className="space-y-8">
      <div>
        <h1 className="flex items-center gap-2 text-2xl font-bold text-white">
          <Target className="h-6 w-6 text-amber-400" /> Training
        </h1>
        <p className="mt-1 text-sm text-zinc-400">
          Pick your sport, pick a skill, log a session — a starter drill library across 13 sports, routed through
          17 log types.
        </p>
      </div>

      {params.error && (
        <p className="rounded-lg border border-red-900/50 bg-red-950/50 px-3 py-2 text-sm text-red-300">{params.error}</p>
      )}

      <div className="card-accent">
        <h2 className="section-title">
          <Play className="h-4 w-4 text-emerald-400" /> Start a training session
        </h2>
        <p className="mt-1 text-xs text-zinc-400">
          Liftoff-style flow: pick a sport, add drills as you go, log entries live with a running session timer.
        </p>
        <form action={startSkillSession} className="mt-3 flex flex-wrap items-end gap-3">
          <div className="flex flex-col">
            <label className="text-xs text-zinc-500">Sport</label>
            <select name="sport" defaultValue={profile?.sport ?? sports[0] ?? "General"} className="input-field min-w-[180px]">
              {sports.map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </select>
          </div>
          <button type="submit" className="btn-primary">
            <Play className="h-4 w-4" /> Start session
          </button>
        </form>
      </div>

      <details>
        <summary className="cursor-pointer text-sm text-emerald-400 hover:underline">
          Or log a single drill without starting a session
        </summary>
        <div className="mt-3">
          <SkillLogger skills={skills} defaultSport={profile?.sport ?? null} />
        </div>
      </details>

      <div className="card">
        <h2 className="section-title">
          <TrendingUp className="h-4 w-4 text-zinc-500" /> Weekly training activity
        </h2>
        <p className="mb-2 text-xs text-zinc-500">Sessions logged per week, last 12 weeks — accountability over time.</p>
        <LineChart data={weeklyActivitySeries} unit="" color="#10b981" />
      </div>

      <div className="card">
        <h2 className="section-title">
          <TrendingUp className="h-4 w-4 text-zinc-500" /> Skill ranks
        </h2>
        <p className="mt-1 text-xs text-zinc-500">
          Based on how many times you&apos;ve logged a drill — consistency over raw performance.
        </p>
        {skillRanks.length === 0 ? (
          <div className="mt-3">
            <EmptyState icon={TrendingUp} title="No skills logged yet" description="Log your first drill above to start ranking up." />
          </div>
        ) : (
          <div className="mt-3 grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
            {skillRanks.map(({ skill, count, tier }) => (
              <div key={skill.id} className="rounded-xl border border-white/5 bg-black/30 p-3">
                <p className="text-sm text-white">{skill.name}</p>
                <p className="text-xs text-zinc-500">
                  {skill.sport} · {skill.subcategory}
                </p>
                <p className="mt-1 text-sm font-semibold" style={{ color: tier.color }}>
                  {tier.name}
                </p>
                <p className="text-xs text-zinc-600">{count} logged</p>
              </div>
            ))}
          </div>
        )}
      </div>

      <div className="card">
        <h2 className="section-title">
          <History className="h-4 w-4 text-zinc-500" /> History
        </h2>
        <div className="mt-3 space-y-2">
          {logs.length === 0 ? (
            <EmptyState icon={History} title="No sessions logged yet" />
          ) : (
            logs.map((log) => {
              const metric = log.skill ? LOG_TYPES[log.skill.log_type]?.formatEntry(log.data) : "—";
              return (
                <div
                  key={log.id}
                  className="flex items-center justify-between rounded-xl border border-white/5 bg-black/30 px-3 py-2"
                >
                  <div>
                    <p className="text-sm text-white">
                      {log.skill?.name ?? "Unknown skill"} <span className="text-zinc-500">— {metric}</span>
                    </p>
                    <p className="text-xs text-zinc-500">
                      {log.skill?.sport} ·{" "}
                      {new Date(`${log.logged_date}T00:00:00`).toLocaleDateString(undefined, {
                        month: "short",
                        day: "numeric",
                      })}
                      {log.duration_min ? ` · ${log.duration_min} min` : ""}
                      {log.rpe ? ` · RPE ${log.rpe}` : ""}
                      {log.notes ? ` · ${log.notes}` : ""}
                    </p>
                  </div>
                  <form action={deleteSkillLog.bind(null, log.id)}>
                    <button type="submit" className="text-xs text-zinc-600 hover:text-red-400">
                      Remove
                    </button>
                  </form>
                </div>
              );
            })
          )}
        </div>
      </div>

      <div className="card">
        <h2 className="section-title">
          <PlusCircle className="h-4 w-4 text-zinc-500" /> Custom skills
        </h2>
        <p className="mt-1 text-xs text-zinc-500">Don&apos;t see a drill for your sport? Add your own.</p>

        <div className="mt-3 space-y-2">
          {customSkills.map((skill) => (
            <div
              key={skill.id}
              className="flex items-center justify-between rounded-xl border border-white/5 bg-black/30 px-3 py-2"
            >
              <p className="text-sm text-white">
                {skill.sport} — {skill.name}{" "}
                <span className="text-xs text-zinc-500">({LOG_TYPES[skill.log_type]?.name ?? skill.log_type})</span>
              </p>
              <form action={deleteSkill.bind(null, skill.id)}>
                <button type="submit" className="text-xs text-zinc-600 hover:text-red-400">
                  Delete
                </button>
              </form>
            </div>
          ))}
        </div>

        <details className="mt-4">
          <summary className="cursor-pointer text-sm text-emerald-400 hover:underline">+ Add a skill</summary>
          <form action={addSkill} className="mt-3 flex flex-wrap items-end gap-3">
            <div className="flex flex-col">
              <label className="text-xs text-zinc-500">Sport</label>
              <input
                type="text"
                name="sport"
                required
                defaultValue={profile?.sport ?? ""}
                className="input-field"
              />
            </div>
            <div className="flex flex-col">
              <label className="text-xs text-zinc-500">Skill name</label>
              <input type="text" name="name" required className="input-field" />
            </div>
            <div className="flex flex-col">
              <label className="text-xs text-zinc-500">Log type</label>
              <select name="logType" className="input-field min-w-[220px]">
                {Object.entries(LOG_TYPES).map(([code, def]) => (
                  <option key={code} value={code}>
                    {def.name}
                  </option>
                ))}
              </select>
            </div>
            <button type="submit" className="btn-primary">
              Save skill
            </button>
          </form>
        </details>
      </div>
    </div>
  );
}
