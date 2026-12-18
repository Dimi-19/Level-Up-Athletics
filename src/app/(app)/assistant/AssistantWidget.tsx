"use client";

import { useRef, useState, useTransition, useEffect } from "react";
import { Sparkles, X, Send, Loader2 } from "lucide-react";
import { askAssistant, type ChatMessage } from "./actions";

export function AssistantWidget() {
  const [open, setOpen] = useState(false);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [input, setInput] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();
  const scrollRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    scrollRef.current?.scrollTo({ top: scrollRef.current.scrollHeight, behavior: "smooth" });
  }, [messages, isPending]);

  function send() {
    const text = input.trim();
    if (!text || isPending) return;
    setError(null);
    const next: ChatMessage[] = [...messages, { role: "user", content: text }];
    setMessages(next);
    setInput("");

    startTransition(async () => {
      const result = await askAssistant(next);
      if (result.ok) {
        setMessages((prev) => [...prev, { role: "assistant", content: result.reply }]);
      } else {
        setError(result.error);
      }
    });
  }

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        className="glow-emerald fixed bottom-5 right-5 z-40 flex h-14 w-14 items-center justify-center rounded-full bg-gradient-to-br from-emerald-400 to-emerald-600 text-black shadow-lg transition hover:brightness-110 sm:bottom-6 sm:right-6"
        aria-label="Open assistant"
      >
        {open ? <X className="h-6 w-6" /> : <Sparkles className="h-6 w-6" />}
      </button>

      {open && (
        <div className="animate-pop-in fixed bottom-24 right-5 z-40 flex h-[28rem] w-[22rem] max-w-[calc(100vw-2.5rem)] flex-col overflow-hidden rounded-2xl border border-white/10 bg-zinc-950/95 shadow-2xl backdrop-blur sm:right-6">
          <div className="flex items-center gap-2 border-b border-white/5 px-4 py-3">
            <Sparkles className="h-4 w-4 text-emerald-400" />
            <p className="text-sm font-semibold text-white">Assistant</p>
          </div>

          <div ref={scrollRef} className="flex-1 space-y-3 overflow-y-auto px-4 py-3">
            {messages.length === 0 && (
              <p className="text-sm text-zinc-500">
                Ask me anything — how a feature works, training advice, or help reading your stats.
              </p>
            )}
            {messages.map((m, i) => (
              <div
                key={i}
                className={`max-w-[85%] rounded-xl px-3 py-2 text-sm ${
                  m.role === "user" ? "ml-auto bg-emerald-500/15 text-emerald-100" : "bg-white/5 text-zinc-200"
                }`}
              >
                {m.content}
              </div>
            ))}
            {isPending && (
              <div className="flex items-center gap-2 text-sm text-zinc-500">
                <Loader2 className="h-4 w-4 animate-spin" /> Thinking...
              </div>
            )}
            {error && <p className="text-sm text-red-300">{error}</p>}
          </div>

          <div className="flex items-center gap-2 border-t border-white/5 p-3">
            <input
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter" && !e.shiftKey) {
                  e.preventDefault();
                  send();
                }
              }}
              placeholder="Ask anything..."
              className="input-field flex-1"
            />
            <button type="button" onClick={send} disabled={isPending || !input.trim()} className="btn-primary !px-3 !py-2">
              <Send className="h-4 w-4" />
            </button>
          </div>
        </div>
      )}
    </>
  );
}
