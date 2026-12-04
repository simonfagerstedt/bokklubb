-- "Back to voting": an admin sends the current book/movie back to the
-- suggestions, e.g. after pressing "Start reading" / "Make next movie" by
-- mistake, or when the meetup date or the pick itself doesn't work out.
-- It keeps the suggestion votes it had (they were never removed), so it
-- goes back into the vote with the same voters. Its meetup date, the
-- whole meetup date poll (suggested dates and their votes) and the
-- reading/attendance statuses on it are cleared; members suggest new
-- dates.
--
-- Members may only remove their own dates and statuses, so this runs as
-- the function owner, after checking that the caller is an admin.

create or replace function public.revert_current_to_suggestion(p_book_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not exists (
    select 1 from public.members m where m.id = auth.uid() and m.is_admin
  ) then
    raise exception 'Admins only.';
  end if;

  update public.books
     set status = 'suggested', meet_on = null, finished_at = null
   where id = p_book_id and status = 'current';
  if not found then
    raise exception 'That is not the current item any more. Reload the page.';
  end if;

  -- Date votes go with their dates (on delete cascade).
  delete from public.meetup_dates where true;
  delete from public.reading_status where book_id = p_book_id;
end;
$$;

revoke execute on function public.revert_current_to_suggestion(uuid) from public, anon;
grant execute on function public.revert_current_to_suggestion(uuid) to authenticated;
