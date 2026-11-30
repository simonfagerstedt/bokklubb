"use client";

import { useEffect, useRef, useState } from "react";
import type { BookSearchResult } from "@/lib/search/types";
import { club } from "@/club";

const fieldClass =
  "col-span-2 rounded border border-zinc-300 px-2 py-1 text-sm dark:border-zinc-700 dark:bg-zinc-900 sm:col-span-1";

/**
 * "Author — 1999 — 320 pages", or for a movie "Original title — 1999"
 * (its runtime is only known once picked).
 */
export function resultSubtitle(r: BookSearchResult) {
  return [
    r.author || r.originalTitle,
    r.year,
    r.length ? club.formatLength(r.length) : null,
  ]
    .filter(Boolean)
    .join(" — ");
}

/**
 * Title/author/cover/original-title/year/length/description fields for a book
 * form, with an optional "search Open Library" box above them that fills
 * the fields in on pick. Everything stays a normal named input, so the
 * surrounding <form>'s Server Action submits exactly as it did before —
 * this component only pre-fills it. Manual typing always still works,
 * whether or not the search finds (or is used for) anything.
 */
export function BookSearchFields({
  idPrefix,
  descriptionRows = 2,
}: {
  idPrefix: string;
  descriptionRows?: number;
}) {
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<BookSearchResult[]>([]);
  const [open, setOpen] = useState(false);
  const [searching, setSearching] = useState(false);
  const [searchError, setSearchError] = useState<string | null>(null);
  const [fillingKey, setFillingKey] = useState<string | null>(null);

  const [title, setTitle] = useState("");
  const [author, setAuthor] = useState("");
  const [coverUrl, setCoverUrl] = useState("");
  const [originalTitle, setOriginalTitle] = useState("");
  const [publishedYear, setPublishedYear] = useState("");
  const [length, setLength] = useState("");
  const [description, setDescription] = useState("");

  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    if (debounceRef.current) clearTimeout(debounceRef.current);
    const q = query.trim();
    if (q.length < 2) {
      return;
    }
    debounceRef.current = setTimeout(async () => {
      setSearching(true);
      setSearchError(null);
      try {
        const res = await fetch(
          `/api/book-search?q=${encodeURIComponent(q)}`,
        );
        const data = await res.json();
        if (!res.ok) throw new Error(data.error ?? "Search failed.");
        setResults(data.results ?? []);
        setOpen(true);
      } catch {
        setSearchError(club.text.searchError);
        setResults([]);
      } finally {
        setSearching(false);
      }
    }, 350);
    return () => {
      if (debounceRef.current) clearTimeout(debounceRef.current);
    };
  }, [query]);

  function handleQueryChange(value: string) {
    setQuery(value);
    if (value.trim().length < 2) {
      setResults([]);
      setSearching(false);
      setSearchError(null);
    }
  }

  async function pick(result: BookSearchResult) {
    setTitle(result.title);
    setAuthor(result.author);
    setCoverUrl(result.coverUrl ?? "");
    // Books: Open Library has no original title, so keep whatever was typed.
    if (club.searchProvider === "tmdb") {
      setOriginalTitle(result.originalTitle ?? "");
    }
    setPublishedYear(result.year ? String(result.year) : "");
    setLength(result.length ? String(result.length) : "");
    setOpen(false);
    setQuery("");

    setFillingKey(result.key);
    try {
      const res = await fetch(
        `/api/book-details?key=${encodeURIComponent(result.key)}`,
      );
      const data = await res.json();
      if (res.ok && data.description) {
        setDescription(data.description);
      }
      // Movies: the director is only known once a result is picked.
      if (res.ok && data.author) {
        setAuthor((current) => current || data.author);
      }
      // Movies: so is the runtime.
      if (res.ok && data.length) {
        setLength((current) => current || String(data.length));
      }
    } catch {
      // Description is a nice-to-have; leave it blank if this fails.
    } finally {
      setFillingKey(null);
    }
  }

  return (
    <>
      <div className="col-span-2 relative">
        <input
          type="text"
          value={query}
          onChange={(e) => handleQueryChange(e.target.value)}
          onFocus={() => results.length > 0 && setOpen(true)}
          onBlur={() => setTimeout(() => setOpen(false), 150)}
          placeholder={club.text.searchPlaceholder}
          className="w-full rounded border border-zinc-300 px-2 py-1 text-sm dark:border-zinc-700 dark:bg-zinc-900"
        />
        {searching && (
          <p className="mt-1 text-xs text-zinc-400">Searching…</p>
        )}
        {searchError && (
          <p className="mt-1 text-xs text-red-500">{searchError}</p>
        )}
        {open && results.length > 0 && (
          <ul className="absolute z-10 mt-1 max-h-72 w-full min-w-[22rem] max-w-[90vw] overflow-auto rounded border border-zinc-300 bg-white shadow-lg dark:border-zinc-700 dark:bg-zinc-900">
            {results.map((r) => (
              <li key={r.key}>
                <button
                  type="button"
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={() => pick(r)}
                  className="flex w-full items-start gap-2 px-2 py-1.5 text-left text-sm hover:bg-zinc-100 dark:hover:bg-zinc-800"
                >
                  {r.thumbUrl ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={r.thumbUrl}
                      alt=""
                      className="h-10 w-7 shrink-0 rounded object-cover"
                    />
                  ) : (
                    <span className="h-10 w-7 shrink-0 rounded bg-zinc-100 dark:bg-zinc-800" />
                  )}
                  <span className="min-w-0">
                    <span className="block text-zinc-900 dark:text-zinc-50">
                      {r.title}
                    </span>
                    <span className="block text-xs text-zinc-500 dark:text-zinc-400">
                      {resultSubtitle(r)}
                    </span>
                  </span>
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>

      <input
        name="title"
        value={title}
        onChange={(e) => setTitle(e.target.value)}
        placeholder="Title"
        required
        className={fieldClass}
      />
      <input
        name="author"
        value={author}
        onChange={(e) => setAuthor(e.target.value)}
        placeholder={club.text.creatorLabel}
        required
        className={fieldClass}
      />
      <input
        name="cover_url"
        value={coverUrl}
        onChange={(e) => setCoverUrl(e.target.value)}
        placeholder={club.text.coverUrlPlaceholder}
        className="col-span-2 rounded border border-zinc-300 px-2 py-1 text-sm dark:border-zinc-700 dark:bg-zinc-900"
      />
      <input
        name="original_title"
        value={originalTitle}
        onChange={(e) => setOriginalTitle(e.target.value)}
        placeholder="Original title (optional)"
        className={fieldClass}
      />
      <div className="col-span-2 grid grid-cols-2 gap-2 sm:col-span-1">
        <input
          name="published_year"
          type="number"
          value={publishedYear}
          onChange={(e) => setPublishedYear(e.target.value)}
          placeholder="Year"
          className="min-w-0 rounded border border-zinc-300 px-2 py-1 text-sm dark:border-zinc-700 dark:bg-zinc-900"
        />
        <input
          name="length"
          type="number"
          min={1}
          value={length}
          onChange={(e) => setLength(e.target.value)}
          placeholder={club.text.lengthPlaceholder}
          aria-label={club.text.lengthPlaceholder}
          className="min-w-0 rounded border border-zinc-300 px-2 py-1 text-sm dark:border-zinc-700 dark:bg-zinc-900"
        />
      </div>
      <textarea
        name="description"
        value={description}
        onChange={(e) => setDescription(e.target.value)}
        placeholder={
          fillingKey ? "Fetching description…" : "Description (optional)"
        }
        rows={descriptionRows}
        className="col-span-2 rounded border border-zinc-300 px-2 py-1 text-sm dark:border-zinc-700 dark:bg-zinc-900"
        id={`${idPrefix}-description`}
      />
    </>
  );
}
