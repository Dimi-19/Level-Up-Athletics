import { KeyRound, RefreshCw, Eye, EyeOff, Link as LinkIcon } from "lucide-react";
import { requireUser } from "@/lib/auth";
import { PassportView } from "@/components/PassportView";
import { EmptyState } from "@/components/ui/EmptyState";
import { generateOrRefreshPassport, setPassportVisibility } from "./actions";

export default async function SecretIngredientPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string }>;
}) {
  const { supabase, user } = await requireUser();
  const params = await searchParams;

  const { data: passport } = await supabase
    .from("athlete_passports")
    .select("*")
    .eq("user_id", user.id)
    .maybeSingle();

  const shareUrl = passport ? `/passport/${passport.slug}` : null;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="flex items-center gap-2 text-2xl font-bold text-white">
          <KeyRound className="h-6 w-6 text-emerald-400" /> The Secret Ingredient
        </h1>
        <p className="mt-1 text-sm text-zinc-400">
          Your Verified Athlete Passport — a shareable, read-only summary of your real logged activity.
        </p>
      </div>

      {params.error && (
        <p className="rounded-lg border border-red-900/50 bg-red-950/50 px-3 py-2 text-sm text-red-300">{params.error}</p>
      )}

      <div className="card flex flex-wrap items-center gap-3">
        <form action={generateOrRefreshPassport}>
          <button type="submit" className="btn-primary">
            <RefreshCw className="h-4 w-4" /> {passport ? "Refresh passport" : "Generate my passport"}
          </button>
        </form>

        {passport && (
          <form action={setPassportVisibility.bind(null, !passport.is_public)}>
            <button type="submit" className="btn-secondary">
              {passport.is_public ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
              {passport.is_public ? "Make private" : "Make public"}
            </button>
          </form>
        )}

        {passport?.is_public && shareUrl && (
          <span className="pill">
            <LinkIcon className="h-3 w-3" /> <code className="text-emerald-400">{shareUrl}</code>
          </span>
        )}
      </div>

      {passport ? (
        <PassportView snapshot={passport.snapshot} />
      ) : (
        <EmptyState
          icon={KeyRound}
          title="No passport yet"
          description="Generate your passport to see a snapshot of your weight room rank, PRs, skills, and badges — then make it public to get a shareable link."
        />
      )}

      <p className="text-xs text-zinc-600">
        Ghost Rep replays, Season Story recaps, and weakness-matching are planned as research &amp; development —
        not available yet.
      </p>
    </div>
  );
}
