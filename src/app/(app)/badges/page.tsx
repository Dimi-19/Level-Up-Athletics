import { Flame, Flag, Layers, RotateCcw, TrendingUp, Lock, Award } from "lucide-react";
import type { LucideIcon } from "lucide-react";
import { requireUser } from "@/lib/auth";
import { BADGES, type BadgeCategory } from "@/lib/badges";
import { evaluateBadges } from "@/lib/badgeEngine";

const CATEGORY_ICON: Record<BadgeCategory, LucideIcon> = {
  consistency: Flame,
  milestone: Flag,
  "cross-module": Layers,
  comeback: RotateCcw,
  pr: TrendingUp,
};

export default async function BadgesPage() {
  const { supabase, user } = await requireUser();
  const earned = await evaluateBadges(supabase, user.id);

  const earnedBadges = BADGES.filter((b) => earned.has(b.id));
  const lockedBadges = BADGES.filter((b) => !earned.has(b.id));

  return (
    <div className="space-y-8">
      <div>
        <h1 className="flex items-center gap-2 text-2xl font-bold text-white">
          <Award className="h-6 w-6 text-yellow-400" /> Badges
        </h1>
        <p className="mt-1 text-sm text-zinc-400">
          Recognition for behavior and milestones — {earnedBadges.length} of {BADGES.length} earned.
        </p>
      </div>

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {earnedBadges.map((badge, i) => {
          const Icon = CATEGORY_ICON[badge.category];
          return (
            <div
              key={badge.id}
              className="card-interactive animate-pop-in border-emerald-500/25 bg-gradient-to-br from-emerald-500/[0.1] via-zinc-900/80 to-zinc-950/90"
              style={{ animationDelay: `${i * 60}ms` }}
            >
              <div className="flex items-center gap-3">
                <span className="glow-emerald flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-emerald-500/15 text-emerald-400">
                  <Icon className="h-5 w-5" />
                </span>
                <div>
                  <p className="font-semibold text-emerald-300">{badge.name}</p>
                  <span className="pill mt-0.5 border-emerald-500/20 bg-emerald-500/10 text-emerald-400">
                    {badge.category}
                  </span>
                </div>
              </div>
              <p className="mt-2 text-sm text-zinc-300">{badge.description}</p>
            </div>
          );
        })}
        {lockedBadges.map((badge) => {
          const Icon = CATEGORY_ICON[badge.category];
          return (
            <div key={badge.id} className="card border border-dashed border-white/10 opacity-60">
              <div className="flex items-center gap-3">
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-white/[0.04] text-zinc-600">
                  <Icon className="h-5 w-5" />
                </span>
                <div>
                  <p className="font-semibold text-zinc-400">{badge.name}</p>
                  <span className="pill mt-0.5">
                    <Lock className="h-2.5 w-2.5" /> {badge.category}
                  </span>
                </div>
              </div>
              <p className="mt-2 text-sm text-zinc-500">{badge.description}</p>
            </div>
          );
        })}
      </div>
    </div>
  );
}
