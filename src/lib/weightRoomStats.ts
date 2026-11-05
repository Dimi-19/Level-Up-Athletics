import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database, SetType } from "@/lib/supabase/types";

type Client = SupabaseClient<Database>;
type ScoredSet = { weight: number | null; reps: number | null; set_type: SetType };

export async function getConfirmedSetsByExercise(
  client: Client,
  exerciseIds?: string[],
): Promise<Map<string, ScoredSet[]>> {
  let sessionExerciseQuery = client.from("session_exercises").select("id, exercise_id");
  if (exerciseIds && exerciseIds.length > 0) {
    sessionExerciseQuery = sessionExerciseQuery.in("exercise_id", exerciseIds);
  }
  const { data: sessionExercises } = await sessionExerciseQuery;

  const result = new Map<string, ScoredSet[]>();
  if (!sessionExercises || sessionExercises.length === 0) return result;

  const exerciseIdBySessionExerciseId = new Map(sessionExercises.map((se) => [se.id, se.exercise_id]));
  const sessionExerciseIds = sessionExercises.map((se) => se.id);

  const { data: sets } = await client
    .from("session_sets")
    .select("session_exercise_id, weight, reps, set_type")
    .in("session_exercise_id", sessionExerciseIds)
    .eq("is_confirmed", true);

  for (const set of sets ?? []) {
    const exerciseId = exerciseIdBySessionExerciseId.get(set.session_exercise_id);
    if (!exerciseId) continue;
    const list = result.get(exerciseId) ?? [];
    list.push({ weight: set.weight, reps: set.reps, set_type: set.set_type });
    result.set(exerciseId, list);
  }

  return result;
}

export async function getOverallVolumeScore(client: Client): Promise<number> {
  const setsByExercise = await getConfirmedSetsByExercise(client);
  let total = 0;
  for (const sets of setsByExercise.values()) {
    total += sets
      .filter((s) => s.set_type !== "warmup")
      .reduce((sum, s) => sum + (s.weight ?? 0) * (s.reps ?? 0), 0);
  }
  return total;
}

export interface DatedSet {
  date: string;
  weight: number | null;
  reps: number | null;
  set_type: SetType;
}

export async function getAllSetsWithDates(client: Client): Promise<DatedSet[]> {
  return getExerciseHistory(client);
}

export async function getExerciseHistory(client: Client, exerciseId?: string): Promise<DatedSet[]> {
  let query = client.from("session_exercises").select("id, session_id");
  if (exerciseId) query = query.eq("exercise_id", exerciseId);
  const { data: sessionExercises } = await query;

  if (!sessionExercises || sessionExercises.length === 0) return [];

  const sessionIds = Array.from(new Set(sessionExercises.map((se) => se.session_id)));
  const { data: sessions } = await client.from("workout_sessions").select("id, started_at").in("id", sessionIds);
  const dateBySessionId = new Map((sessions ?? []).map((s) => [s.id, s.started_at.slice(0, 10)]));
  const dateBySessionExerciseId = new Map(
    sessionExercises.map((se) => [se.id, dateBySessionId.get(se.session_id) ?? null]),
  );

  const sessionExerciseIds = sessionExercises.map((se) => se.id);
  const { data: sets } = await client
    .from("session_sets")
    .select("session_exercise_id, weight, reps, set_type")
    .in("session_exercise_id", sessionExerciseIds)
    .eq("is_confirmed", true);

  const result: DatedSet[] = [];
  for (const set of sets ?? []) {
    const date = dateBySessionExerciseId.get(set.session_exercise_id);
    if (!date) continue;
    result.push({ date, weight: set.weight, reps: set.reps, set_type: set.set_type });
  }

  return result.sort((a, b) => a.date.localeCompare(b.date));
}
