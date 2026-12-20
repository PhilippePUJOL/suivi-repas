-- Format d'aliment (RG-REF-08), Nombre de parts (RG-REC-05) et renommage du mode de portion
-- 'PART' en 'FRACTION' (docs/04 §3.3, §3.4, §3.5). Les migrations déjà appliquées ne sont pas réécrites.

-- 1. Formats d'un aliment : poids de référence en grammes, facultatifs. Aucune contrainte d'ordre
--    (XS < S < M < L < XL) : la cohérence est un avertissement de l'application, jamais un check.
alter table public.aliments
  add column poids_format_xs_g numeric check (poids_format_xs_g is null or poids_format_xs_g > 0),
  add column poids_format_s_g  numeric check (poids_format_s_g  is null or poids_format_s_g  > 0),
  add column poids_format_m_g  numeric check (poids_format_m_g  is null or poids_format_m_g  > 0),
  add column poids_format_l_g  numeric check (poids_format_l_g  is null or poids_format_l_g  > 0),
  add column poids_format_xl_g numeric check (poids_format_xl_g is null or poids_format_xl_g > 0);

-- 2. Nombre de parts d'une recette ou d'un plat préparé : entier strictement positif, facultatif.
alter table public.recettes
  add column nombre_parts integer check (nombre_parts is null or nombre_parts > 0);
alter table public.plats_prepares
  add column nombre_parts integer check (nombre_parts is null or nombre_parts > 0);

-- 3. 'PART' devient 'FRACTION' (« part » désigne désormais 1/N). Seul effet sur des données existantes.
alter table public.elements_prise_alimentaire
  drop constraint elements_prise_alimentaire_mode_portion_check,
  drop constraint element_coherence_portion;
update public.elements_prise_alimentaire set mode_portion = 'FRACTION' where mode_portion = 'PART';
alter table public.elements_prise_alimentaire
  add constraint elements_prise_alimentaire_mode_portion_check
    check (mode_portion in ('GRAMMES', 'POURCENTAGE', 'FRACTION')),
  add constraint element_coherence_portion check (
    (mode_portion = 'GRAMMES' and portion_grammes is not null)
    or (mode_portion = 'POURCENTAGE' and portion_pourcentage is not null)
    or (mode_portion = 'FRACTION' and portion_numerateur is not null and portion_denominateur is not null)
  );

-- 4. enregistrer_recette : nombre_parts facultatif dans p_recette (un appel sans cette clé fonctionne toujours).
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
    insert into public.recettes (user_id, mandant_id, nom, poids_total_net_g, nombre_parts)
    values (auth.uid(), v_mandant_id, trim(p_recette->>'nom'), (p_recette->>'poids_total_net_g')::numeric,
            (p_recette->>'nombre_parts')::integer)
    returning id into v_id;
  else
    update public.recettes
       set nom = trim(p_recette->>'nom'),
           poids_total_net_g = (p_recette->>'poids_total_net_g')::numeric,
           nombre_parts = (p_recette->>'nombre_parts')::integer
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

-- 5. importer_aliments : champs de format facultatifs (clé absente = format existant inchangé en mise à jour).
create or replace function public.importer_aliments(p_mandant_id uuid, p_creations jsonb, p_mises_a_jour jsonb)
returns jsonb
language plpgsql
security invoker
set search_path = public
as $$
declare
  v_crees integer := 0;
  v_mis_a_jour integer := 0;
  v_maj jsonb;
  v integer;
