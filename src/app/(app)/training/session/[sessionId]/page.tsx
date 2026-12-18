import { notFound } from "next/navigation";
import { requireUser } from "@/lib/auth";
import { ActiveSkillSession, type SessionSkill } from "./ActiveSkillSession";

export default async function SkillSessionPage({
  params,
  searchParams,
}: {
  params: Promise<{ sessionId: string }>;
  searchParams: Promise<{ error?: string }>;
}) {
  const { sessionId } = await params;
  const { supabase } = await requireUser();
  const sp = await searchParams;

  const { data: session } = await supabase.from("skill_sessions").select("*").eq("id", sessionId).single();
  if (!session) notFound();

  const [{ data: sessionSkills }, { data: allSkillsData }] = await Promise.all([
    supabase
      .from("session_skills")
      .select("*")
      .eq("skill_session_id", sessionId)
      .order("position", { ascending: true }),
    supabase.from("skills").select("*").order("sport", { ascending: true }).order("name", { ascending: true }),
  ]);

  const skillsInSession = sessionSkills ?? [];
  const allSkills = allSkillsData ?? [];
  const skillById = new Map(allSkills.map((s) => [s.id, s]));

  const skillIds = skillsInSession.map((ss) => ss.skill_id);
  const { data: entries } = skillIds.length
    ? await supabase
        .from("skill_logs")
        .select("*")
        .eq("skill_session_id", sessionId)
        .in("skill_id", skillIds)
        .order("created_at", { ascending: true })
    : { data: [] };

  const entriesBySkillId = new Map<string, typeof entries>();
  for (const entry of entries ?? []) {
    const list = entriesBySkillId.get(entry.skill_id) ?? [];
    list.push(entry);
    entriesBySkillId.set(entry.skill_id, list);
  }

  const sessionSkillList: SessionSkill[] = skillsInSession
    .map((ss) => {
      const skill = skillById.get(ss.skill_id);
      if (!skill) return null;
      return {
        skillId: skill.id,
        name: skill.name,
        subcategory: skill.subcategory,
        logType: skill.log_type,
        entries: (entriesBySkillId.get(skill.id) ?? []).map((e) => ({
          id: e.id,
          data: e.data,
          durationMin: e.duration_min,
          rpe: e.rpe,
          notes: e.notes,
          isConfirmed: e.is_confirmed,
        })),
      };
    })
    .filter((s): s is SessionSkill => s !== null);

  return (
    <div className="space-y-4">
      {sp.error && (
        <p className="rounded-lg border border-red-900/50 bg-red-950/50 px-3 py-2 text-sm text-red-300">{sp.error}</p>
      )}
      <ActiveSkillSession
        sessionId={sessionId}
        sport={session.sport}
        startedAt={session.started_at}
        initialSkills={sessionSkillList}
        allSkills={allSkills}
      />
    </div>
  );
}
