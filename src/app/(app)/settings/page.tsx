import { Settings, Lock, Ruler, Bell, Link2, Apple, Shield, Activity } from "lucide-react";
import { requireUser } from "@/lib/auth";
import {
  updateUnits,
  updateNotifications,
  updateIntegrations,
  updateNutritionTargets,
  updateVisibility,
  changePassword,
} from "./actions";
import { connectWhoop, disconnectWhoop } from "./whoop-actions";

export default async function SettingsPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string; notice?: string }>;
}) {
  const { supabase, user, profile } = await requireUser();
  const params = await searchParams;

  const { data: whoopConnection } = await supabase
    .from("whoop_connections")
    .select("connected_at")
    .eq("user_id", user.id)
    .maybeSingle();

  return (
    <div className="space-y-8">
      <div>
        <h1 className="flex items-center gap-2 text-2xl font-bold text-white">
          <Settings className="h-6 w-6 text-zinc-400" /> Settings
        </h1>
        <p className="mt-1 text-sm text-zinc-400">Configuration you set once and rarely touch.</p>
      </div>

      {params.notice && (
        <p className="rounded-lg border border-emerald-900/50 bg-emerald-950/50 px-3 py-2 text-sm text-emerald-300">
          {params.notice}
        </p>
      )}
      {params.error && (
        <p className="rounded-lg border border-red-900/50 bg-red-950/50 px-3 py-2 text-sm text-red-300">
          {params.error}
        </p>
      )}

      <section className="card !p-5">
        <h2 className="section-title">
          <Lock className="h-4 w-4 text-zinc-500" /> Account
        </h2>
        <p className="mt-1 text-sm text-zinc-400">{user.email}</p>
        <form action={changePassword} className="mt-4 grid gap-3 sm:grid-cols-2">
          <div>
            <label className="block text-sm font-medium text-zinc-300">New password</label>
            <input
              type="password"
              name="password"
              minLength={6}
              required
              className="input-field mt-1 w-full"
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-zinc-300">Confirm password</label>
            <input
              type="password"
              name="confirmPassword"
              minLength={6}
              required
              className="input-field mt-1 w-full"
            />
          </div>
          <div className="sm:col-span-2">
            <button type="submit" className="btn-secondary">
              Update password
            </button>
          </div>
        </form>
      </section>

      <section className="card !p-5">
        <h2 className="section-title">
          <Ruler className="h-4 w-4 text-zinc-500" /> Units
        </h2>
        <form action={updateUnits} className="mt-4 grid gap-3 sm:grid-cols-3">
          <div>
            <label className="block text-sm font-medium text-zinc-300">Weight</label>
            <select
              name="unitsWeight"
              defaultValue={profile?.units_weight ?? "lb"}
              className="input-field mt-1 w-full"
            >
              <option value="lb">lb</option>
              <option value="kg">kg</option>
            </select>
          </div>
          <div>
            <label className="block text-sm font-medium text-zinc-300">Distance</label>
            <select
              name="unitsDistance"
              defaultValue={profile?.units_distance ?? "mi"}
              className="input-field mt-1 w-full"
            >
              <option value="mi">mi</option>
              <option value="km">km</option>
            </select>
          </div>
          <div>
            <label className="block text-sm font-medium text-zinc-300">Time format</label>
            <select
              name="timeFormat"
              defaultValue={profile?.time_format ?? "12h"}
              className="input-field mt-1 w-full"
            >
              <option value="12h">12-hour</option>
              <option value="24h">24-hour</option>
            </select>
          </div>
          <div className="sm:col-span-3">
            <button type="submit" className="btn-secondary">
              Save units
            </button>
          </div>
        </form>
      </section>

      <section className="card !p-5">
        <h2 className="section-title">
          <Bell className="h-4 w-4 text-zinc-500" /> Notifications
        </h2>
        <p className="mt-1 text-sm text-zinc-500">Off by default — turn on what you actually want to hear about.</p>
        <form action={updateNotifications} className="mt-4 space-y-2">
          <label className="flex items-center gap-2 text-sm text-zinc-300">
            <input type="checkbox" name="sessionReminders" defaultChecked={profile?.notif_session_reminders} />
            Session reminders
          </label>
          <label className="flex items-center gap-2 text-sm text-zinc-300">
            <input type="checkbox" name="badgeAlerts" defaultChecked={profile?.notif_badge_alerts} />
            Badge alerts
          </label>
          <label className="flex items-center gap-2 text-sm text-zinc-300">
            <input type="checkbox" name="missedSession" defaultChecked={profile?.notif_missed_session} />
            Missed-session nudges
          </label>
          <button type="submit" className="btn-secondary mt-2">
            Save notifications
          </button>
        </form>
      </section>

      <section className="card !p-5">
        <h2 className="section-title">
          <Link2 className="h-4 w-4 text-zinc-500" /> Data &amp; Integrations
        </h2>

        <div className="mt-3 flex items-center justify-between rounded-xl border border-white/5 bg-black/30 p-3">
          <div className="flex items-center gap-2">
            <Activity className="h-4 w-4 text-red-400" />
            <div>
              <p className="text-sm text-white">WHOOP</p>
              <p className="text-xs text-zinc-500">
                {whoopConnection ? `Connected since ${new Date(whoopConnection.connected_at).toLocaleDateString()}` : "Not connected"}
              </p>
            </div>
          </div>
          {whoopConnection ? (
            <form action={disconnectWhoop}>
              <button type="submit" className="btn-ghost !px-3 !py-1.5 text-xs hover:text-red-400">
                Disconnect
              </button>
            </form>
          ) : (
            <form action={connectWhoop}>
              <button type="submit" className="btn-secondary !px-3 !py-1.5 text-xs">
                Connect
              </button>
            </form>
          )}
        </div>

        <form action={updateIntegrations} className="mt-4 space-y-2">
          <label className="flex items-center gap-2 text-sm text-zinc-300">
            <input type="checkbox" name="whoopSync" defaultChecked={profile?.whoop_sync_enabled} />
            Use WHOOP recovery/strain data where relevant in the app
          </label>
          <label className="flex items-center gap-2 text-sm text-zinc-300">
            <input type="checkbox" name="whoopBurnOverride" defaultChecked={profile?.whoop_burn_override} />
            Don&apos;t add exercise calories back to my daily budget (avoids double-counting burn)
          </label>
          <button type="submit" className="btn-secondary mt-2">
            Save integrations
          </button>
        </form>
      </section>

      <section className="card !p-5">
        <h2 className="section-title">
          <Apple className="h-4 w-4 text-zinc-500" /> Nutrition targets
        </h2>
        <p className="mt-1 text-sm text-zinc-500">Feeds the macro ring on Home. Meal logging comes with Nutrition.</p>
        <form action={updateNutritionTargets} className="mt-4 grid gap-3 sm:grid-cols-2">
          <div>
            <label className="block text-sm font-medium text-zinc-300">Calories</label>
            <input
              type="number"
              name="calories"
              min={0}
              defaultValue={profile?.nutrition_calories ?? ""}
              className="input-field mt-1 w-full"
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-zinc-300">Dietary restriction</label>
            <select
              name="dietaryRestriction"
              defaultValue={profile?.dietary_restriction ?? ""}
              className="input-field mt-1 w-full"
            >
              <option value="">None</option>
              <option value="vegetarian">Vegetarian</option>
              <option value="vegan">Vegan</option>
              <option value="pescatarian">Pescatarian</option>
              <option value="gluten-free">Gluten-free</option>
              <option value="dairy-free">Dairy-free</option>
            </select>
          </div>
          <div>
            <label className="block text-sm font-medium text-zinc-300">Protein (g)</label>
            <input
              type="number"
              name="protein"
              min={0}
              defaultValue={profile?.nutrition_protein_g ?? ""}
              className="input-field mt-1 w-full"
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-zinc-300">Carbs (g)</label>
            <input
              type="number"
              name="carbs"
              min={0}
              defaultValue={profile?.nutrition_carbs_g ?? ""}
              className="input-field mt-1 w-full"
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-zinc-300">Fat (g)</label>
            <input
              type="number"
              name="fat"
              min={0}
              defaultValue={profile?.nutrition_fat_g ?? ""}
              className="input-field mt-1 w-full"
            />
          </div>
          <div className="sm:col-span-2">
            <label className="block text-sm font-medium text-zinc-300">Notes (day-type periodization, etc.)</label>
            <textarea
              name="notes"
              defaultValue={profile?.nutrition_notes ?? ""}
              rows={2}
              className="input-field mt-1 w-full"
            />
          </div>
          <div className="sm:col-span-2">
            <button type="submit" className="btn-primary">
              Save nutrition targets
            </button>
          </div>
        </form>
      </section>

      <section className="card !p-5">
        <h2 className="section-title">
          <Shield className="h-4 w-4 text-zinc-500" /> Privacy
        </h2>
        <form action={updateVisibility} className="mt-4 flex items-center gap-3">
          <select
            name="visibility"
            defaultValue={profile?.profile_visibility ?? "private"}
            className="input-field"
          >
            <option value="private">Private profile</option>
            <option value="public">Public profile</option>
          </select>
          <button type="submit" className="btn-secondary">
            Save
          </button>
        </form>

        <div className="mt-4 flex flex-wrap gap-2 border-t border-zinc-900 pt-4">
          <button type="button" disabled className="btn-ghost cursor-not-allowed !px-3 !py-1.5 opacity-50">
            Export my data — coming soon
          </button>
          <button type="button" disabled className="btn-ghost cursor-not-allowed !px-3 !py-1.5 opacity-50">
            Delete account — coming soon
          </button>
        </div>
      </section>

    </div>
  );
}
