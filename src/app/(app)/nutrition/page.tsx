import Link from "next/link";
import { Apple, ChevronLeft, ChevronRight, UtensilsCrossed } from "lucide-react";
import { requireUser } from "@/lib/auth";
import type { MealType } from "@/lib/supabase/types";
import { ProgressRing } from "@/components/ui/ProgressRing";
import { LineChart, type LineChartPoint } from "../weight-room/LineChart";
import { PhotoFoodLogger } from "./PhotoFoodLogger";
import { FoodSearchLogger } from "./FoodSearchLogger";
import { addFood, deleteFood, deleteMealLog, logQuickAdd, logSavedFood } from "./actions";

const MACRO_COLORS: Record<string, string> = {
  Calories: "#10b981",
  Protein: "#38bdf8",
  Carbs: "#f59e0b",
  Fat: "#f472b6",
};

const MEAL_TYPES: { value: MealType; label: string }[] = [
  { value: "breakfast", label: "Breakfast" },
  { value: "lunch", label: "Lunch" },
  { value: "dinner", label: "Dinner" },
  { value: "snack", label: "Snacks" },
];

function shiftDate(date: string, days: number): string {
  const d = new Date(`${date}T00:00:00`);
  d.setDate(d.getDate() + days);
  return d.toISOString().slice(0, 10);
}

function formatDateLabel(date: string): string {
  const today = new Date().toISOString().slice(0, 10);
  const yesterday = shiftDate(today, -1);
  const tomorrow = shiftDate(today, 1);
  if (date === today) return "Today";
  if (date === yesterday) return "Yesterday";
  if (date === tomorrow) return "Tomorrow";
  return new Date(`${date}T00:00:00`).toLocaleDateString(undefined, {
    weekday: "short",
    month: "short",
    day: "numeric",
  });
}

