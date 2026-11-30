-- How long a book or movie is: the page count for the book club, the
-- runtime in minutes for the movie club (both clubs share this schema, the
-- same way "author" is the director for a movie). Filled in from Open
-- Library / TMDB when an item is picked in search, editable by admins.
alter table public.books
  add column if not exists length integer
    check (length is null or length between 1 and 100000);

comment on column public.books.length is
  'Page count (book club) or runtime in minutes (movie club).';
