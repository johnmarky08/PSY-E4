// TEST UI — results list shared by practice and challenge results pages (Server Component).
import Link from "next/link";
import type { ResultsData } from "@/lib/data/quiz";
import { formatDuration } from "@/lib/dates/week";

export function ResultsView({ data }: { data: ResultsData }) {
  const { attempt, items, breakdown } = data;
  const pct = attempt.question_count ? Math.round((attempt.correct_count / attempt.question_count) * 100) : 0;
  return (
    <section>
      <p>
        Status: {attempt.status} · Score <strong>{attempt.score}</strong> · {attempt.correct_count}/{attempt.question_count} correct ({pct}%) · Time{" "}
        {formatDuration(attempt.duration_ms)}
      </p>
      {breakdown && (
        <p>
          Base {breakdown.base} + speed bonus {breakdown.speedBonus} = {breakdown.score} (max {breakdown.max})
        </p>
      )}
      {items === null ? (
        <p>
          Answers are hidden
          {data.answersRevealAt ? ` until ${new Date(data.answersRevealAt).toLocaleString()}` : " for this challenge"} so they can&apos;t be shared.
        </p>
      ) : (
        <ol>
          {items.map((i) => {
            const correct =
              i.type === "multiple_choice" ? (i.choices?.find((c) => c.id === i.correct_answer)?.text ?? i.correct_answer) : i.correct_answer;
            const given =
              i.type === "multiple_choice" ? (i.choices?.find((c) => c.id === i.given_answer)?.text ?? i.given_answer) : i.given_answer;
            return (
              <li key={i.id}>
                <p>{i.prompt}</p>
                <p>
                  {i.is_correct ? "✓" : "✗"} Your answer: {given ?? "(skipped)"} · Correct: {correct}
                </p>
                {i.explanation && <p><small>{i.explanation}</small></p>}
                {i.link && <Link href={i.link}>Review in module</Link>}
              </li>
            );
          })}
        </ol>
      )}
    </section>
  );
}
