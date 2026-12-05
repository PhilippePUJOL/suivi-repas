// Vues Semaine et 7 jours (docs/03 §5.2.2, §5.2.3, F-DASH-03, F-DASH-04, RG-CIB-03).
import { el } from '../../dom.js';
import { indicateurIncompletude, blocValeurs } from '../../ui.js';
import { construireBarres } from '../../ui-barres-groupes.js';
import { listerPrisesPeriode } from '../../../../shared/services/agregat.service.js';
import { lireCaloriesActivesPeriode } from '../../../../shared/services/calories-actives.service.js';
import { formaterValeur } from '../../../../shared/utils/calcul-nutritionnel.js';
import {
  ciblesEffectivesDuJour, moyenneCiblesEffectives, positionner, ecartACible, libellePosition, libelleEnergieSurCible,
  nuanceEcart, ecartMoyenEnergie, formaterCompact,
} from '../../../../shared/utils/cible-nutritionnelle.js';
import {
  agregatsParJour, agregatPeriode, joursDeLaSemaine, septDerniersJours,
} from '../../../../shared/utils/agregat-periode.js';
import { GRANDEURS_AGREGEABLES } from '../../../../shared/utils/grandeurs.js';
import { libelleDate, dateLocale } from '../../../../shared/utils/fenetre-temporelle.js';

const MOIS = new Intl.DateTimeFormat('fr-FR', { month: 'long' });
const JOUR_COURT = new Intl.DateTimeFormat('fr-FR', { weekday: 'short' });
const dateDe = (texte) => { const [a, m, j] = texte.split('-').map(Number); return new Date(a, m - 1, j); };

/** « Semaine du 23 au 29 novembre » ou « Semaine du 30 novembre au 6 décembre ». */
export function libelleSemaine(jours) {
  const debut = dateDe(jours[0]);
  const fin = dateDe(jours[6]);
  const memeMois = debut.getMonth() === fin.getMonth();
  return memeMois
    ? `Semaine du ${debut.getDate()} au ${fin.getDate()} ${MOIS.format(fin)}`
    : `Semaine du ${debut.getDate()} ${MOIS.format(debut)} au ${fin.getDate()} ${MOIS.format(fin)}`;
}

/** Cibles effectives moyennes des jours avec prises (RG-CIB-03) : { grandeur: cible }. */
function ciblesMoyennes(cibles, poids, joursAvecPrises, actives) {
  const parJour = joursAvecPrises.map((j) => ciblesEffectivesDuJour(cibles, poids, j.date, actives[j.date] ?? 0));
  const resultat = {};
  for (const g of GRANDEURS_AGREGEABLES) {
    const duGrandeur = parJour.map((c) => c[g]).filter(Boolean);
    if (duGrandeur.length > 0) resultat[g] = moyenneCiblesEffectives(duGrandeur);
  }
  return resultat;
}

/** Premier jour incomplet de la période : le tap sur l'indicateur mène au journal de ce jour (F-DASH-04). */
function premierJourIncomplet(jours) {
  return jours.find((j) => j.agregat.estIncomplet)?.date ?? jours.find((j) => j.nbPrises > 0)?.date;
}

/**
 * Carte « Moyenne journalière », commune aux vues Semaine et 7 jours, suivie de l'agrégat de la période
 * dans la vue Semaine seulement : la vue 7 jours n'affiche que des moyennes, sans texte explicatif (F-DASH-03).
 */
function blocsMoyenne({ jours, periode, cibles, poids, actives, versJournal, titrePeriode, avecAgregat = true }) {
  const avecPrises = jours.filter((j) => j.nbPrises > 0);
  const surIncompletude = () => versJournal(premierJourIncomplet(jours));

  const moyenne = el('section', { class: 'carte pile', 'aria-labelledby': 'titre-moyenne' },
    el('h2', { id: 'titre-moyenne', class: 'texte-secondaire' }, 'Moyenne journalière'));
  if (periode.moyenne === null) {
    moyenne.append(
      el('p', { class: 'total-jour' }, '—'),
      el('p', { class: 'texte-secondaire' }, 'Aucune prise alimentaire sur la période'));
  } else {
    const n = periode.nbJoursAvecPrises;
    moyenne.append(
      ...(avecAgregat ? [el('p', { class: 'texte-secondaire' }, `Moyenne sur ${n} jour${n > 1 ? 's' : ''} avec prises`)] : []),
      construireBarres({
        valeurs: periode.moyenne, cibles: ciblesMoyennes(cibles, poids, avecPrises, actives), avecEnergie: true,
        causes: periode.causes, surIncompletude,
      }));
  }

  if (!avecAgregat) return [moyenne];
  const agregat = el('section', { class: 'carte pile', 'aria-labelledby': 'titre-agregat' },
    el('div', { class: 'ligne' },
      el('h2', { id: 'titre-agregat', class: 'texte-secondaire grandit' }, `Agrégat nutritionnel ${titrePeriode}`),
      indicateurIncompletude(periode.causes, surIncompletude)),
    blocValeurs(periode.total.valeurs));
  return [moyenne, agregat];
}

