-- Two-step sign-in, enforced by the database (applied 30 December 2026).
--
-- Once a member has confirmed an authenticator app, their own data - notes, note links, pins, profile, watch list,
-- photo and voice notes - is given only to a session that also gave the app's code (assurance level aal2). Without this
-- the site's code prompt could be stepped round by calling the API with the password alone. Members without an app set
-- up are not affected, and nothing public changes. Supabase's own recommended pattern (restrictive policies), with the
-- check in one function so every policy says the same thing.

create schema if not exists private;
revoke all on schema private from public;
grant usage on schema private to authenticated;

create or replace function private.two_step_satisfied()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce((auth.jwt() ->> 'aal') = 'aal2', false)
      or not exists (
        select 1
        from auth.mfa_factors f
        where f.user_id = (select auth.uid())
          and f.status = 'verified'
      );
$$;
revoke all on function private.two_step_satisfied() from public;
grant execute on function private.two_step_satisfied() to authenticated;

-- A restrictive policy is ANDed with the table's existing ones: they still decide whose rows a member reaches; this adds
-- that the code was given where it is owed.
create policy "Two-step sign-in, where it is on" on public.notes
  as restrictive for all to authenticated
  using ((select private.two_step_satisfied())) with check ((select private.two_step_satisfied()));

create policy "Two-step sign-in, where it is on" on public.note_links
  as restrictive for all to authenticated
  using ((select private.two_step_satisfied())) with check ((select private.two_step_satisfied()));

create policy "Two-step sign-in, where it is on" on public.pinned_items
  as restrictive for all to authenticated
  using ((select private.two_step_satisfied())) with check ((select private.two_step_satisfied()));

create policy "Two-step sign-in, where it is on" on public.profiles
  as restrictive for all to authenticated
  using ((select private.two_step_satisfied())) with check ((select private.two_step_satisfied()));

create policy "Two-step sign-in, where it is on" on public.watchlist
  as restrictive for all to authenticated
  using ((select private.two_step_satisfied())) with check ((select private.two_step_satisfied()));

-- Files: the two buckets that hold a member's own photo and voice notes. Other buckets are untouched.
create policy "Two-step sign-in, where it is on" on storage.objects
  as restrictive for all to authenticated
  using (bucket_id not in ('avatars', 'voice-notes') or (select private.two_step_satisfied()))
  with check (bucket_id not in ('avatars', 'voice-notes') or (select private.two_step_satisfied()));
