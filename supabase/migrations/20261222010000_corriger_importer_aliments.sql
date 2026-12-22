-- Correctif de 20261220010000 : la recréation de importer_aliments avait perdu `source` et `reference_externe`
-- (colonnes ajoutées par 20261128000200), en création comme en mise à jour (RG-REF-07).
-- Cette migration recrée la fonction avec les formats (poids_format_*_g) ET source / reference_externe.
-- Signature, security invoker, search_path et droits (revoke public/anon, grant authenticated) sont inchangés.
-- Les migrations déjà appliquées ne sont pas modifiées.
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
    index_glycemique, est_non_evalue_manuel, source, reference_externe,
    poids_format_xs_g, poids_format_s_g, poids_format_m_g, poids_format_l_g, poids_format_xl_g)
  select auth.uid(), p_mandant_id, trim(x.nom), x.icone, x.est_cuisinable, x.rendement_cuisson,
         x.energie_kcal, x.glucides_g, x.sucres_g, x.lipides_g, x.acides_gras_satures_g, x.proteines_g, x.fibres_g, x.sel_g,
         x.index_glycemique, coalesce(x.est_non_evalue_manuel, false), x.source, x.reference_externe,
         x.poids_format_xs_g, x.poids_format_s_g, x.poids_format_m_g, x.poids_format_l_g, x.poids_format_xl_g
    from jsonb_to_recordset(coalesce(p_creations, '[]'::jsonb)) as x(
      nom text, icone text, est_cuisinable boolean, rendement_cuisson numeric,
      energie_kcal numeric, glucides_g numeric, sucres_g numeric, lipides_g numeric,
      acides_gras_satures_g numeric, proteines_g numeric, fibres_g numeric, sel_g numeric,
      index_glycemique integer, est_non_evalue_manuel boolean, source text, reference_externe text,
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
      source = case when v_maj->'valeurs' ? 'source' then v_maj->'valeurs'->>'source' else a.source end,
      reference_externe = case when v_maj->'valeurs' ? 'reference_externe' then v_maj->'valeurs'->>'reference_externe' else a.reference_externe end,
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
