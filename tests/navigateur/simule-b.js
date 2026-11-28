// Client simulé du chantier B (saisie rapide, journal) : étend le client partagé sans le modifier.
// Ajoute neq, le tri décroissant, le filtre « elements.<colonne> » et des données d'historique
// (prises récentes, un aliment archivé, des bases courantes).
import { clientSimule } from './client-simule.js';

const { base } = clientSimule;
const RequeteDeBase = clientSimule.from('aliments').constructor;

class RequeteB extends RequeteDeBase {
  neq(col, val) { this.filtres.push((r) => r[col] !== val); return this; }
  order(col, options = {}) { this.tri.push(options.ascending === false ? `-${col}` : col); return this; }
  eq(col, val) {
    if (col.startsWith('elements.')) {
      const colonne = col.slice('elements.'.length);
      this.filtres.push((p) => base.elements_prise_alimentaire.some((e) => e.prise_alimentaire_id === p.id && e[colonne] === val));
      this.colonneElement = { colonne, val };
      return this;
    }
    return super.eq(col, val);
  }
  executer() {
    const descendants = this.tri.filter((t) => t.startsWith('-')).map((t) => t.slice(1));
    this.tri = this.tri.filter((t) => !t.startsWith('-'));
    const limite = this.limite;
    if (descendants.length) this.limite = undefined;
    const sortie = super.executer();
    if (descendants.length && Array.isArray(sortie.data)) {
      const col = descendants[0];
      sortie.data.sort((x, y) => (x[col] < y[col] ? 1 : x[col] > y[col] ? -1 : 0));
      if (limite) sortie.data = sortie.data.slice(0, limite);
    }
    if (this.colonneElement && Array.isArray(sortie.data)) {
      const { colonne, val } = this.colonneElement;
      sortie.data = sortie.data.map((p) => ({ ...p, elements: p.elements.filter((e) => e[colonne] === val) }));
    }
    return sortie;
  }
}

// ---------------------------------------------------------------- données d'essai
const mandant = 'm-test';
const aliment = (nom) => base.aliments.find((a) => a.nom === nom);
const type = (libelle) => base.types_prise_alimentaire.find((t) => t.libelle === libelle);

// Aliments : bases courantes, un aliment archivé.
Object.assign(aliment('Huile d\'olive'), { est_base_courante: true, grammage_base_defaut: 10 });
Object.assign(aliment('Moutarde'), { est_base_courante: true, grammage_base_defaut: 5 });
Object.assign(aliment('Riz basmati'), { est_base_courante: true, grammage_base_defaut: 150 });
base.aliments.push({ ...aliment('Moutarde'), id: 'a-archive', nom: 'Ancien condiment', est_archive: true, est_base_courante: false });

let compteur = 0;
function ajouterPrise(joursAvant, heure, libelleType, lignes) {
  const date = new Date();
  date.setDate(date.getDate() - joursAvant);
  const [h, m] = heure.split(':').map(Number);
  date.setHours(h, m, 0, 0);
  const id = `p-b${++compteur}`;
  const pad = (n) => String(n).padStart(2, '0');
  base.prises_alimentaires.push({
    id, mandant_id: mandant, type_prise_alimentaire_id: type(libelleType).id,
    horodatage_prise: date.toISOString(), date_locale: `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`,
  });
  lignes.forEach(([nom, g, etat, note, idForce], position) => base.elements_prise_alimentaire.push({
    id: `e-b${++compteur}`, prise_alimentaire_id: id, mandant_id: mandant, type_element: 'ALIMENT',
    aliment_id: idForce ?? aliment(nom).id, recette_id: null, plat_prepare_id: null, etat_aliment: etat ?? null,
    mode_portion: 'GRAMMES', portion_grammes: g, portion_pourcentage: null, portion_numerateur: null, portion_denominateur: null,
    note_libre: note ?? null, est_element_supprime: false, libelle_element_supprime: null, position,
  }));
  return id;
}

ajouterPrise(1, '12:30', 'Déjeuner', [['Riz basmati', 150, 'CUIT'], ['Filet de poulet', 120, 'CRU', 'poêlé'], ['Huile d\'olive', 10]]);
ajouterPrise(2, '12:15', 'Déjeuner', [['Riz basmati', 200, 'CUIT'], ['Moutarde', 5], ['Ancien condiment', 20, null, null, 'a-archive']]);
ajouterPrise(3, '12:45', 'Déjeuner', [['Filet de poulet', 100, 'CRU'], ['Huile d\'olive', 10]]);
ajouterPrise(1, '19:45', 'Dîner', [['Moutarde', 5]]);

export { clientSimule as clientBase };
export const clientSimuleB = { ...clientSimule, from: (table) => new RequeteB(table) };
export { clientSimuleB as clientSimule };