// ---------- Vue Semaine

/**
 * @param {{ mandantId: string, date: string, cibles: object[], poids: object[], versJournal: (date?: string) => void }} p
 * @returns {Promise<{ titre: string, blocs: Node[] }>}
 */
export async function construireVueSemaine({ mandantId, date, cibles, poids, versJournal }) {
  const dates = joursDeLaSemaine(date);
  const [prises, actives] = await Promise.all([
    listerPrisesPeriode(mandantId, dates[0], dates[6]),
    lireCaloriesActivesPeriode(mandantId, dates[0], dates[6]).catch(() => ({})),
  ]);
  const jours = agregatsParJour(prises, dates);
  const periode = agregatPeriode(jours);

  const liste = el('ul', { class: 'jours-semaine', 'aria-label': 'Énergie de chaque jour de la semaine' },
    jours.map((j) => {
      // « consommé / cible » comme la vue Jour : cible = référence énergétique du jour (cible d'énergie + calories actives, RG-ACT-03).
      const cibleEnergie = ciblesEffectivesDuJour(cibles, poids, j.date, actives[j.date] ?? 0).energie_kcal;
      const energie = j.nbPrises === 0 ? null : libelleEnergieSurCible(j.agregat.valeurs.energie_kcal, cibleEnergie);
      return el('li', {},
        el('button', {
          class: 'jour-semaine', type: 'button', onclick: () => versJournal(j.date),
          'aria-label': `${libelleDate(j.date)} : ${energie === null ? 'aucune prise alimentaire' : energie.replace(' / ', ' sur ').replace('kcal', 'kilocalories')}. Ouvrir le journal`,
        },
        el('span', { class: 'grandit' }, libelleDate(j.date)),
        j.nbPrises > 0 && indicateurIncompletude(j.agregat.causes),
        el('span', { class: 'nombre' }, energie ?? '—')));
    }));

  return {
    titre: libelleSemaine(dates),
    blocs: [
      ...blocsMoyenne({ jours, periode, cibles, poids, actives, versJournal, titrePeriode: 'de la semaine' }),
      el('section', { class: 'carte pile', 'aria-labelledby': 'titre-jours' },
        el('h2', { id: 'titre-jours', class: 'texte-secondaire' }, 'Les 7 jours'), liste),
    ],
  };
}

// ---------- Vue 7 jours

