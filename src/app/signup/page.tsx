import Link from "next/link";
import { Zap } from "lucide-react";
import { signup } from "./actions";

export default async function SignupPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string }>;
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

        <h1 className="text-2xl font-bold text-white">Create your account</h1>
        <p className="mt-1 text-sm text-zinc-400">Set up your athlete profile in a minute.</p>

        {params.error && (
          <p className="mt-4 rounded-lg border border-red-900/50 bg-red-950/50 px-3 py-2 text-sm text-red-300">
            {params.error}
          </p>
        )}

        <form action={signup} className="mt-6 space-y-4">
          <div>
            <label htmlFor="fullName" className="block text-sm font-medium text-zinc-300">
              Full name
            </label>
            <input id="fullName" name="fullName" type="text" required className="input-field mt-1.5 w-full" />
          </div>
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
            <input
              id="password"
              name="password"
              type="password"
              required
              minLength={6}
              className="input-field mt-1.5 w-full"
            />
          </div>
          <button type="submit" className="btn-primary w-full">
            Sign up
          </button>
        </form>

        <p className="mt-6 text-sm text-zinc-400">
          Already have an account?{" "}
          <Link href="/login" className="font-medium text-emerald-400 hover:text-emerald-300">
            Log in
          </Link>
        </p>
      </div>
    </div>
  );
}
