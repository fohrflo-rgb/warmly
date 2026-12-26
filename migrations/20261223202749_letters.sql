-- Sealed letters. The place comes from the key in the wool, the envelope is encrypted in the browser.
create table public.letters (
  place      text primary key check (place ~ '^[0-9a-f]{32}$'),
  envelope   text not null check (length(envelope) between 40 and 40000 and envelope ~ '^[A-Za-z0-9+/=]+\.[A-Za-z0-9+/=]+$'),
  proof      text not null check (proof ~ '^[0-9a-f]{64}$'),
  posted_at  timestamptz not null default now()
);
create index letters_posted_idx on public.letters (posted_at);

-- Nobody reads or writes the table itself: no grant and no policy. The three functions below are the only doors,
-- so letters cannot be listed, counted or searched. Whoever asks must already know the exact place.
alter table public.letters enable row level security;
revoke all on public.letters from anon, authenticated;

create function public.post_letter(place text, envelope text, proof text) returns boolean
  language plpgsql volatile security definer set search_path = '' as $$
begin
  -- A free database and an open door need a limit: at most 60 letters a minute and 20000 in all.
  if (select count(*) from public.letters l where l.posted_at > now() - interval '1 minute') >= 60
     or (select count(*) from public.letters) >= 20000 then
    raise exception 'The letter box is full for the moment.' using errcode = 'P0001';
  end if;
  insert into public.letters (place, envelope, proof) values (post_letter.place, post_letter.envelope, post_letter.proof);
  return true;
end $$;

create function public.open_letter(place text) returns text
  language sql stable security definer set search_path = '' as $$
  select l.envelope from public.letters l where l.place = open_letter.place
$$;

-- Only the writer holds the token whose hash was stored with the letter.
create function public.burn_letter(place text, token text) returns boolean
  language sql volatile security definer set search_path = '' as $$
  with gone as (
    delete from public.letters l where l.place = burn_letter.place
      and l.proof = encode(sha256(convert_to(burn_letter.token, 'UTF8')), 'hex') returning 1)
  select exists (select 1 from gone)
$$;

revoke execute on function public.post_letter(text, text, text), public.open_letter(text), public.burn_letter(text, text) from public;
grant execute on function public.post_letter(text, text, text), public.open_letter(text), public.burn_letter(text, text) to anon, authenticated;
