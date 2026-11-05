import { Zap } from "lucide-react";
import { requireUser } from "@/lib/auth";
import { OnboardingWizard } from "./OnboardingWizard";

export default async function OnboardingPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string }>;
}) {
  const { profile } = await requireUser();
  const params = await searchParams;

  return (
    <div className="flex flex-1 flex-col items-center px-4 py-12">
      <div className="mb-6 flex items-center gap-2 font-bold text-white">
        <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-gradient-to-br from-emerald-400 to-emerald-600">
          <Zap className="h-4 w-4 text-black" fill="black" />
        </span>
        Level Up <span className="text-emerald-400">Athletics</span>
      </div>
      {params.error && (
        <p className="mb-4 w-full max-w-lg rounded-lg border border-red-900/50 bg-red-950/50 px-3 py-2 text-sm text-red-300">
          {params.error}
        </p>
      )}
      <OnboardingWizard fullName={profile?.full_name ?? "there"} />
    </div>
  );
}
