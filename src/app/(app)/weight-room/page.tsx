import Link from "next/link";
import { Play, RotateCcw, FilePlus2, ClipboardList } from "lucide-react";
import { requireUser } from "@/lib/auth";
import { EmptyState } from "@/components/ui/EmptyState";
import { startFreeformSession, repeatLastWorkout } from "./session/actions";

export default async function WeightRoomPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string }>;
}) {
  const { supabase, user } = await requireUser();
  const params = await searchParams;

  const [{ data: templates }, { data: hasCompletedSession }] = await Promise.all([
    supabase
      .from("workout_templates")
      .select("*")
      .eq("user_id", user.id)
      .order("created_at", { ascending: false }),
    supabase
      .from("workout_sessions")
      .select("id")
      .eq("user_id", user.id)
      .not("ended_at", "is", null)
      .limit(1)
      .maybeSingle(),
  ]);

  return (
    <div className="space-y-8">
      {params.error && (
        <p className="rounded-lg border border-red-900/50 bg-red-950/50 px-3 py-2 text-sm text-red-300">
          {params.error}
        </p>
      )}

      <div className="flex flex-wrap gap-2">
        <form action={startFreeformSession}>
          <button type="submit" className="btn-primary">
            <Play className="h-4 w-4" /> Start freeform session
          </button>
        </form>
        {hasCompletedSession && (
          <form action={repeatLastWorkout}>
            <button type="submit" className="btn-secondary">
              <RotateCcw className="h-4 w-4" /> Repeat last workout
            </button>
          </form>
        )}
        <Link href="/weight-room/templates/new" className="btn-secondary">
          <FilePlus2 className="h-4 w-4" /> New template
        </Link>
      </div>

      <section>
        <div className="flex items-center justify-between">
          <h2 className="section-title">
            <ClipboardList className="h-4 w-4 text-zinc-500" /> Templates
          </h2>
          <Link href="/weight-room/templates" className="text-sm text-emerald-400 hover:text-emerald-300">
            View all
          </Link>
        </div>
        <ul className="mt-3 grid gap-2 sm:grid-cols-2">
          {(templates ?? []).slice(0, 6).map((template) => (
            <li key={template.id}>
              <Link href={`/weight-room/templates/${template.id}`} className="card-interactive block text-sm text-zinc-200">
                {template.name}
              </Link>
            </li>
          ))}
        </ul>
        {(templates ?? []).length === 0 && (
          <div className="mt-3">
            <EmptyState
              icon={ClipboardList}
              title="No templates yet"
              description="Build one, or just start a freeform session and log as you go."
            />
          </div>
        )}
      </section>
    </div>
  );
}
