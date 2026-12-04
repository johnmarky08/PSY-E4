"use client";

// TEST UI — minimal, unstyled quiz player wired to the real actions.
// Answers are never sent to the browser; feedback comes back from submitAnswer.
import { useEffect, useMemo, useState, useTransition } from "react";
import { finishAttempt, submitAnswer } from "@/actions/quiz";
import type { PublicAttemptItem } from "@/types/db";
import { moduleImageUrl } from "@/lib/images/url";

type Feedback = { isCorrect: boolean; correctAnswer: string; explanation: string | null } | null;

export function QuizPlayer({
  attemptId,
  items,
  mode,
  deadline,
}: {
  attemptId: string;
  items: PublicAttemptItem[];
  mode: "practice" | "weak_spots" | "challenge";
  deadline: string | null;
}) {
  const firstOpen = Math.max(0, items.findIndex((i) => i.given_answer === null));
  const [index, setIndex] = useState(firstOpen === -1 ? 0 : firstOpen);
  const [answer, setAnswer] = useState("");
  const [feedback, setFeedback] = useState<Feedback>(null);
  const [error, setError] = useState<string | null>(null);
  const [answered, setAnswered] = useState(() => new Set(items.filter((i) => i.given_answer !== null).map((i) => i.id)));
  const [pending, start] = useTransition();
  const item = items[index];
  const isChallenge = mode === "challenge";

  const remaining = useCountdown(deadline);
  useEffect(() => {
    if (remaining === 0) start(() => void finishAttempt(attemptId));
  }, [remaining, attemptId]);

  function submit(value: string) {
    setError(null);
    start(async () => {
      const res = await submitAnswer({ attemptId, itemId: item.id, answer: value });
      if (!res.ok) {
        setError(res.message);
        if (res.code === "TIME_UP" || res.code === "NOT_IN_PROGRESS") await finishAttempt(attemptId);
        return;
      }
      setAnswered((s) => new Set(s).add(item.id));
      if (res.data.mode === "practice") setFeedback(res.data.feedback);
      else next();
    });
  }

  function next() {
    setFeedback(null);
    setAnswer("");
    setIndex((i) => Math.min(i + 1, items.length - 1));
  }

  if (!item) return <p>No questions.</p>;
  const done = answered.has(item.id);
  const img = moduleImageUrl(item.prompt_image_path);

  return (
    <section aria-label="Quiz">
      <p>
        Question {index + 1} of {items.length} · answered {answered.size}
        {deadline && (
          <span aria-live="polite"> · time left {remaining !== null ? `${Math.floor(remaining / 60)}:${String(remaining % 60).padStart(2, "0")}` : "–"}</span>
        )}
      </p>
      <progress max={items.length} value={answered.size} />
      <h2>{item.prompt}</h2>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      {img && <img src={img} alt="" loading="lazy" />}

      {item.type === "multiple_choice" &&
        (item.choices ?? []).map((c) => (
          <div key={c.id}>
            <button type="button" disabled={done || pending} onClick={() => submit(c.id)}>
              {c.id}. {c.text}
            </button>
          </div>
        ))}
      {item.type === "true_false" && (
        <div>
          <button type="button" disabled={done || pending} onClick={() => submit("true")}>True</button>{" "}
          <button type="button" disabled={done || pending} onClick={() => submit("false")}>False</button>
        </div>
      )}
      {item.type === "identification" && (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            submit(answer);
          }}
        >
          <input value={answer} onChange={(e) => setAnswer(e.target.value)} maxLength={300} disabled={done || pending} aria-label="Your answer" />
          <button type="submit" disabled={done || pending}>Answer</button>
        </form>
      )}

      {feedback && (
        <div role="status">
          <strong>{feedback.isCorrect ? "Correct!" : "Not quite."}</strong> Answer: {feedback.correctAnswer}
          {feedback.explanation && <p>{feedback.explanation}</p>}
        </div>
      )}
      {error && <p role="alert">{error}</p>}

      <div style={{ marginTop: 12 }}>
        {!isChallenge && !done && <button type="button" onClick={next} disabled={pending}>Skip</button>}{" "}
        {(done || isChallenge) && index < items.length - 1 && <button type="button" onClick={next}>Next</button>}{" "}
        {index > 0 && <button type="button" onClick={() => { setFeedback(null); setIndex(index - 1); }}>Back</button>}{" "}
        <button type="button" disabled={pending} onClick={() => start(() => void finishAttempt(attemptId))}>
          Finish
        </button>
      </div>
    </section>
  );
}

/** Display-only countdown (seconds). The server enforces the real deadline. */
function useCountdown(deadline: string | null): number | null {
  const end = useMemo(() => (deadline ? Date.parse(deadline) : null), [deadline]);
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    if (!end) return;
    const t = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(t);
  }, [end]);
  if (!end) return null;
  return Math.max(0, Math.round((end - now) / 1000));
}
