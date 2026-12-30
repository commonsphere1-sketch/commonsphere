-- Security hardening of the live database, after two_step_sign_in_enforced. Applied 30 December 2026.
--
-- 1. The database's web-request tool (pg_net) closed to visitors and signed-in readers.
--    THIS PART DID NOTHING: the schema belongs to supabase_admin, and a revoke by postgres is passed over without an error.
--    The access stays as Supabase sets it. It is not reachable from outside: only the public and graphql_public schemas are
--    served, and a call to net answers 406. Kept here because this file is what was run.
revoke usage on schema net from anon, authenticated;
revoke execute on all functions in schema net from anon, authenticated, public;
grant execute on all functions in schema net to postgres, service_role;

-- 2. Text a reader saves is kept free of the characters that turn text round or hide in it, whichever way it is sent: the
--    site takes them out before it sends, and this refuses them from anyone calling the API directly.
alter table public.notes
  add constraint notes_no_hidden_characters check (coalesce(title, '') || coalesce(content, '') || coalesce(entity_name, '') !~ '[\u202A-\u202E\u2066-\u2069\u200B\u2060\uFEFF]') not valid;
alter table public.notes validate constraint notes_no_hidden_characters;
alter table public.profiles
  add constraint profiles_no_hidden_characters check (coalesce(display_name, '') !~ '[\u202A-\u202E\u2066-\u2069\u200B\u2060\uFEFF]') not valid;
alter table public.profiles validate constraint profiles_no_hidden_characters;

-- 3. A new account's name is cleaned, not refused: with rule 2 alone, a sign-up whose name held such a character - sent past
--    the site's own form, or by a sign-in provider - would fail. The function is as it was, but for the one line marked.
create or replace function private.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path to ''
as $function$
declare
  meta jsonb := coalesce(new.raw_user_meta_data, '{}'::jsonb);
  shown text := left(
    nullif(btrim(
      -- changed: characters that hide, or turn text round, taken out
      regexp_replace(coalesce(meta ->> 'display_name', meta ->> 'full_name', meta ->> 'name'), '[\u202A-\u202E\u2066-\u2069\u200B\u2060\uFEFF]', '', 'g')
    ), ''),
    100
  );
  wanted text := nullif(btrim(meta ->> 'username'), '');
begin
  if wanted is not null
     and (wanted !~ '^[a-zA-Z0-9_.]{3,30}$'
          or exists (select 1 from public.profiles p where lower(p.username) = lower(wanted))) then
    wanted := null;
  end if;

  begin
    insert into public.profiles (id, email, display_name, username)
    values (new.id, new.email, shown, wanted)
    on conflict (id) do nothing;
  exception when unique_violation then
    insert into public.profiles (id, email, display_name)
    values (new.id, new.email, shown)
    on conflict (id) do nothing;
  end;
  return new;
end;
$function$;
revoke all on function private.handle_new_user() from public, anon, authenticated;