export default async function NutritionPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string; date?: string }>;
}) {
  const { supabase, user, profile } = await requireUser();
  const params = await searchParams;
  const date = params.date && /^\d{4}-\d{2}-\d{2}$/.test(params.date) ? params.date : new Date().toISOString().slice(0, 10);

  const thirtyDaysAgo = shiftDate(new Date().toISOString().slice(0, 10), -29);

  const [{ data: logs }, { data: foods }, { data: recentLogs }] = await Promise.all([
    supabase
      .from("meal_logs")
      .select("*")
      .eq("user_id", user.id)
      .eq("logged_date", date)
      .order("created_at", { ascending: true }),
    supabase.from("foods").select("*").eq("user_id", user.id).order("name", { ascending: true }),
    supabase
      .from("meal_logs")
      .select("logged_date, calories")
      .eq("user_id", user.id)
      .gte("logged_date", thirtyDaysAgo),
  ]);

  const mealLogs = logs ?? [];
  const myFoods = foods ?? [];

  const totals = mealLogs.reduce(
    (acc, log) => ({
      calories: acc.calories + log.calories,
      protein: acc.protein + log.protein_g,
      carbs: acc.carbs + log.carbs_g,
      fat: acc.fat + log.fat_g,
    }),
    { calories: 0, protein: 0, carbs: 0, fat: 0 },
  );

  const targets = {
    calories: profile?.nutrition_calories ?? null,
    protein: profile?.nutrition_protein_g ?? null,
    carbs: profile?.nutrition_carbs_g ?? null,
    fat: profile?.nutrition_fat_g ?? null,
  };

  const caloriesByDay = new Map<string, number>();
  for (const log of recentLogs ?? []) {
    caloriesByDay.set(log.logged_date, (caloriesByDay.get(log.logged_date) ?? 0) + log.calories);
  }
  const caloriesSeries: LineChartPoint[] = Array.from(caloriesByDay.entries())
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([day, value]) => ({ date: day, value }));

  return (
    <div className="space-y-8">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="flex items-center gap-2 text-2xl font-bold text-white">
            <Apple className="h-6 w-6 text-pink-400" /> Nutrition
          </h1>
          <p className="mt-1 text-sm text-zinc-400">Log meals against your daily targets.</p>
        </div>
        <div className="flex items-center gap-2">
          <Link
            href={`/nutrition?date=${shiftDate(date, -1)}`}
            className="rounded-lg border border-white/10 p-1.5 text-zinc-300 transition hover:border-white/20 hover:text-white"
          >
            <ChevronLeft className="h-4 w-4" />
          </Link>
          <span className="min-w-[120px] text-center text-sm font-medium text-white">{formatDateLabel(date)}</span>
          <Link
            href={`/nutrition?date=${shiftDate(date, 1)}`}
            className="rounded-lg border border-white/10 p-1.5 text-zinc-300 transition hover:border-white/20 hover:text-white"
          >
            <ChevronRight className="h-4 w-4" />
          </Link>
        </div>
      </div>

      {params.error && (
        <p className="rounded-lg border border-red-900/50 bg-red-950/50 px-3 py-2 text-sm text-red-300">{params.error}</p>
      )}

      <PhotoFoodLogger loggedDate={date} />
      <FoodSearchLogger loggedDate={date} />

      <div className="grid gap-3 sm:grid-cols-4">
        <TotalCard label="Calories" value={totals.calories} target={targets.calories} unit="" />
        <TotalCard label="Protein" value={totals.protein} target={targets.protein} unit="g" />
        <TotalCard label="Carbs" value={totals.carbs} target={targets.carbs} unit="g" />
        <TotalCard label="Fat" value={totals.fat} target={targets.fat} unit="g" />
      </div>

      {!targets.calories && (
        <p className="text-sm text-zinc-500">
          No macro targets set yet.{" "}
          <Link href="/settings" className="text-emerald-400 hover:underline">
            Set them in Settings
          </Link>{" "}
          to see progress bars.
        </p>
      )}

      <div className="card">
        <h2 className="section-title">
          <Apple className="h-4 w-4 text-zinc-500" /> Calories trend
        </h2>
        <p className="mb-2 text-xs text-zinc-500">Daily total, last 30 days — accountability over time.</p>
        <LineChart data={caloriesSeries} unit="" color="#10b981" targetValue={targets.calories ?? undefined} />
      </div>

      <div className="space-y-6">
        {MEAL_TYPES.map((meal) => {
          const entries = mealLogs.filter((log) => log.meal_type === meal.value);
          const mealTotal = entries.reduce((sum, e) => sum + e.calories, 0);
          return (
            <div key={meal.value} className="card">
              <div className="flex items-center justify-between">
                <h2 className="section-title">
                  <UtensilsCrossed className="h-4 w-4 text-zinc-500" /> {meal.label}
                </h2>
                <span className="text-sm text-zinc-500">{mealTotal} cal</span>
              </div>

              <div className="mt-3 space-y-2">
                {entries.length === 0 ? (
                  <p className="text-sm text-zinc-600">No items logged.</p>
                ) : (
                  entries.map((log) => (
                    <div
                      key={log.id}
                      className="flex items-center justify-between rounded-xl border border-white/5 bg-black/30 px-3 py-2"
                    >
                      <div>
                        <p className="text-sm text-white">{log.name}</p>
                        <p className="text-xs text-zinc-500">
                          {log.calories} cal · {log.protein_g}p / {log.carbs_g}c / {log.fat_g}f
                          {log.servings !== 1 ? ` · ${log.servings}x` : ""}
                        </p>
                      </div>
                      <form action={deleteMealLog.bind(null, log.id)}>
                        <button type="submit" className="text-xs text-zinc-600 hover:text-red-400">
                          Remove
                        </button>
                      </form>
                    </div>
                  ))
                )}
              </div>

              <details className="mt-3">
                <summary className="cursor-pointer text-sm text-emerald-400 hover:underline">+ Log food</summary>
                <div className="mt-3 space-y-4">
                  {myFoods.length > 0 && (
                    <form action={logSavedFood} className="flex flex-wrap items-end gap-2">
                      <input type="hidden" name="loggedDate" value={date} />
                      <input type="hidden" name="mealType" value={meal.value} />
                      <div className="flex flex-col">
                        <label className="text-xs text-zinc-500">Saved food</label>
                        <select
                          name="foodId"
                          required
                          className="input-field"
                        >
                          {myFoods.map((food) => (
                            <option key={food.id} value={food.id}>
                              {food.name} ({food.calories} cal / {food.serving_label})
                            </option>
                          ))}
                        </select>
                      </div>
                      <div className="flex flex-col">
                        <label className="text-xs text-zinc-500">Servings</label>
                        <input
                          type="number"
                          name="servings"
                          step="0.25"
                          min="0.25"
                          defaultValue={1}
                          className="input-field w-20"
                        />
                      </div>
                      <button type="submit" className="btn-primary !px-3 !py-1.5">
                        Add
                      </button>
                    </form>
                  )}

                  <form action={logQuickAdd} className="flex flex-wrap items-end gap-2">
                    <input type="hidden" name="loggedDate" value={date} />
                    <input type="hidden" name="mealType" value={meal.value} />
                    <div className="flex flex-col">
                      <label className="text-xs text-zinc-500">Quick add name</label>
                      <input
                        type="text"
                        name="name"
                        required
                        placeholder="e.g. Protein bar"
                        className="input-field"
                      />
                    </div>
                    <div className="flex flex-col">
                      <label className="text-xs text-zinc-500">Cal</label>
                      <input
                        type="number"
                        name="calories"
                        min="0"
                        className="input-field w-16"
                      />
                    </div>
                    <div className="flex flex-col">
                      <label className="text-xs text-zinc-500">P</label>
                      <input
                        type="number"
                        name="proteinG"
                        min="0"
                        className="input-field w-14"
                      />
                    </div>
                    <div className="flex flex-col">
                      <label className="text-xs text-zinc-500">C</label>
                      <input
                        type="number"
                        name="carbsG"
                        min="0"
                        className="input-field w-14"
                      />
                    </div>
                    <div className="flex flex-col">
                      <label className="text-xs text-zinc-500">F</label>
                      <input
                        type="number"
                        name="fatG"
                        min="0"
                        className="input-field w-14"
                      />
                    </div>
                    <button type="submit" className="btn-secondary !px-3 !py-1.5">
                      Add
                    </button>
                  </form>
                </div>
              </details>
            </div>
          );
        })}
      </div>

      <div className="card">
        <h2 className="font-semibold text-white">My foods</h2>
        <p className="mt-1 text-sm text-zinc-500">
          Build your own library so logging is one tap. Weight trend lives on the{" "}
          <Link href="/weight-room/progress" className="text-emerald-400 hover:underline">
            Progress tab
          </Link>
          .
        </p>

        <div className="mt-3 space-y-2">
          {myFoods.length === 0 ? (
            <p className="text-sm text-zinc-600">No foods saved yet.</p>
          ) : (
            myFoods.map((food) => (
              <div
                key={food.id}
                className="flex items-center justify-between rounded-xl border border-white/5 bg-black/30 px-3 py-2"
              >
                <div>
                  <p className="text-sm text-white">{food.name}</p>
                  <p className="text-xs text-zinc-500">
                    {food.calories} cal · {food.protein_g}p / {food.carbs_g}c / {food.fat_g}f per {food.serving_label}
                  </p>
                </div>
                <form action={deleteFood.bind(null, food.id)}>
                  <button type="submit" className="text-xs text-zinc-600 hover:text-red-400">
                    Delete
                  </button>
                </form>
              </div>
            ))
          )}
        </div>

        <details className="mt-4">
          <summary className="cursor-pointer text-sm text-emerald-400 hover:underline">+ Add a food</summary>
          <form action={addFood} className="mt-3 flex flex-wrap items-end gap-2">
            <div className="flex flex-col">
              <label className="text-xs text-zinc-500">Name</label>
              <input
                type="text"
                name="name"
                required
                className="input-field"
              />
            </div>
            <div className="flex flex-col">
              <label className="text-xs text-zinc-500">Serving label</label>
              <input
                type="text"
                name="servingLabel"
                placeholder="1 cup"
                className="input-field w-28"
              />
            </div>
            <div className="flex flex-col">
              <label className="text-xs text-zinc-500">Cal</label>
              <input
                type="number"
                name="calories"
                min="0"
                className="input-field w-16"
              />
            </div>
            <div className="flex flex-col">
              <label className="text-xs text-zinc-500">P</label>
              <input
                type="number"
                name="proteinG"
                min="0"
                className="input-field w-14"
              />
            </div>
            <div className="flex flex-col">
              <label className="text-xs text-zinc-500">C</label>
              <input
                type="number"
                name="carbsG"
                min="0"
                className="input-field w-14"
              />
            </div>
            <div className="flex flex-col">
              <label className="text-xs text-zinc-500">F</label>
              <input
                type="number"
                name="fatG"
                min="0"
                className="input-field w-14"
              />
            </div>
            <button type="submit" className="btn-primary !px-3 !py-1.5">
              Save food
            </button>
          </form>
        </details>
      </div>
    </div>
  );
}

function TotalCard({ label, value, target, unit }: { label: string; value: number; target: number | null; unit: string }) {
  const color = MACRO_COLORS[label] ?? "#10b981";
  return (
    <div className="card flex items-center gap-3">
      <ProgressRing value={value} max={target ?? 1} color={color} size={56} strokeWidth={5}>
        <span className="text-[11px] font-semibold text-white">{value}</span>
      </ProgressRing>
      <div>
        <p className="text-xs uppercase text-zinc-500">{label}</p>
        <p className="text-sm font-medium text-white">
          {target ? (
            <>
              {value}
              {unit} <span className="text-zinc-500">/ {target}{unit}</span>
            </>
          ) : (
            `${value}${unit}`
          )}
        </p>
      </div>
    </div>
  );
}
