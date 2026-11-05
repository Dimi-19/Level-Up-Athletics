import Link from "next/link";
import { ClipboardList, Plus } from "lucide-react";
import { requireUser } from "@/lib/auth";
import { EmptyState } from "@/components/ui/EmptyState";

export default async function TemplatesPage() {
  const { supabase, user } = await requireUser();

  const { data: templates } = await supabase
    .from("workout_templates")
    .select("*")
    .eq("user_id", user.id)
    .order("created_at", { ascending: false });

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="flex items-center gap-2 text-2xl font-bold text-white">
            <ClipboardList className="h-6 w-6 text-emerald-400" /> Templates
          </h1>
          <p className="mt-1 text-sm text-zinc-400">Reusable workout plans you can start any time.</p>
        </div>
        <Link href="/weight-room/templates/new" className="btn-primary">
          <Plus className="h-4 w-4" /> New template
        </Link>
      </div>

      {(templates ?? []).length === 0 ? (
        <EmptyState icon={ClipboardList} title="No templates yet" description="Build one to start reusing your favorite workouts." />
      ) : (
        <ul className="space-y-2">
          {(templates ?? []).map((template) => (
            <li key={template.id}>
              <Link href={`/weight-room/templates/${template.id}`} className="card-interactive block">
                <p className="font-medium text-white">{template.name}</p>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
