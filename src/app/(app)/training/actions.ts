"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import type { LogTypeCode, SkillLogData } from "@/lib/supabase/types";
import { LOG_TYPES } from "@/lib/logTypes";

const PATH = "/training";

function fail(error: { message: string }): never {
  redirect(`${PATH}?error=${encodeURIComponent(error.message)}`);
}

export async function addSkill(formData: FormData) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  const sport = String(formData.get("sport") ?? "").trim();
  const name = String(formData.get("name") ?? "").trim();
  const logType = String(formData.get("logType") ?? "") as LogTypeCode;

  if (!sport || !name) fail({ message: "Sport and skill name are required." });
  if (!LOG_TYPES[logType]) fail({ message: "Pick a valid log type." });

  const { error } = await supabase.from("skills").insert({
    sport,
    name,
    log_type: logType,
    created_by: user.id,
  });

  if (error) fail(error);
  revalidatePath(PATH);
}

export async function deleteSkill(id: string) {
  const supabase = await createClient();
  const { error } = await supabase.from("skills").delete().eq("id", id);
  if (error) fail(error);
  revalidatePath(PATH);
}

export async function logSkill(formData: FormData) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  const skillId = String(formData.get("skillId") ?? "");
  const loggedDate = String(formData.get("loggedDate") ?? "") || new Date().toISOString().slice(0, 10);
  const durationRaw = String(formData.get("durationMin") ?? "");
  const rpeRaw = String(formData.get("rpe") ?? "");
  const notes = String(formData.get("notes") ?? "").trim() || null;
  const videoUrl = String(formData.get("videoUrl") ?? "").trim() || null;
  const logType = String(formData.get("logType") ?? "") as LogTypeCode;

  if (!skillId) fail({ message: "Pick a skill to log." });

  const fieldDefs = LOG_TYPES[logType]?.fields ?? [];
  const data: SkillLogData = {};
  for (const field of fieldDefs) {
    const raw = formData.get(field.key);
    if (raw == null || raw === "") continue;
    data[field.key] = field.type === "number" ? Number(raw) : String(raw);
  }

  const { error } = await supabase.from("skill_logs").insert({
    user_id: user.id,
    skill_id: skillId,
    logged_date: loggedDate,
    duration_min: durationRaw ? Number(durationRaw) : null,
    rpe: rpeRaw ? Number(rpeRaw) : null,
    data,
    notes,
    video_url: videoUrl,
  });

  if (error) fail(error);
  revalidatePath(PATH);
}

export async function deleteSkillLog(id: string) {
  const supabase = await createClient();
  const { error } = await supabase.from("skill_logs").delete().eq("id", id);
  if (error) fail(error);
  revalidatePath(PATH);
}
