"use client";

import { useActionState } from "react";
import { club } from "@/club";

type Result = { updated: number; notFound: string[]; remaining: number };
type State = { skip: string[]; message: string | null };

/**
 * Admin button that looks up the missing page counts / runtimes in Open
 * Library / TMDB, a batch per click. Items it couldn't find are remembered
 * here (not in the database) so the next click moves on to the rest.
 */
export function FillLengthsButton({
  missing,
  action,
}: {
  missing: number;
  action: (skip: string[]) => Promise<Result>;
}) {
  const [state, formAction, pending] = useActionState<State>(
    async (prev) => {
      try {
        const r = await action(prev.skip);
        const skip = [...prev.skip, ...r.notFound];
        const parts = [`Filled in ${r.updated}.`];
        if (r.notFound.length > 0) {
          parts.push(
            `${r.notFound.length} couldn't be found.`,
          );
        }
        if (r.remaining > 0) parts.push("Click again for the rest.");
        return { skip, message: parts.join(" ") };
      } catch (err) {
        return {
          skip: prev.skip,
          message: err instanceof Error ? err.message : "Something went wrong.",
        };
      }
    },
    { skip: [], message: null },
  );

  const left = missing - state.skip.length;
  if (left <= 0 && !state.message) return null;

  return (
    <form action={formAction} className="mt-3 text-sm">
      {left > 0 && (
        <button
          disabled={pending}
          className="rounded border border-zinc-300 px-3 py-1.5 text-zinc-700 disabled:opacity-50 dark:border-zinc-700 dark:text-zinc-300"
        >
          {pending ? "Looking up…" : club.text.fillMissingLengths(left)}
        </button>
      )}
      {state.message && (
        <p className="mt-1 text-xs text-zinc-500 dark:text-zinc-400">
          {state.message}
        </p>
      )}
    </form>
  );
}
