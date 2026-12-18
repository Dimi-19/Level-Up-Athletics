"use client";

import { useRef, useState, useTransition } from "react";
import { Camera, Loader2, RotateCcw, TriangleAlert } from "lucide-react";
import type { MealType } from "@/lib/supabase/types";
import { logQuickAdd, scanFoodPhoto } from "./actions";
import type { FoodEstimate } from "@/lib/foodVision";

const MEAL_TYPES: { value: MealType; label: string }[] = [
  { value: "breakfast", label: "Breakfast" },
  { value: "lunch", label: "Lunch" },
  { value: "dinner", label: "Dinner" },
  { value: "snack", label: "Snacks" },
];

function inferMealType(): MealType {
  const hour = new Date().getHours();
  if (hour < 10) return "breakfast";
  if (hour < 15) return "lunch";
  if (hour < 20) return "dinner";
  return "snack";
}

export function PhotoFoodLogger({ loggedDate }: { loggedDate: string }) {
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [estimate, setEstimate] = useState<FoodEstimate | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();
  const inputRef = useRef<HTMLInputElement>(null);

  function reset() {
    setPreviewUrl(null);
    setEstimate(null);
    setError(null);
    if (inputRef.current) inputRef.current.value = "";
  }

  function handleFile(file: File) {
    setError(null);
    setEstimate(null);
    setPreviewUrl(URL.createObjectURL(file));

    const formData = new FormData();
    formData.set("photo", file);

    startTransition(async () => {
      const result = await scanFoodPhoto(formData);
      if (result.ok) {
        setEstimate(result.estimate);
      } else {
        setError(result.error);
      }
    });
  }

  if (!previewUrl) {
    return (
      <div className="card-accent flex flex-col items-center gap-2 text-center">
        <Camera className="h-6 w-6 text-emerald-400" />
        <p className="text-sm font-medium text-white">Scan a food photo</p>
        <p className="text-xs text-zinc-400">Point your camera at a meal and get an instant macro estimate.</p>
        <label className="btn-primary mt-1 cursor-pointer">
          <Camera className="h-4 w-4" /> Take or upload a photo
          <input
            ref={inputRef}
            type="file"
            accept="image/*"
            capture="environment"
            className="hidden"
            onChange={(e) => {
              const file = e.target.files?.[0];
              if (file) handleFile(file);
            }}
          />
        </label>
        <p className="text-[11px] text-zinc-600">Uses an AI vision model — needs ANTHROPIC_API_KEY configured.</p>
      </div>
    );
  }

  return (
    <div className="card">
      <div className="flex gap-4">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={previewUrl} alt="Scanned food" className="h-28 w-28 shrink-0 rounded-xl object-cover" />
        <div className="min-w-0 flex-1">
          {isPending && (
            <div className="flex items-center gap-2 text-sm text-zinc-400">
              <Loader2 className="h-4 w-4 animate-spin" /> Analyzing photo...
            </div>
          )}

          {error && !isPending && (
            <div className="space-y-2">
              <p className="flex items-start gap-1.5 text-sm text-red-300">
                <TriangleAlert className="mt-0.5 h-4 w-4 shrink-0" /> {error}
              </p>
              <button type="button" onClick={reset} className="btn-secondary !px-3 !py-1.5 text-xs">
                <RotateCcw className="h-3.5 w-3.5" /> Try again
              </button>
            </div>
          )}

          {estimate && !isPending && (
            <form action={logQuickAdd} className="space-y-2" onSubmit={reset}>
              <input type="hidden" name="loggedDate" value={loggedDate} />
              <div>
                <label className="text-xs text-zinc-500">Name</label>
                <input name="name" defaultValue={estimate.name} required className="input-field w-full" />
              </div>
              <div className="flex flex-wrap gap-2">
                <div className="flex flex-col">
                  <label className="text-xs text-zinc-500">Meal</label>
                  <select name="mealType" defaultValue={inferMealType()} className="input-field">
                    {MEAL_TYPES.map((m) => (
                      <option key={m.value} value={m.value}>
                        {m.label}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="flex flex-col">
                  <label className="text-xs text-zinc-500">Cal</label>
                  <input type="number" name="calories" defaultValue={estimate.calories} min="0" className="input-field w-16" />
                </div>
                <div className="flex flex-col">
                  <label className="text-xs text-zinc-500">P</label>
                  <input type="number" name="proteinG" defaultValue={estimate.proteinG} min="0" className="input-field w-14" />
                </div>
                <div className="flex flex-col">
                  <label className="text-xs text-zinc-500">C</label>
                  <input type="number" name="carbsG" defaultValue={estimate.carbsG} min="0" className="input-field w-14" />
                </div>
                <div className="flex flex-col">
                  <label className="text-xs text-zinc-500">F</label>
                  <input type="number" name="fatG" defaultValue={estimate.fatG} min="0" className="input-field w-14" />
                </div>
              </div>
              {estimate.confidenceNote && <p className="text-xs italic text-zinc-500">{estimate.confidenceNote}</p>}
              <div className="flex gap-2 pt-1">
                <button type="submit" className="btn-primary !px-3 !py-1.5 text-xs">
                  Log it
                </button>
                <button type="button" onClick={reset} className="btn-ghost !px-3 !py-1.5 text-xs">
                  Discard
                </button>
              </div>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
