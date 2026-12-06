"use client";

// TEST UI — start practice / weak-spots / challenge attempts and navigate to play.
import { useState, useTransition, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { retryWrong, startAttempt } from "@/actions/quiz";
import { AnimatedSelect } from "@/components/ui/AnimatedSelect";

const TYPES = [
  { value: "multiple_choice", label: "Multiple Choice" },
  { value: "identification", label: "Identification" },
  { value: "true_false", label: "True / False" },
];

export function StartAttemptForm({
  mode,
  modules,
}: {
  mode: "practice" | "weak_spots";
  modules: { id: string; title: string }[];
}) {
  const router = useRouter();
  const [countVal, setCountVal] = useState("10");
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();

  function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    const moduleIds = f.getAll("moduleIds").map(String);
    const types = f.getAll("types").map(String);
    const count = Number(f.get("count") ?? 10);
    setError(null);
    start(async () => {
      const res = await startAttempt({ mode, moduleIds, types, count });
      if (res.ok) router.push(`/practice/${res.data.attemptId}`);
      else setError(res.message);
    });
  }

  return (
    <form onSubmit={onSubmit} style={{ display: "grid", gap: 8, maxWidth: 520 }}>
      <fieldset>
        <legend>Modules{mode === "weak_spots" ? " (optional filter)" : ""}</legend>
        {modules.map((m) => (
          <label key={m.id} style={{ display: "block" }}>
            <input type="checkbox" name="moduleIds" value={m.id} className="cursor-pointer" /> {m.title}
          </label>
        ))}
      </fieldset>
      <fieldset>
        <legend>Question Types</legend>
        {TYPES.map((t) => (
          <label key={t.value} style={{ display: "block" }}>
            <input type="checkbox" name="types" value={t.value} defaultChecked className="cursor-pointer" /> {t.label}
          </label>
        ))}
      </fieldset>
      <div>
        <span>Count </span>
        <AnimatedSelect
          name="count"
          size="sm"
          value={countVal}
          onChange={setCountVal}
          options={[
            { value: "10", label: "10" },
            { value: "20", label: "20" },
            { value: "50", label: "50" },
            { value: "100", label: "All (Up to 100)" },
          ]}
        />
      </div>
      <button type="submit" disabled={pending} className="cursor-pointer">{pending ? "Starting…" : "Start"}</button>
      {error && <p role="alert">{error}</p>}
    </form>
  );
}

export function StartChallengeButton({ challengeId }: { challengeId: string }) {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();
  return (
    <span>
      <button type="button" disabled={pending} onClick={() => start(async () => {
        const res = await startAttempt({ mode: "challenge", challengeId });
        if (res.ok) router.push(`/challenge/${res.data.attemptId}`);
        else setError(res.message);
      })} className="cursor-pointer">{pending ? "Starting…" : "Start Challenge"}</button>
      {error && <small role="alert"> {error}</small>}
    </span>
  );
}

export function RetryWrongButton({ attemptId }: { attemptId: string }) {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();
  return (
    <span>
      <button type="button" disabled={pending} onClick={() => start(async () => {
        const res = await retryWrong(attemptId);
        if (res.ok) router.push(`/practice/${res.data.attemptId}`);
        else setError(res.message);
      })} className="cursor-pointer">Retry wrong ones</button>
      {error && <small role="alert"> {error}</small>}
    </span>
  );
}
