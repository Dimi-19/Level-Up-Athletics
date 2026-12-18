"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import type { SkillLogData } from "@/lib/supabase/types";

async function currentUserId() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login");
  return { supabase, userId: user.id };
}

function fail(message: string): never {
  redirect(`/training?error=${encodeURIComponent(message)}`);
}

function failSession(sessionId: string, message: string): never {
  redirect(`/training/session/${sessionId}?error=${encodeURIComponent(message)}`);
}

export async function startSkillSession(formData: FormData) {
  const { supabase, userId } = await currentUserId();
  const sport = String(formData.get("sport") ?? "").trim();
  if (!sport) fail("Pick a sport to start a session.");

  const { data: session, error } = await supabase
    .from("skill_sessions")
    .insert({ user_id: userId, sport })
    .select("id")
    .single();
  if (error || !session) fail(error?.message ?? "Could not start session");

  redirect(`/training/session/${session.id}`);
}

export async function addSkillsToSession(sessionId: string, skillIds: string[]) {
  const { supabase } = await currentUserId();
  if (skillIds.length === 0) return;

  const { data: existing } = await supabase
    .from("session_skills")
    .select("position")
    .eq("skill_session_id", sessionId)
    .order("position", { ascending: false })
    .limit(1);

  const startPosition = (existing?.[0]?.position ?? -1) + 1;

  const { error } = await supabase.from("session_skills").insert(
    skillIds.map((skillId, index) => ({
      skill_session_id: sessionId,
      skill_id: skillId,
      position: startPosition + index,
    })),
  );

  if (error) failSession(sessionId, error.message);
  revalidatePath(`/training/session/${sessionId}`);
}

export async function addSkillEntry(sessionId: string, skillId: string) {
  const { supabase, userId } = await currentUserId();
  const { error } = await supabase.from("skill_logs").insert({
    user_id: userId,
    skill_id: skillId,
    skill_session_id: sessionId,
    data: {},
    is_confirmed: false,
  });
  if (error) failSession(sessionId, error.message);
  revalidatePath(`/training/session/${sessionId}`);
}

export async function confirmSkillEntry(
  sessionId: string,
  entryId: string,
  payload: { data: SkillLogData; durationMin: number | null; rpe: number | null; notes: string | null },
) {
  const { supabase } = await currentUserId();
  const { error } = await supabase
    .from("skill_logs")
    .update({
      data: payload.data,
      duration_min: payload.durationMin,
      rpe: payload.rpe,
      notes: payload.notes,
      is_confirmed: true,
    })
    .eq("id", entryId);
  if (error) failSession(sessionId, error.message);
  revalidatePath(`/training/session/${sessionId}`);
}

export async function deleteSkillEntry(sessionId: string, entryId: string) {
  const { supabase } = await currentUserId();
  const { error } = await supabase.from("skill_logs").delete().eq("id", entryId);
  if (error) failSession(sessionId, error.message);
  revalidatePath(`/training/session/${sessionId}`);
}

export async function endSkillSession(sessionId: string) {
  const { supabase } = await currentUserId();
  const { error } = await supabase
    .from("skill_sessions")
    .update({ ended_at: new Date().toISOString() })
    .eq("id", sessionId);
  if (error) failSession(sessionId, error.message);
  revalidatePath("/training");
  redirect("/training");
}
