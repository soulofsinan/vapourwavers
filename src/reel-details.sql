-- Preserve existing published reels without fabricating unknown prices/places.
alter table public.reels
  add column amount integer check(amount between 0 and 999999),
  add column place text check(length(btrim(place)) between 1 and 120),
  add column description text not null default '' check(length(description)<=1000);

-- Reject incomplete new uploads at the database as well as the Studio form.
-- Restrict this trigger to INSERT so legacy reels can still be edited and
-- deleting a package can safely clear its foreign key without deleting reels.
create function public.require_new_reel_details()
returns trigger language plpgsql security invoker set search_path='' as $$
begin
  if new.amount is null or new.place is null or new.package_id is null then
    raise exception 'New reels require amount, place, and package';
  end if;
  if not exists(select from public.packages p where p.id=new.package_id and p.active) then
    raise exception 'Select an active package';
  end if;
  return new;
end
$$;
revoke execute on function public.require_new_reel_details() from public,anon,authenticated;
create trigger require_new_reel_details
before insert on public.reels for each row execute function public.require_new_reel_details();
