-- Chantier A1 — Gestion des types de prise alimentaire (F-CFG-01, RG-TMP-02, RG-TMP-07)
-- RPC atomiques, SECURITY INVOKER (soumises à la RLS). L'index unique partiel sur la priorité
-- (non différable) impose un renumérotage en deux temps, dans une seule transaction.

-- Création : priorité = rang suivant le dernier rang des types non archivés.
create or replace function public.creer_type_prise_alimentaire(
  p_mandant_id uuid, p_libelle text, p_icone text, p_fenetre_debut time, p_fenetre_fin time)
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
  insert into public.types_prise_alimentaire
    (user_id, mandant_id, libelle, icone, fenetre_debut, fenetre_fin, priorite)
  select auth.uid(), p_mandant_id, trim(p_libelle), p_icone, p_fenetre_debut, p_fenetre_fin,
         coalesce(max(t.priorite), 0) + 1
    from public.types_prise_alimentaire t
   where t.user_id = auth.uid() and t.mandant_id = p_mandant_id and not t.est_archive
  returning id into v_id;
  return v_id;
end;
$$;

-- Réordonnancement : p_ids_ordonnes = tous les types non archivés, du plus prioritaire au moins prioritaire.
create or replace function public.reordonner_types_prise_alimentaire(p_mandant_id uuid, p_ids_ordonnes uuid[])
returns void
language plpgsql
security invoker
set search_path = public
as $$
declare
  v_decalage integer;
begin
  if auth.uid() is null or not public.est_habilite_mandant(p_mandant_id) then
    raise exception 'Accès refusé à ce mandant.' using errcode = '42501';
  end if;
  if (select count(*) from unnest(p_ids_ordonnes)) <> (select count(distinct x) from unnest(p_ids_ordonnes) x)
     or exists (
       (select id from public.types_prise_alimentaire
         where user_id = auth.uid() and mandant_id = p_mandant_id and not est_archive
        except select unnest(p_ids_ordonnes))
       union all
       (select unnest(p_ids_ordonnes)
        except select id from public.types_prise_alimentaire
         where user_id = auth.uid() and mandant_id = p_mandant_id and not est_archive)) then
    raise exception 'La liste des types a changé. Rechargez l''écran puis réessayez.' using errcode = 'P0001';
  end if;
  select coalesce(max(priorite), 0) + 1 into v_decalage
    from public.types_prise_alimentaire where user_id = auth.uid() and mandant_id = p_mandant_id;
  -- Temps 1 : sortir toutes les priorités de la plage finale ; temps 2 : renuméroter.
  update public.types_prise_alimentaire
     set priorite = priorite + v_decalage
   where user_id = auth.uid() and mandant_id = p_mandant_id and not est_archive;
  update public.types_prise_alimentaire t
     set priorite = o.rang
    from (select u.id, u.rang::integer as rang from unnest(p_ids_ordonnes) with ordinality as u(id, rang)) o
   where t.id = o.id and t.user_id = auth.uid() and t.mandant_id = p_mandant_id;
end;
$$;

-- Restauration : le type revient avec la priorité la plus basse (RG-TMP-07).
create or replace function public.restaurer_type_prise_alimentaire(p_mandant_id uuid, p_id uuid)
returns void
language plpgsql
security invoker
set search_path = public
as $$
begin
  if auth.uid() is null or not public.est_habilite_mandant(p_mandant_id) then
    raise exception 'Accès refusé à ce mandant.' using errcode = '42501';
  end if;
  update public.types_prise_alimentaire
     set est_archive = false,
         priorite = (select coalesce(max(t.priorite), 0) + 1 from public.types_prise_alimentaire t
                      where t.user_id = auth.uid() and t.mandant_id = p_mandant_id and not t.est_archive)
   where id = p_id and user_id = auth.uid() and mandant_id = p_mandant_id and est_archive;
  if not found then
    raise exception 'Type de prise alimentaire introuvable ou déjà actif.' using errcode = 'P0001';
  end if;
end;
$$;

-- Désignation du Type par défaut : un seul à la fois (RG-TMP-02), jamais un type archivé.
create or replace function public.designer_type_par_defaut(p_mandant_id uuid, p_id uuid)
returns void
language plpgsql
security invoker
set search_path = public
as $$
begin
  if auth.uid() is null or not public.est_habilite_mandant(p_mandant_id) then
    raise exception 'Accès refusé à ce mandant.' using errcode = '42501';
  end if;
  if not exists (select 1 from public.types_prise_alimentaire
                  where id = p_id and user_id = auth.uid() and mandant_id = p_mandant_id and not est_archive) then
    raise exception 'Seul un type actif peut être désigné comme type par défaut.' using errcode = 'P0001';
  end if;
  update public.types_prise_alimentaire set est_type_par_defaut = false
   where user_id = auth.uid() and mandant_id = p_mandant_id and est_type_par_defaut and id <> p_id;
  update public.types_prise_alimentaire set est_type_par_defaut = true
   where id = p_id and user_id = auth.uid() and mandant_id = p_mandant_id;
end;
$$;

revoke all on function public.creer_type_prise_alimentaire(uuid, text, text, time, time) from public, anon;
revoke all on function public.reordonner_types_prise_alimentaire(uuid, uuid[]) from public, anon;
revoke all on function public.restaurer_type_prise_alimentaire(uuid, uuid) from public, anon;
revoke all on function public.designer_type_par_defaut(uuid, uuid) from public, anon;
grant execute on function public.creer_type_prise_alimentaire(uuid, text, text, time, time) to authenticated;
grant execute on function public.reordonner_types_prise_alimentaire(uuid, uuid[]) to authenticated;
grant execute on function public.restaurer_type_prise_alimentaire(uuid, uuid) to authenticated;
grant execute on function public.designer_type_par_defaut(uuid, uuid) to authenticated;
