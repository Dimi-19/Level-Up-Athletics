export interface FoodEstimate {
  name: string;
  servingLabel: string;
  calories: number;
  proteinG: number;
  carbsG: number;
  fatG: number;
  confidenceNote: string;
}

export type AnalyzeResult = { ok: true; estimate: FoodEstimate } | { ok: false; error: string };

const MODEL = "claude-sonnet-5-5";

const PROMPT = `You are a nutrition-estimation assistant inside a food-logging app. Look at this photo of food and estimate its nutrition.

Respond with ONLY a single JSON object, no markdown fences, no other text, matching exactly this shape:
{"name": string, "servingLabel": string, "calories": number, "proteinG": number, "carbsG": number, "fatG": number, "confidenceNote": string}

Rules:
- "name" is a short, natural name for what's in the photo (e.g. "Grilled chicken breast with rice and broccoli").
- "servingLabel" describes the portion you estimated (e.g. "1 plate", "12 oz", "2 slices").
- calories/proteinG/carbsG/fatG are your best-effort estimate for the whole visible portion, as plain numbers (grams for macros).
- "confidenceNote" is one short sentence flagging anything uncertain (hidden oils/sauces, unclear portion size, etc.) so the athlete knows to double-check before logging. If you are reasonably confident, say so briefly instead.
- If the image does not show food at all, set name to "Not food" and all numeric fields to 0, and explain why in confidenceNote.`;

export async function analyzeFoodPhoto(base64Data: string, mediaType: string): Promise<AnalyzeResult> {
  const apiKey = process.env.ANTHROPIC_API_KEY;
  if (!apiKey) {
    return {
      ok: false,
      error:
        "Photo scanning isn't set up yet — add an ANTHROPIC_API_KEY to your environment variables to enable it.",
    };
  }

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
        max_tokens: 500,
        messages: [
          {
            role: "user",
            content: [
              { type: "image", source: { type: "base64", media_type: mediaType, data: base64Data } },
              { type: "text", text: PROMPT },
            ],
          },
        ],
      }),
    });
  } catch {
    return { ok: false, error: "Couldn't reach the vision API. Check your connection and try again." };
  }

  if (!response.ok) {
    const body = await response.text().catch(() => "");
    if (response.status === 401) {
      return { ok: false, error: "The ANTHROPIC_API_KEY is invalid or expired." };
    }
    return { ok: false, error: `Vision API error (${response.status}): ${body.slice(0, 200)}` };
  }

  const payload = await response.json();
  const text: string | undefined = payload?.content?.[0]?.text;
  if (!text) {
    return { ok: false, error: "The vision API returned an empty response." };
  }

  const jsonMatch = text.match(/\{[\s\S]*\}/);
  if (!jsonMatch) {
    return { ok: false, error: "Couldn't parse a nutrition estimate from the response." };
  }

  try {
    const parsed = JSON.parse(jsonMatch[0]);
    return {
      ok: true,
      estimate: {
        name: String(parsed.name ?? "Unknown food"),
        servingLabel: String(parsed.servingLabel ?? "1 serving"),
        calories: Math.max(0, Math.round(Number(parsed.calories) || 0)),
        proteinG: Math.max(0, Math.round(Number(parsed.proteinG) || 0)),
        carbsG: Math.max(0, Math.round(Number(parsed.carbsG) || 0)),
        fatG: Math.max(0, Math.round(Number(parsed.fatG) || 0)),
        confidenceNote: String(parsed.confidenceNote ?? ""),
      },
    };
  } catch {
    return { ok: false, error: "Couldn't parse a nutrition estimate from the response." };
  }
}
