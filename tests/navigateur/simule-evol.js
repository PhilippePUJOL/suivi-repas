// Client simulé des évolutions 11 à 15 : données de l'accueil (A2) + calories actives de la journée.
import './simule-a2.js';
import { clientSimule } from './client-simule.js';

const { base } = clientSimule;
base.calories_actives_jour = base.calories_actives_jour ?? [];

const appelOrigine = clientSimule.rpc;
clientSimule.rpc = async (nom, args) => {
  if (nom !== 'definir_calories_actives') return appelOrigine(nom, args);
  await new Promise((r) => setTimeout(r, 200));
  const { p_mandant_id: m, p_jour: jour, p_kcal: kcal } = args;
  base.calories_actives_jour = base.calories_actives_jour.filter((l) => !(l.mandant_id === m && l.jour === jour));
  if (kcal > 0) base.calories_actives_jour.push({ id: `ca-${jour}`, mandant_id: m, jour, kcal });
  return { data: null, error: null };
};

export { clientSimule };
