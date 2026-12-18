"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import { Search, ScanBarcode, Loader2, X } from "lucide-react";
import type { MealType } from "@/lib/supabase/types";
import type { FoodSearchResult } from "@/lib/foodDatabase";
import { logQuickAdd, lookupBarcode, searchFoodDatabase } from "./actions";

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

export function FoodSearchLogger({ loggedDate }: { loggedDate: string }) {
  const [mode, setMode] = useState<"closed" | "search" | "barcode">("closed");
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<FoodSearchResult[]>([]);
  const [selected, setSelected] = useState<FoodSearchResult | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();
  const videoRef = useRef<HTMLVideoElement>(null);
  const stopScanRef = useRef<(() => void) | null>(null);

  useEffect(() => {
    const handle = setTimeout(() => {
      if (!query.trim()) {
        setResults([]);
        return;
      }
      startTransition(async () => {
        const result = await searchFoodDatabase(query);
        if (result.ok) {
          setResults(result.results);
          setError(null);
        } else {
          setError(result.error);
        }
      });
    }, 400);
    return () => clearTimeout(handle);
  }, [query]);

  useEffect(() => {
    if (mode !== "barcode") {
      stopScanRef.current?.();
      stopScanRef.current = null;
      return;
    }

    let cancelled = false;
    (async () => {
      const { BrowserMultiFormatReader } = await import("@zxing/browser");
      if (cancelled || !videoRef.current) return;
      const reader = new BrowserMultiFormatReader();
      try {
        const controls = await reader.decodeFromVideoDevice(undefined, videoRef.current, (result) => {
          if (result && !cancelled) {
            const barcode = result.getText();
            controls.stop();
            stopScanRef.current = null;
            setMode("closed");
            startTransition(async () => {
              const lookup = await lookupBarcode(barcode);
              if (lookup.ok) {
                setSelected(lookup.result);
                setError(null);
              } else {
                setError(lookup.error);
              }
              setMode("search");
            });
          }
        });
        stopScanRef.current = () => controls.stop();
      } catch {
        if (!cancelled) setError("Couldn't access the camera for barcode scanning.");
      }
    })();

    return () => {
      cancelled = true;
      stopScanRef.current?.();
      stopScanRef.current = null;
    };
  }, [mode]);

  function reset() {
    setSelected(null);
    setQuery("");
    setResults([]);
    setError(null);
    setMode("closed");
  }

  if (mode === "closed" && !selected) {
    return (
      <div className="card flex flex-wrap items-center gap-2">
        <button type="button" onClick={() => setMode("search")} className="btn-secondary">
          <Search className="h-4 w-4" /> Search foods
        </button>
        <button type="button" onClick={() => setMode("barcode")} className="btn-secondary">
          <ScanBarcode className="h-4 w-4" /> Scan barcode
        </button>
      </div>
    );
  }

  return (
    <div className="card">
      <div className="mb-2 flex items-center justify-between">
        <p className="section-title">
          {mode === "barcode" ? <ScanBarcode className="h-4 w-4 text-zinc-500" /> : <Search className="h-4 w-4 text-zinc-500" />}
          {mode === "barcode" ? "Scan a barcode" : "Search foods"}
        </p>
        <button type="button" onClick={reset} className="text-zinc-500 hover:text-white">
          <X className="h-4 w-4" />
        </button>
      </div>

      {mode === "barcode" && !selected && (
        <div className="aspect-video w-full overflow-hidden rounded-xl bg-black">
          <video ref={videoRef} className="h-full w-full object-cover" muted playsInline />
        </div>
      )}

      {mode === "search" && !selected && (
        <>
          <input
            autoFocus
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="e.g. chicken breast, oatmeal..."
            className="input-field w-full"
          />
          {isPending && (
            <div className="mt-2 flex items-center gap-2 text-sm text-zinc-500">
              <Loader2 className="h-4 w-4 animate-spin" /> Searching...
            </div>
          )}
          {!isPending && results.length > 0 && (
            <div className="mt-2 max-h-64 space-y-1 overflow-y-auto">
              {results.map((r, i) => (
                <button
                  key={i}
                  type="button"
                  onClick={() => setSelected(r)}
                  className="block w-full rounded-lg px-2 py-1.5 text-left text-sm text-zinc-300 hover:bg-white/5"
                >
                  <span className="text-white">{r.name}</span>{" "}
                  <span className="text-zinc-500">
                    — {r.calories} cal ({r.servingLabel})
                  </span>
                </button>
              ))}
            </div>
          )}
        </>
      )}

      {error && <p className="mt-2 text-sm text-red-300">{error}</p>}

      {selected && (
        <form action={logQuickAdd} className="mt-2 space-y-2" onSubmit={reset}>
          <input type="hidden" name="loggedDate" value={loggedDate} />
          <p className="text-sm text-white">{selected.name}</p>
          <div className="flex flex-wrap gap-2">
            <div className="flex flex-col">
              <label className="text-xs text-zinc-500">Name</label>
              <input name="name" defaultValue={selected.name} className="input-field" />
            </div>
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
              <input type="number" name="calories" defaultValue={selected.calories} className="input-field w-16" />
            </div>
            <div className="flex flex-col">
              <label className="text-xs text-zinc-500">P</label>
              <input type="number" name="proteinG" defaultValue={selected.proteinG} className="input-field w-14" />
            </div>
            <div className="flex flex-col">
              <label className="text-xs text-zinc-500">C</label>
              <input type="number" name="carbsG" defaultValue={selected.carbsG} className="input-field w-14" />
            </div>
            <div className="flex flex-col">
              <label className="text-xs text-zinc-500">F</label>
              <input type="number" name="fatG" defaultValue={selected.fatG} className="input-field w-14" />
            </div>
          </div>
          <p className="text-xs text-zinc-600">Per {selected.servingLabel} — edit above if your portion was different.</p>
          <div className="flex gap-2">
            <button type="submit" className="btn-primary !px-3 !py-1.5 text-xs">
              Log it
            </button>
            <button type="button" onClick={reset} className="btn-ghost !px-3 !py-1.5 text-xs">
              Cancel
            </button>
          </div>
        </form>
      )}
    </div>
  );
}
