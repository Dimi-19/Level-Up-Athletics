import { Sparkles, Quote, Video, Headphones } from "lucide-react";
import { requireUser } from "@/lib/auth";
import { getTodaysQuote } from "@/lib/motivation";
import { EmptyState } from "@/components/ui/EmptyState";

export default async function MotivationPage() {
  const { supabase, profile } = await requireUser();

  const [todaysQuote, { data: quotes }, { data: videos }, { data: podcasts }] = await Promise.all([
    getTodaysQuote(supabase, profile?.favorite_player),
    supabase.from("motivation_content").select("*").eq("content_type", "quote").order("author"),
    supabase.from("motivation_content").select("*").eq("content_type", "video").order("created_at"),
    supabase.from("motivation_content").select("*").eq("content_type", "podcast").order("created_at"),
  ]);

  return (
    <div className="space-y-8">
      <div>
        <h1 className="flex items-center gap-2 text-2xl font-bold text-white">
          <Sparkles className="h-6 w-6 text-violet-400" /> Motivation
        </h1>
        <p className="mt-1 text-sm text-zinc-400">
          Something short before you train — not another feed to scroll.
        </p>
      </div>

      {todaysQuote && (
        <section className="card-accent animate-pop-in !p-6">
          <Quote className="h-6 w-6 text-emerald-500/50" />
          <p className="mt-2 text-lg italic text-zinc-100">&ldquo;{todaysQuote.body}&rdquo;</p>
          {todaysQuote.author && <p className="mt-2 text-sm text-emerald-400">— {todaysQuote.author}</p>}
        </section>
      )}

      <section>
        <h2 className="section-title">
          <Quote className="h-4 w-4 text-zinc-500" /> Quotes
        </h2>
        <ul className="mt-3 grid gap-3 sm:grid-cols-2">
          {(quotes ?? []).map((quote) => (
            <li key={quote.id} className="card">
              <p className="text-sm italic text-zinc-200">&ldquo;{quote.body}&rdquo;</p>
              {quote.author && <p className="mt-2 text-xs text-zinc-500">— {quote.author}</p>}
            </li>
          ))}
        </ul>
      </section>

      <section>
        <h2 className="section-title">
          <Video className="h-4 w-4 text-zinc-500" /> Videos
        </h2>
        {(videos ?? []).length > 0 ? (
          <ul className="mt-3 space-y-2">
            {(videos ?? []).map((video) => (
              <li key={video.id}>
                <a href={video.url ?? "#"} target="_blank" rel="noreferrer" className="card-interactive block text-sm text-emerald-400">
                  {video.body ?? video.url}
                </a>
              </li>
            ))}
          </ul>
        ) : (
          <div className="mt-3">
            <EmptyState icon={Video} title="No videos added yet" />
          </div>
        )}
      </section>

      <section>
        <h2 className="section-title">
          <Headphones className="h-4 w-4 text-zinc-500" /> Podcasts
        </h2>
        {(podcasts ?? []).length > 0 ? (
          <ul className="mt-3 space-y-2">
            {(podcasts ?? []).map((podcast) => (
              <li key={podcast.id}>
                <a href={podcast.url ?? "#"} target="_blank" rel="noreferrer" className="card-interactive block text-sm text-emerald-400">
                  {podcast.body ?? podcast.url}
                </a>
              </li>
            ))}
          </ul>
        ) : (
          <div className="mt-3">
            <EmptyState icon={Headphones} title="No podcasts added yet" />
          </div>
        )}
      </section>
    </div>
  );
}
