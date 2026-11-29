-- RG-REF-04 : l'index glycémique n'entre plus dans l'évaluation d'un aliment.
-- Un aliment est « Évalué » si les 8 grandeurs agrégeables sont renseignées, si le rendement de cuisson
-- l'est pour un aliment cuisinable, et s'il n'est pas marqué « non évalué » manuellement.
create or replace function public.calculer_statut_aliment()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  if new.energie_kcal is not null
     and new.glucides_g is not null
     and new.sucres_g is not null
     and new.lipides_g is not null
     and new.acides_gras_satures_g is not null
     and new.proteines_g is not null
     and new.fibres_g is not null
     and new.sel_g is not null
     and (not new.est_cuisinable or new.rendement_cuisson is not null)
     and not new.est_non_evalue_manuel then
    new.statut_evaluation := 'EVALUE';
  else
    new.statut_evaluation := 'NON_EVALUE';
  end if;
  return new;
end;
$$;

-- Recalcul des aliments existants (le déclencheur s'exécute à chaque mise à jour).
update public.aliments set statut_evaluation = statut_evaluation where statut_evaluation = 'NON_EVALUE';
