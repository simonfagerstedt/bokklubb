-- Whoever suggested a book/movie can fix its details (title, pitch,
-- pages/runtime…) while it's still a suggestion. Admins can already edit
-- everything ("Admins can update books"); policies are OR'ed together.
-- The check keeps it a suggestion of theirs, so this can't be used to
-- promote it, hide it or hand it to someone else.
drop policy if exists "Suggesters can update their own suggestions" on public.books;
create policy "Suggesters can update their own suggestions"
  on public.books for update to authenticated
  using (added_by = auth.uid() and status = 'suggested')
  with check (added_by = auth.uid() and status = 'suggested');