begin
  if auth.uid() is null or not public.est_habilite_mandant(p_mandant_id) then
    raise exception 'Accès refusé à ce mandant.' using errcode = '42501';
  end if;

  insert into public.aliments (
    user_id, mandant_id, nom, icone, est_cuisinable, rendement_cuisson,
    energie_kcal, glucides_g, sucres_g, lipides_g, acides_gras_satures_g, proteines_g, fibres_g, sel_g,
    index_glycemique, est_non_evalue_manuel,
    poids_format_xs_g, poids_format_s_g, poids_format_m_g, poids_format_l_g, poids_format_xl_g)
  select auth.uid(), p_mandant_id, trim(x.nom), x.icone, x.est_cuisinable, x.rendement_cuisson,
         x.energie_kcal, x.glucides_g, x.sucres_g, x.lipides_g, x.acides_gras_satures_g, x.proteines_g, x.fibres_g, x.sel_g,
         x.index_glycemique, coalesce(x.est_non_evalue_manuel, false),
         x.poids_format_xs_g, x.poids_format_s_g, x.poids_format_m_g, x.poids_format_l_g, x.poids_format_xl_g
    from jsonb_to_recordset(coalesce(p_creations, '[]'::jsonb)) as x(
      nom text, icone text, est_cuisinable boolean, rendement_cuisson numeric,
      energie_kcal numeric, glucides_g numeric, sucres_g numeric, lipides_g numeric,
      acides_gras_satures_g numeric, proteines_g numeric, fibres_g numeric, sel_g numeric,
      index_glycemique integer, est_non_evalue_manuel boolean,
      poids_format_xs_g numeric, poids_format_s_g numeric, poids_format_m_g numeric,
      poids_format_l_g numeric, poids_format_xl_g numeric);
  get diagnostics v_crees = row_count;

  for v_maj in select * from jsonb_array_elements(coalesce(p_mises_a_jour, '[]'::jsonb))
  loop
    update public.aliments a set
      icone = case when v_maj->'valeurs' ? 'icone' then v_maj->'valeurs'->>'icone' else a.icone end,
      est_cuisinable = case when v_maj->'valeurs' ? 'est_cuisinable' then (v_maj->'valeurs'->>'est_cuisinable')::boolean else a.est_cuisinable end,
      rendement_cuisson = case when v_maj->'valeurs' ? 'rendement_cuisson' then (v_maj->'valeurs'->>'rendement_cuisson')::numeric else a.rendement_cuisson end,
      energie_kcal = case when v_maj->'valeurs' ? 'energie_kcal' then (v_maj->'valeurs'->>'energie_kcal')::numeric else a.energie_kcal end,
      glucides_g = case when v_maj->'valeurs' ? 'glucides_g' then (v_maj->'valeurs'->>'glucides_g')::numeric else a.glucides_g end,
      sucres_g = case when v_maj->'valeurs' ? 'sucres_g' then (v_maj->'valeurs'->>'sucres_g')::numeric else a.sucres_g end,
      lipides_g = case when v_maj->'valeurs' ? 'lipides_g' then (v_maj->'valeurs'->>'lipides_g')::numeric else a.lipides_g end,
      acides_gras_satures_g = case when v_maj->'valeurs' ? 'acides_gras_satures_g' then (v_maj->'valeurs'->>'acides_gras_satures_g')::numeric else a.acides_gras_satures_g end,
      proteines_g = case when v_maj->'valeurs' ? 'proteines_g' then (v_maj->'valeurs'->>'proteines_g')::numeric else a.proteines_g end,
      fibres_g = case when v_maj->'valeurs' ? 'fibres_g' then (v_maj->'valeurs'->>'fibres_g')::numeric else a.fibres_g end,
      sel_g = case when v_maj->'valeurs' ? 'sel_g' then (v_maj->'valeurs'->>'sel_g')::numeric else a.sel_g end,
      index_glycemique = case when v_maj->'valeurs' ? 'index_glycemique' then (v_maj->'valeurs'->>'index_glycemique')::integer else a.index_glycemique end,
      est_non_evalue_manuel = case when v_maj->'valeurs' ? 'est_non_evalue_manuel' then (v_maj->'valeurs'->>'est_non_evalue_manuel')::boolean else a.est_non_evalue_manuel end,
      poids_format_xs_g = case when v_maj->'valeurs' ? 'poids_format_xs_g' then (v_maj->'valeurs'->>'poids_format_xs_g')::numeric else a.poids_format_xs_g end,
      poids_format_s_g = case when v_maj->'valeurs' ? 'poids_format_s_g' then (v_maj->'valeurs'->>'poids_format_s_g')::numeric else a.poids_format_s_g end,
      poids_format_m_g = case when v_maj->'valeurs' ? 'poids_format_m_g' then (v_maj->'valeurs'->>'poids_format_m_g')::numeric else a.poids_format_m_g end,
      poids_format_l_g = case when v_maj->'valeurs' ? 'poids_format_l_g' then (v_maj->'valeurs'->>'poids_format_l_g')::numeric else a.poids_format_l_g end,
      poids_format_xl_g = case when v_maj->'valeurs' ? 'poids_format_xl_g' then (v_maj->'valeurs'->>'poids_format_xl_g')::numeric else a.poids_format_xl_g end
    where a.id = (v_maj->>'id')::uuid
      and a.user_id = auth.uid()
      and a.mandant_id = p_mandant_id;
    get diagnostics v = row_count;
    if v = 0 then
      raise exception 'Aliment à mettre à jour introuvable.' using errcode = 'P0002';
    end if;
    v_mis_a_jour := v_mis_a_jour + 1;
  end loop;

  return jsonb_build_object('crees', v_crees, 'mis_a_jour', v_mis_a_jour);
end;
$$;
revoke all on function public.importer_aliments(uuid, jsonb, jsonb) from public, anon;
grant execute on function public.importer_aliments(uuid, jsonb, jsonb) to authenticated;
