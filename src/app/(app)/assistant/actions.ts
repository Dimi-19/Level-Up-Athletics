"use server";

const MODEL = "claude-sonnet-5-5";

const SYSTEM_PROMPT = `You are the in-app assistant for Level Up Athletics, a personal athlete training app. It has these tabs: Home (dashboard), Profile, Stats, Training (sport-specific skill drills, logged by type), Weight Room (lift logging with rank progression), Running (manual run logging, GPS map tracking), Nutrition (food diary, AI photo scanning), Film Study (game film with timestamped notes), Motivation (quotes/videos), Schedule (personal weekly planner), Badges (earned milestones), The Secret Ingredient (a shareable Verified Athlete Passport), Community (teams/roster), and Settings.

Help the athlete with: navigating the app, understanding a feature, general training/nutrition/recovery advice, and interpreting their own stats if they share them. Keep answers short and practical — this is a mobile chat widget, not an essay. If asked something outside fitness/the app (e.g. medical diagnosis, something dangerous), say so plainly and suggest a qualified professional instead.`;

export type ChatMessage = { role: "user" | "assistant"; content: string };
export type AskResult = { ok: true; reply: string } | { ok: false; error: string };

export async function askAssistant(history: ChatMessage[]): Promise<AskResult> {
  const apiKey = process.env.ANTHROPIC_API_KEY;
  if (!apiKey) {
    return {
      ok: false,
      error: "The assistant isn't set up yet — add an ANTHROPIC_API_KEY to your environment variables to enable it.",
    };
  }

  const trimmed = history.slice(-20);

  let response: Response;
  try {
    response = await fetch("https://api.anthropic.com/v1/messages", {
      method: "POST",
      headers: {
        "content-type": "application/json",
        "x-api-key": apiKey,
        "anthropic-version": "2023-06-01",
      },
      body: JSON.stringify({
        model: MODEL,
        max_tokens: 600,
        system: SYSTEM_PROMPT,
        messages: trimmed.map((m) => ({ role: m.role, content: m.content })),
      }),
    });
  } catch {
    return { ok: false, error: "Couldn't reach the assistant. Check your connection and try again." };
  }

  if (!response.ok) {
    if (response.status === 401) return { ok: false, error: "The ANTHROPIC_API_KEY is invalid or expired." };
    const body = await response.text().catch(() => "");
    return { ok: false, error: `Assistant error (${response.status}): ${body.slice(0, 200)}` };
  }

  const payload = await response.json();
  const text: string | undefined = payload?.content?.[0]?.text;
  if (!text) return { ok: false, error: "The assistant returned an empty response." };

  return { ok: true, reply: text };
}
