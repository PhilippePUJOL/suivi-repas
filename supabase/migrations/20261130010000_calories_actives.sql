-- Évolution post-MVP 13 — Calories actives de la journée (RG-ACT-01 à 03)
-- Une valeur au plus par utilisateur, mandant et jour ; l'absence de ligne vaut 0.
-- Information seule : aucune règle de cible ni de calcul ne la lit dans le MVP.

create table public.calories_actives_jour (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  mandant_id uuid not null references public.mandants(id) on delete restrict,
  jour date not null,
  kcal numeric not null check (kcal > 0 and kcal <= 20000),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (user_id, mandant_id, jour)
);
create trigger calories_actives_jour_updated_at before update on public.calories_actives_jour
  for each row execute function public.maj_updated_at();

alter table public.calories_actives_jour enable row level security;

create policy calories_actives_jour_lecture on public.calories_actives_jour
  for select to authenticated
  using (user_id = (select auth.uid()) and public.est_habilite_mandant(mandant_id));
create policy calories_actives_jour_creation on public.calories_actives_jour
  for insert to authenticated
  with check (user_id = (select auth.uid()) and public.est_habilite_mandant(mandant_id));
create policy calories_actives_jour_modification on public.calories_actives_jour
  for update to authenticated
  using (user_id = (select auth.uid()) and public.est_habilite_mandant(mandant_id))
  with check (user_id = (select auth.uid()) and public.est_habilite_mandant(mandant_id));
create policy calories_actives_jour_suppression on public.calories_actives_jour
  for delete to authenticated
  using (user_id = (select auth.uid()) and public.est_habilite_mandant(mandant_id));

grant select, insert, update, delete on public.calories_actives_jour to authenticated;

-- Définit les calories actives d'un jour : 0 supprime la ligne (valeur par défaut). Atomique.
create or replace function public.definir_calories_actives(p_mandant_id uuid, p_jour date, p_kcal numeric)
returns void
language plpgsql
security invoker
set search_path = public
as $$
begin
  if auth.uid() is null or not public.est_habilite_mandant(p_mandant_id) then
    raise exception 'Accès refusé à ce mandant.' using errcode = '42501';
  end if;
  if p_kcal is null or p_kcal < 0 or p_kcal > 20000 then
    raise exception 'Les calories actives doivent être comprises entre 0 et 20 000 kcal.' using errcode = 'P0001';
  end if;
  if p_kcal = 0 then
    delete from public.calories_actives_jour
     where user_id = auth.uid() and mandant_id = p_mandant_id and jour = p_jour;
  else
    insert into public.calories_actives_jour (user_id, mandant_id, jour, kcal)
    values (auth.uid(), p_mandant_id, p_jour, p_kcal)
    on conflict (user_id, mandant_id, jour) do update set kcal = excluded.kcal;
  end if;
end;
$$;

grant execute on function public.definir_calories_actives(uuid, date, numeric) to authenticated;
