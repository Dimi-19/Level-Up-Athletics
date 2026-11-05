import Link from "next/link";
import {
  Zap,
  Dumbbell,
  Footprints,
  Target,
  Apple,
  Clapperboard,
  Trophy,
  BarChart3,
  KeyRound,
  ArrowRight,
} from "lucide-react";

const FEATURES = [
  {
    title: "Weight Room",
    description: "Log every set like Hevy or Liftoff. Rank up from Wood to Olympian, per lift and overall.",
    icon: Dumbbell,
    color: "#10b981",
  },
  {
    title: "Training",
    description: "Sport-specific skill drills, logged the right way for the skill — reps, time, rating, or pass/fail.",
    icon: Target,
    color: "#f59e0b",
  },
  {
    title: "Running",
    description: "Pace and distance trends, personal records auto-detected per standard distance.",
    icon: Footprints,
    color: "#38bdf8",
  },
  {
    title: "Nutrition",
    description: "A real food diary against targets computed for your body and goals — no guesswork.",
    icon: Apple,
    color: "#f472b6",
  },
  {
    title: "Film Study",
    description: "Drop in game film, drop timestamped notes right on the clip.",
    icon: Clapperboard,
    color: "#a78bfa",
  },
  {
    title: "Badges & Stats",
    description: "Every streak, PR, and milestone tracked automatically and rolled up in one place.",
    icon: Trophy,
    color: "#facc15",
  },
];

export default function LandingPage() {
  return (
    <div className="flex flex-1 flex-col">
      <header className="sticky top-0 z-10 border-b border-white/5 bg-black/60 backdrop-blur">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-4 sm:px-8">
          <span className="flex items-center gap-2 font-bold text-white">
            <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-gradient-to-br from-emerald-400 to-emerald-600">
              <Zap className="h-4 w-4 text-black" fill="black" />
            </span>
            Level Up <span className="text-emerald-400">Athletics</span>
          </span>
          <div className="flex items-center gap-3 text-sm">
            <Link href="/login" className="text-zinc-300 transition hover:text-white">
              Log in
            </Link>
            <Link href="/signup" className="btn-primary !px-4 !py-2">
              Sign up
            </Link>
          </div>
        </div>
      </header>

      <section className="relative mx-auto flex max-w-4xl flex-1 flex-col items-center justify-center px-4 py-24 text-center sm:py-32">
        <div className="animate-pop-in pill mb-6 border-emerald-500/30 bg-emerald-500/10 text-emerald-300">
          <Zap className="h-3 w-3" /> Built for athletes who take it seriously
        </div>
        <h1 className="animate-fade-in text-4xl font-bold tracking-tight text-white sm:text-6xl">
          One app for your{" "}
          <span className="bg-gradient-to-r from-emerald-400 via-emerald-300 to-sky-400 bg-clip-text text-transparent">
            entire game
          </span>
        </h1>
        <p className="animate-fade-in mt-5 max-w-xl text-lg text-zinc-400">
          Weight room, sport-specific skills, running, nutrition, film study — all logged, ranked, and charted so
          you can actually see yourself getting better.
        </p>
        <div className="animate-fade-in mt-9 flex flex-wrap items-center justify-center gap-3">
          <Link href="/signup" className="btn-primary !px-6 !py-3 !text-base">
            Start training free <ArrowRight className="h-4 w-4" />
          </Link>
          <Link href="/login" className="btn-secondary !px-6 !py-3 !text-base">
            Log in
          </Link>
        </div>
      </section>

      <section className="border-t border-white/5 bg-gradient-to-b from-zinc-950 to-black py-20">
        <div className="mx-auto max-w-6xl px-4 sm:px-8">
          <div className="text-center">
            <h2 className="text-2xl font-bold text-white sm:text-3xl">Every pillar of your training, in one place</h2>
            <p className="mt-2 text-sm text-zinc-500">No spreadsheets, no scattered apps, no guesswork.</p>
          </div>
          <div className="mt-12 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {FEATURES.map((feature) => (
              <div key={feature.title} className="card-interactive">
                <span
                  className="flex h-10 w-10 items-center justify-center rounded-lg"
                  style={{ backgroundColor: `${feature.color}1a`, color: feature.color }}
                >
                  <feature.icon className="h-5 w-5" />
                </span>
                <h3 className="mt-3 font-semibold text-white">{feature.title}</h3>
                <p className="mt-1 text-sm text-zinc-400">{feature.description}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section className="border-t border-white/5 py-20">
        <div className="mx-auto max-w-4xl px-4 text-center sm:px-8">
          <BarChart3 className="mx-auto h-8 w-8 text-emerald-400" />
          <h2 className="mt-4 text-2xl font-bold text-white sm:text-3xl">See your growth, not just your effort</h2>
          <p className="mx-auto mt-3 max-w-lg text-sm text-zinc-400">
            Every rep, run, and rank is a data point. Level Up turns your training into charts that prove you&apos;re
            getting better — and a Verified Athlete Passport you can actually share.
          </p>
          <div className="mt-8 inline-flex items-center gap-2 rounded-full border border-white/10 bg-white/[0.03] px-4 py-2 text-sm text-zinc-300">
            <KeyRound className="h-4 w-4 text-emerald-400" /> Your Secret Ingredient — a shareable proof of work
          </div>
        </div>
      </section>

      <footer className="border-t border-white/5 py-8">
        <div className="mx-auto max-w-6xl px-4 text-center text-xs text-zinc-600 sm:px-8">
          Level Up Athletics — train it, log it, prove it.
        </div>
      </footer>
    </div>
  );
}
