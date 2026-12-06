alter table public.accounts add column session_version integer not null default 0;

create function public.bump_password_session_version()
returns trigger language plpgsql set search_path = '' as $$
begin
  new.session_version := old.session_version + 1;
  return new;
end;
$$;
create trigger accounts_password_changed before update of password_hash on public.accounts
for each row when (old.password_hash is distinct from new.password_hash)
execute function public.bump_password_session_version();

create table public.login_attempts (
  requester text primary key,
  attempts integer not null,
  expires_at timestamptz not null
);
create index login_attempts_expiry on public.login_attempts(expires_at);
alter table public.login_attempts enable row level security;
revoke all on public.login_attempts from public, anon, authenticated;

-- The row lock lasts through password verification and success resets the counter.
create function public.authenticate_account(p_requester text, p_username text, p_password text)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  version integer;
  reserved integer;
begin
  delete from public.login_attempts where expires_at <= now();
  insert into public.login_attempts as a (requester, attempts, expires_at)
    values (p_requester, 1, now() + interval '15 minutes')
    on conflict (requester) do update set attempts = a.attempts + 1 where a.attempts < 10
    returning attempts into reserved;
  if reserved is null then return jsonb_build_object('limited', true); end if;
  select session_version into version from public.accounts
    where username = p_username and password_hash = extensions.crypt(p_password, password_hash);
  if not found then return null; end if;
  delete from public.login_attempts where requester = p_requester;
  return jsonb_build_object('version', version);
end;
$$;
revoke all on function public.authenticate_account(text,text,text) from public, anon, authenticated;
grant execute on function public.authenticate_account(text,text,text) to service_role;

drop function public.update_account_password(text,text);
create function public.change_account_password(p_username text, p_current text, p_password text, p_version integer)
returns boolean language plpgsql security definer set search_path = '' as $$
begin
  if char_length(p_password) not between 6 and 256 or octet_length(p_password) > 72 then
    raise exception 'Invalid password length';
  end if;
  update public.accounts set password_hash = extensions.crypt(p_password, extensions.gen_salt('bf',12)),
    updated_at = now()
    where username = p_username and session_version = p_version
      and password_hash = extensions.crypt(p_current, password_hash);
  return found;
end;
$$;
revoke all on function public.change_account_password(text,text,text,integer) from public, anon, authenticated;
grant execute on function public.change_account_password(text,text,text,integer) to service_role;
