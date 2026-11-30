import {
  SearchError,
  type BookDetails,
  type BookSearchResult,
  type SearchProvider,
} from "./types";

type OpenLibraryDoc = {
  key: string; // e.g. "/works/OL262758W"
  title: string;
  author_name?: string[];
  first_publish_year?: number;
  cover_i?: number;
  /** Median page count across the work's editions. */
  number_of_pages_median?: number;
};

const headers = { "User-Agent": "Bokcirkeln (book club app)" };

const FIELDS =
  "key,title,author_name,first_publish_year,cover_i,number_of_pages_median";

function positiveInt(n: unknown): number | null {
  return typeof n === "number" && Number.isInteger(n) && n > 0 ? n : null;
}

function unreachable(): never {
  throw new SearchError("Couldn't reach Open Library.", 502);
}

export function mapOpenLibraryDocs(docs: OpenLibraryDoc[]): BookSearchResult[] {
  return docs
    .filter((doc) => doc.title)
    .map((doc) => ({
      key: doc.key,
      title: doc.title,
      author: doc.author_name?.[0] ?? "Unknown author",
      originalTitle: null,
      year: doc.first_publish_year ?? null,
      length: positiveInt(doc.number_of_pages_median),
      coverUrl: doc.cover_i
        ? `https://covers.openlibrary.org/b/id/${doc.cover_i}-L.jpg`
        : null,
      thumbUrl: doc.cover_i
        ? `https://covers.openlibrary.org/b/id/${doc.cover_i}-S.jpg`
        : null,
    }));
}

export const openLibrary: SearchProvider = {
  async search(q) {
    const url = new URL("https://openlibrary.org/search.json");
    url.searchParams.set("q", q);
    url.searchParams.set("fields", FIELDS);
    url.searchParams.set("limit", "8");

    let response: Response;
    try {
      response = await fetch(url, {
        headers,
        // Open Library results don't change fast enough to need live data
        // on every keystroke.
        next: { revalidate: 3600 },
      });
    } catch {
      unreachable();
    }
    if (!response.ok) unreachable();

    const data = (await response.json()) as { docs?: OpenLibraryDoc[] };
    return mapOpenLibraryDocs(data.docs ?? []);
  },

  // Only ever a work key we ourselves returned from search, e.g.
  // "/works/OL262758W" — reject anything else so this can't be used to
  // fetch arbitrary Open Library (or, via a malformed key, other) paths.
  isValidKey: (key) => /^\/works\/OL\d+W$/.test(key),

  async details(key): Promise<BookDetails> {
    let response: Response;
    try {
      response = await fetch(`https://openlibrary.org${key}.json`, {
        headers,
        next: { revalidate: 3600 },
      });
    } catch {
      unreachable();
    }
    if (!response.ok) unreachable();

    const data = (await response.json()) as {
      description?: string | { value?: string };
    };
    const description =
      typeof data.description === "string"
        ? data.description
        : (data.description?.value ?? null);
    return { description };
  },

  async findLength({ title, originalTitle, author }) {
    // Swedish translations are often missing from Open Library, so after
    // the title as saved, try the original title, then the author's name
    // with the title as a free-text query (catches small title differences).
    const attempts: Record<string, string>[] = [{ title, author }];
    if (originalTitle && originalTitle !== title) {
      attempts.push({ title: originalTitle, author });
    }
    attempts.push({ q: `${title} ${author}` });

    for (const params of attempts) {
      const url = new URL("https://openlibrary.org/search.json");
      for (const [k, v] of Object.entries(params)) {
        if (v) url.searchParams.set(k, v);
      }
      url.searchParams.set("fields", "number_of_pages_median");
      url.searchParams.set("limit", "3");
      const response = await fetch(url, { headers }).catch(() => null);
      if (!response?.ok) continue;
      const data = (await response.json()) as { docs?: OpenLibraryDoc[] };
      for (const doc of data.docs ?? []) {
        const pages = positiveInt(doc.number_of_pages_median);
        if (pages) return pages;
      }
    }
    return null;
  },
};