function graphique({ jours, cibles, poids, actives, versJournal }) {
  const energies = jours.map((j) => j.agregat.valeurs.energie_kcal);
  const effectives = jours.map((j) => ciblesEffectivesDuJour(cibles, poids, j.date, actives[j.date] ?? 0).energie_kcal);
  const avecCible = effectives.some((c) => c?.calculable);
  // Valeur tracée : énergie consommée moins dépense énergétique du jour (cible d'énergie assimilée au
  // métabolisme de base (BMR) + calories actives, RG-ACT-03), ou énergie du jour sans cible.
  const valeurs = jours.map((j, i) => {
    if (j.nbPrises === 0) return null;
    return avecCible ? ecartACible(energies[i], effectives[i]) : energies[i];
  });
  const tracables = valeurs.filter((v) => v !== null);
  const max = Math.max(0, ...tracables);
  const min = Math.min(0, ...tracables);
  const etendue = max - min || 1;
  const positionZero = avecCible ? (max / etendue) * 100 : 100; // % depuis le haut

  const colonnes = jours.map((j, i) => {
    const v = valeurs[i];
    const aDesPrises = j.nbPrises > 0;
    const texteJour = !aDesPrises
      ? `${libelleDate(j.date)} : aucune prise alimentaire`
      : `${libelleDate(j.date)} : ${formaterValeur('energie_kcal', energies[i])} kcal${avecCible && effectives[i]?.calculable ? ` (${libellePosition('energie_kcal', positionner(energies[i], effectives[i]))})` : ''}`;
    // Nuance par sens et par seuil d'écart (100 / 300 / 500 kcal) ; sans cible d'énergie, couleur unique.
    const nuance = avecCible ? nuanceEcart(v) : null;
    const barre = el('span', { class: `graphe__barre${nuance ? ` graphe__barre--${nuance.sens}-${nuance.niveau}` : ''}` });
    if (v !== null && v !== 0) {
      const hauteur = (Math.abs(v) / etendue) * 100;
      Object.assign(barre.style, v >= 0
        ? { bottom: `${100 - positionZero}%`, height: `${hauteur}%` }
        : { top: `${positionZero}%`, height: `${hauteur}%` });
    } else if (v === 0) {
      Object.assign(barre.style, { top: `calc(${positionZero}% - 1px)`, height: '2px' });
    }
    // Étiquette de l'écart du jour (F-DASH-03) : frère de la barre dans la zone, placée au-dessus de l'extrémité
    // d'une barre positive, au-dessous d'une barre négative ou nulle. Seulement dans le diagramme des écarts.
    let etiquette = null;
    if (avecCible && v !== null) {
      const arrondi = Math.round(v);
      const hauteurPct = (Math.abs(v) / etendue) * 100;
      etiquette = el('span', { class: 'graphe__etiquette', 'aria-hidden': 'true' },
        `${arrondi > 0 ? '+' : ''}${formaterCompact('energie_kcal', arrondi)}`);
      etiquette.style.top = v > 0
        ? `calc(${positionZero}% - ${hauteurPct}% - 16px)`
        : `calc(${positionZero}% + ${hauteurPct}% + 2px)`;
    }
    // Colonne non interactive : le détail du jour est porté par le libellé accessible et l'étiquette d'écart.
    const bouton = el('div', { class: 'graphe__colonne', role: 'img', 'aria-label': texteJour },
      el('span', { class: 'graphe__incompletude' }, aDesPrises && indicateurIncompletude(j.agregat.causes)),
      el('span', { class: 'graphe__zone' }, barre, etiquette),
      el('span', { class: 'graphe__jour' }, JOUR_COURT.format(dateDe(j.date)).replace('.', '')),
      el('span', { class: 'graphe__date' }, String(dateDe(j.date).getDate())));
    return bouton;
  });

  const grille = el('div', { class: 'graphe__grille' }, colonnes);
  grille.style.setProperty('--zero', `${positionZero}%`);

  // Écart moyen à la dépense énergétique, sur les seuls jours où les deux sont connues (F-DASH-03).
  const moyen = avecCible
    ? ecartMoyenEnergie(jours.map((j, i) => ({ energie: energies[i], nbPrises: j.nbPrises, cible: effectives[i] })))
    : null;
  let pastilleEcart = null;
  if (moyen) {
    const nuance = nuanceEcart(moyen.ecart);
    const valeur = formaterCompact('energie_kcal', moyen.ecart);
    const nul = valeur === '0';
    // Le signe + ou − porte le sens hors de la cible ; seul « dans la cible » reçoit le symbole ✓ (pas de sens par la couleur seule).
    const symbole = nuance.sens === 'cible' ? '✓ ' : '';
    const texte = `${symbole}${!nul && moyen.ecart > 0 ? '+' : ''}${valeur} kcal/j`;
    const n = moyen.nbJours;
    const sensLu = nuance.sens === 'cible' ? 'dans la cible'
      : nuance.sens === 'positif' ? 'au-dessus de la dépense' : 'sous la dépense';
    // Pastille seule, sur la ligne du titre : le libellé accessible énonce l'écart moyen et le nombre de jours.
    pastilleEcart = el('strong', {
      class: `pastille-ecart pastille-ecart--${nuance.sens}-${nuance.niveau}`,
      title: `Écart moyen sur ${n} jour${n > 1 ? 's' : ''}`,
      'aria-label': `Écart moyen de ${valeur.replace('−', '')} kilocalories par jour, ${sensLu}, sur ${n} jour${n > 1 ? 's' : ''}`,
    }, texte);
  }

  return el('section', { class: `carte pile graphe${avecCible ? ' graphe--ecarts' : ''}`, 'aria-labelledby': 'titre-graphe' },
    el('div', { class: 'graphe__entete' },
      el('h2', { id: 'titre-graphe', class: 'texte-secondaire' }, avecCible ? 'Écart à la dépense énergétique' : 'Énergie par jour'),
      pastilleEcart),
    grille);
}

/**
 * Vue glissante des 7 derniers jours se terminant aujourd'hui inclus.
 * @returns {Promise<{ titre: string, blocs: Node[] }>}
 */
export async function construireVue7Jours({ mandantId, cibles, poids, versJournal, aujourdhui = dateLocale(new Date()) }) {
  const dates = septDerniersJours(aujourdhui);
  const [prises, actives] = await Promise.all([
    listerPrisesPeriode(mandantId, dates[0], dates[6]),
    lireCaloriesActivesPeriode(mandantId, dates[0], dates[6]).catch(() => ({})),
  ]);
  const jours = agregatsParJour(prises, dates);
  const periode = agregatPeriode(jours);
  return {
    titre: '7 derniers jours',
    blocs: [
      graphique({ jours, cibles, poids, actives, versJournal }),
      ...blocsMoyenne({ jours, periode, cibles, poids, actives, versJournal, titrePeriode: 'des 7 jours', avecAgregat: false }),
    ],
  };
}
