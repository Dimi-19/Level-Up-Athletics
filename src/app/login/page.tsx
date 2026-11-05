import Link from "next/link";
import { Zap } from "lucide-react";
import { login } from "./actions";

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string; notice?: string; redirect?: string }>;
}) {
  const params = await searchParams;

  return (
    <div className="flex flex-1 items-center justify-center px-4 py-16">
      <div className="card animate-pop-in w-full max-w-sm !p-7">
        <Link href="/" className="mb-6 flex items-center gap-2 font-bold text-white">
          <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-gradient-to-br from-emerald-400 to-emerald-600">
            <Zap className="h-4 w-4 text-black" fill="black" />
          </span>
          Level Up <span className="text-emerald-400">Athletics</span>
        </Link>

        <h1 className="text-2xl font-bold text-white">Welcome back</h1>
        <p className="mt-1 text-sm text-zinc-400">Log in and keep the streak alive.</p>

        {params.notice && (
          <p className="mt-4 rounded-lg border border-emerald-900/50 bg-emerald-950/50 px-3 py-2 text-sm text-emerald-300">
            {params.notice}
          </p>
        )}
        {params.error && (
          <p className="mt-4 rounded-lg border border-red-900/50 bg-red-950/50 px-3 py-2 text-sm text-red-300">
            {params.error}
          </p>
        )}

        <form action={login} className="mt-6 space-y-4">
          <input type="hidden" name="redirect" value={params.redirect ?? "/home"} />
          <div>
            <label htmlFor="email" className="block text-sm font-medium text-zinc-300">
              Email
            </label>
            <input id="email" name="email" type="email" required className="input-field mt-1.5 w-full" />
          </div>
          <div>
            <label htmlFor="password" className="block text-sm font-medium text-zinc-300">
              Password
            </label>
            <input id="password" name="password" type="password" required className="input-field mt-1.5 w-full" />
          </div>
          <button type="submit" className="btn-primary w-full">
            Log in
          </button>
        </form>

        <p className="mt-6 text-sm text-zinc-400">
          Don&apos;t have an account?{" "}
          <Link href="/signup" className="font-medium text-emerald-400 hover:text-emerald-300">
            Sign up
          </Link>
        </p>
      </div>
    </div>
  );
}
