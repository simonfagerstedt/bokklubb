"use client";

import { useState } from "react";
import { club } from "@/club";

type Result = { updated: number; notFound: string[]; remaining: number };

/**
 * Admin button that looks up the missing page counts / runtimes in Open
 * Library / TMDB. The server does a small batch per call (to stay inside
 * the Worker's limits), so this keeps calling until every item has been
 * tried once. Items that couldn't be found are passed back as `skip`, so
 * the next batch moves on to the rest; those can be filled in by hand
 * with Edit.
 */
export function FillLengthsButton({
  missing,
  action,
}: {
  missing: number;
  action: (skip: string[]) => Promise<Result>;
}) {
  const [running, setRunning] = useState(false);
  const [done, setDone] = useState(0);
  const [message, setMessage] = useState<string | null>(null);
  const [skipped, setSkipped] = useState<string[]>([]);

  async function run() {
    setRunning(true);
    setMessage(null);
    let skip = skipped;
    let updated = 0;
    try {
      for (;;) {
        const r = await action(skip);
        updated += r.updated;
        skip = [...skip, ...r.notFound];
        setDone(updated + skip.length - skipped.length);
        if (r.remaining === 0 || r.updated + r.notFound.length === 0) break;
      }
      const notFound = skip.length - skipped.length;
      setMessage(
        `Filled in ${updated}.` +
          (notFound > 0
            ? ` ${notFound} couldn't be found — add those by hand with Edit.`
            : ""),
      );
    } catch (err) {
      setMessage(err instanceof Error ? err.message : "Something went wrong.");
    } finally {
      setSkipped(skip);
      setRunning(false);
    }
  }

  const left = missing - skipped.length;
  if (left <= 0 && !message) return null;

  return (
    <div className="mt-3 text-sm">
      {left > 0 && (
        <button
          type="button"
          onClick={run}
          disabled={running}
          className="rounded border border-zinc-300 px-3 py-1.5 text-zinc-700 disabled:opacity-50 dark:border-zinc-700 dark:text-zinc-300"
        >
          {running
            ? `Looking up… ${done} checked`
            : club.text.fillMissingLengths(left)}
        </button>
      )}
      {message && (
        <p className="mt-1 text-xs text-zinc-500 dark:text-zinc-400">
          {message}
        </p>
      )}
    </div>
  );
}
