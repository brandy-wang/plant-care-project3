"use client";

import { useState } from "react";

type Answer = {
  source: "gemini" | "openrouter" | "built-in";
  fallbackReason?: string;
  answer: string;
  numbersUsed: { label: string; value: string }[];
};

const SUGGESTIONS = [
  "Why water in that many days?",
  "What if I move it to a south window?",
  "What if I use a bigger pot?",
];

export function AskForm({ plantId, nickname }: { plantId: string; nickname: string }) {
  const [question, setQuestion] = useState("");
  const [asked, setAsked] = useState<string | null>(null);
  const [answer, setAnswer] = useState<Answer | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  async function ask(q: string) {
    const trimmed = q.trim();
    if (!trimmed || pending) return;
    setPending(true);
    setError(null);
    setAsked(trimmed);
    setAnswer(null);
    try {
      const res = await fetch("/api/plants/ask", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ question: trimmed, plantId }),
      });
      const body = await res.json();
      if (!res.ok) setError(body.error ?? "Something went wrong. Try again.");
      else {
        setAnswer(body as Answer);
        setQuestion("");
      }
    } catch {
      setError("Couldn't reach Plantcast. Check your connection and try again.");
    } finally {
      setPending(false);
    }
  }

  return (
    <div className="space-y-4">
      {asked && (
        <p className="ml-auto w-fit max-w-[85%] rounded-2xl rounded-br-sm bg-green-900 px-4 py-3 text-white">{asked}</p>
      )}
      <div aria-live="polite">
        {pending && <p className="text-zinc-600">Thinking about {nickname}…</p>}
        {error && <p className="text-red-700">{error}</p>}
        {answer && (
          <div className="rounded-2xl border border-zinc-200 p-4">
            <p className="leading-relaxed">{answer.answer}</p>
            {answer.numbersUsed.length > 0 && (
              <>
                <h2 className="mt-3 text-xs font-semibold tracking-wide text-zinc-600 uppercase">Numbers used</h2>
                <ul className="mt-2 flex flex-wrap gap-2">
                  {answer.numbersUsed.map((n) => (
                    <li key={`${n.label}-${n.value}`} className="rounded-full bg-green-50 px-3 py-1 text-sm">
                      {n.label} <span className="font-semibold">{n.value}</span>
                    </li>
                  ))}
                </ul>
              </>
            )}
            <p className="mt-3 text-xs text-zinc-600">
              {answer.source === "openrouter"
                ? "Explained by an AI model through OpenRouter, which is told to use only the numbers from Plantcast's model."
                : answer.source === "gemini"
                  ? "The main AI model couldn't answer, so Gemini explained this. It is told to use only the numbers from Plantcast's model."
                  : "The AI explainer wasn't available, so this is Plantcast's built-in explanation."}
            </p>
          </div>
        )}
      </div>
      <div className="flex flex-wrap gap-2">
        {SUGGESTIONS.map((s) => (
          <button
            key={s}
            type="button"
            disabled={pending}
            onClick={() => ask(s)}
            className="min-h-11 rounded-full border border-zinc-300 px-4 text-sm disabled:opacity-60"
          >
            {s}
          </button>
        ))}
      </div>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          ask(question);
        }}
        className="flex gap-2"
      >
        <label htmlFor="question" className="sr-only">
          Your question
        </label>
        <input
          id="question"
          value={question}
          onChange={(e) => setQuestion(e.target.value)}
          maxLength={300}
          placeholder={`Ask about ${nickname}`}
          className="h-12 flex-1 rounded-xl border border-zinc-300 px-3"
        />
        <button
          disabled={pending || !question.trim()}
          className="h-12 rounded-full bg-green-900 px-5 font-semibold text-white disabled:opacity-60"
        >
          Ask
        </button>
      </form>
      <p className="text-xs text-zinc-600">
        Your question and this plant&apos;s numbers are sent to Google&apos;s Gemini and, when Gemini can&apos;t answer,
        also through OpenRouter to a free backup model. Your name, email and the plant&apos;s nickname are never sent,
        so leave personal details out of the question. On these free tiers, the AI providers may review, keep or train
        on prompts.
      </p>
    </div>
  );
}
