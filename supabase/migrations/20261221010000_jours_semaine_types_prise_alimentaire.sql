-- Jours de la semaine d'un type de prise alimentaire (RG-TMP-08, docs/04 §3.2).
-- Numérotation ISO : 1 = lundi … 7 = dimanche. Valeur par défaut : tous les jours.
-- Les types existants gardent donc leur comportement (aucune migration de données).

create or replace function public.jours_semaine_valides(p_jours smallint[])
returns boolean
language sql
immutable
as $$
  select p_jours is not null
     and cardinality(p_jours) between 1 and 7
     and p_jours <@ array[1, 2, 3, 4, 5, 6, 7]::smallint[]
     and cardinality(p_jours) = (select count(distinct j) from unnest(p_jours) as j);
$$;

alter table public.types_prise_alimentaire
  add column jours_semaine smallint[] not null default array[1, 2, 3, 4, 5, 6, 7]::smallint[];

alter table public.types_prise_alimentaire
  add constraint types_prise_alimentaire_jours_valides check (public.jours_semaine_valides(jours_semaine));

-- Création : nouveau paramètre facultatif p_jours_semaine (tous les jours par défaut).
drop function public.creer_type_prise_alimentaire(uuid, text, text, time, time);

create or replace function public.creer_type_prise_alimentaire(
  p_mandant_id uuid, p_libelle text, p_icone text, p_fenetre_debut time, p_fenetre_fin time,
  p_jours_semaine smallint[] default array[1, 2, 3, 4, 5, 6, 7]::smallint[])
returns uuid
language plpgsql
security invoker
set search_path = public
as $$
declare
  v_id uuid;
begin
  if auth.uid() is null or not public.est_habilite_mandant(p_mandant_id) then
    raise exception 'Accès refusé à ce mandant.' using errcode = '42501';
  end if;
  if p_fenetre_debut = p_fenetre_fin then
    raise exception 'L''heure de début et l''heure de fin doivent être différentes.' using errcode = 'P0001';
  end if;
  if not public.jours_semaine_valides(p_jours_semaine) then
    raise exception 'Choisissez au moins un jour de la semaine.' using errcode = 'P0001';
  end if;
  insert into public.types_prise_alimentaire
    (user_id, mandant_id, libelle, icone, fenetre_debut, fenetre_fin, jours_semaine, priorite)
  select auth.uid(), p_mandant_id, trim(p_libelle), p_icone, p_fenetre_debut, p_fenetre_fin,
         (select array_agg(j order by j) from unnest(p_jours_semaine) as j),
         coalesce(max(t.priorite), 0) + 1
    from public.types_prise_alimentaire t
   where t.user_id = auth.uid() and t.mandant_id = p_mandant_id and not t.est_archive
  returning id into v_id;
  return v_id;
end;
$$;
revoke all on function public.creer_type_prise_alimentaire(uuid, text, text, time, time, smallint[]) from public, anon;
grant execute on function public.creer_type_prise_alimentaire(uuid, text, text, time, time, smallint[]) to authenticated;
