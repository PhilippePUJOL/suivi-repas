-- Chantier C1 — Enregistrement atomique d'une recette et de sa composition (F-CAT-02)
-- Une seule transaction : la recette et toutes ses lignes sont enregistrées ensemble, ou rien
-- (aucune fausse réussite, NFR-SUP-REL-01). SECURITY INVOKER : soumise à la RLS.
--
-- p_recette : { id (absent en création), mandant_id, nom, poids_total_net_g }
-- p_compositions : [{ aliment_id, etat_aliment, poids_g, est_element_supprime }]
-- En modification, la composition existante est remplacée par p_compositions (les lignes
-- « Élément supprimé » conservées par l'écran sont renvoyées avec est_element_supprime = true).
-- Renvoie l'id de la recette.

create or replace function public.enregistrer_recette(p_recette jsonb, p_compositions jsonb)
returns uuid
language plpgsql
security invoker
set search_path = public
as $$
declare
  v_id uuid := nullif(p_recette->>'id', '')::uuid;
  v_mandant_id uuid := (p_recette->>'mandant_id')::uuid;
  v_ligne jsonb;
  v_position integer := 0;
  v_aliment_id uuid;
  v_etat text;
  v_supprime boolean;
  v_cuisinable boolean;
begin
  if auth.uid() is null or v_mandant_id is null or not public.est_habilite_mandant(v_mandant_id) then
    raise exception 'Accès refusé à ce mandant.' using errcode = '42501';
  end if;
  if coalesce(trim(p_recette->>'nom'), '') = '' then
    raise exception 'Saisissez le nom de la recette.' using errcode = 'P0001', hint = 'NOM_VIDE';
  end if;
  if jsonb_typeof(p_compositions) <> 'array' or jsonb_array_length(p_compositions) = 0 then
    raise exception 'Ajoutez au moins un aliment à la recette.' using errcode = 'P0001', hint = 'RECETTE_VIDE';
  end if;

  if v_id is null then
    insert into public.recettes (user_id, mandant_id, nom, poids_total_net_g)
    values (auth.uid(), v_mandant_id, trim(p_recette->>'nom'), (p_recette->>'poids_total_net_g')::numeric)
    returning id into v_id;
  else
    update public.recettes
       set nom = trim(p_recette->>'nom'),
           poids_total_net_g = (p_recette->>'poids_total_net_g')::numeric
     where id = v_id and user_id = auth.uid() and mandant_id = v_mandant_id;
    if not found then
      raise exception 'Recette introuvable.' using errcode = 'P0002';
    end if;
    delete from public.compositions_recette where recette_id = v_id;
  end if;

  for v_ligne in select * from jsonb_array_elements(p_compositions)
  loop
    v_supprime := coalesce((v_ligne->>'est_element_supprime')::boolean, false);
    v_aliment_id := case when v_supprime then null else nullif(v_ligne->>'aliment_id', '')::uuid end;
    v_etat := nullif(v_ligne->>'etat_aliment', '');
    if not v_supprime then
      if v_aliment_id is null then
        raise exception 'Une ligne de la recette n''a pas d''aliment.' using errcode = 'P0001', hint = 'ALIMENT_MANQUANT';
      end if;
      select est_cuisinable into v_cuisinable from public.aliments
       where id = v_aliment_id and mandant_id = v_mandant_id and user_id = auth.uid();
      if not found then
        raise exception 'Un aliment de la recette est introuvable.' using errcode = 'P0001', hint = 'ALIMENT_INTROUVABLE';
      end if;
      -- RG-ETAT-02 : état obligatoire pour un aliment qui se cuisine ; aucun état pour un état unique.
      if v_cuisinable and v_etat is null then
        raise exception 'Indiquez si le poids est cru ou cuit pour les aliments qui se cuisinent.' using errcode = 'P0001', hint = 'ETAT_MANQUANT';
      end if;
      if not v_cuisinable then v_etat := null; end if;
    else
      v_etat := null;
    end if;

    insert into public.compositions_recette (
      recette_id, user_id, mandant_id, aliment_id, etat_aliment, poids_g,
      est_element_supprime, libelle_element_supprime, position)
    values (
      v_id, auth.uid(), v_mandant_id, v_aliment_id, v_etat, (v_ligne->>'poids_g')::numeric,
      v_supprime, case when v_supprime then 'Élément supprimé' else null end, v_position);
    v_position := v_position + 1;
  end loop;

  return v_id;
end;
$$;
revoke all on function public.enregistrer_recette(jsonb, jsonb) from public, anon;
grant execute on function public.enregistrer_recette(jsonb, jsonb) to authenticated;
