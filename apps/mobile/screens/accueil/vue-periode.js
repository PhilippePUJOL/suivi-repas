// Vues Semaine et 7 jours (docs/03 §5.2.2, §5.2.3, F-DASH-03, F-DASH-04, RG-CIB-03).
import { el } from '../../dom.js';
import { indicateurIncompletude, blocValeurs } from '../../ui.js';
import { construireBarres } from '../../ui-barres-groupes.js';
import { listerPrisesPeriode } from '../../../../shared/services/agregat.service.js';
import { lireCaloriesActivesPeriode } from '../../../../shared/services/calories-actives.service.js';
import { formaterValeur } from '../../../../shared/utils/calcul-nutritionnel.js';
import {
  ciblesEffectivesDuJour, moyenneCiblesEffectives, positionner, ecartACible, libellePosition, libelleCibleEffective, indicateurPosition,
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

/** Carte « Moyenne journalière » + agrégat de la période, communes aux vues Semaine et 7 jours. */
function blocsMoyenne({ jours, periode, cibles, poids, actives, versJournal, titrePeriode }) {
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
      el('p', { class: 'texte-secondaire' }, `Moyenne sur ${n} jour${n > 1 ? 's' : ''} avec prises`),
      construireBarres({
        valeurs: periode.moyenne, cibles: ciblesMoyennes(cibles, poids, avecPrises, actives), avecEnergie: true,
        causes: periode.causes, surIncompletude,
      }));
  }

  const agregat = el('section', { class: 'carte pile', 'aria-labelledby': 'titre-agregat' },
    el('div', { class: 'ligne' },
      el('h2', { id: 'titre-agregat', class: 'texte-secondaire grandit' }, `Agrégat nutritionnel ${titrePeriode}`),
      indicateurIncompletude(periode.causes, surIncompletude)),
    blocValeurs(periode.total.valeurs));
  return [moyenne, agregat];
}

/** Pastille ✓ / ✗ de l'énergie d'un jour face à la cible d'énergie (si elle existe), sans écart chiffré (RG-CIB-03). */
function pastilleEnergie(jour, cibleEnergie) {
  if (jour.nbPrises === 0) return null;
  const i = indicateurPosition('energie_kcal', positionner(jour.agregat.valeurs.energie_kcal, cibleEnergie));
  if (!i) return null;
  return el('span', { class: `badge${i.hors ? ' badge--hors' : ''}`, role: 'img', 'aria-label': i.libelle, title: i.libelle }, i.symbole);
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
      const cibleEnergie = ciblesEffectivesDuJour(cibles, poids, j.date, actives[j.date] ?? 0).energie_kcal;
      return el('li', {},
        el('button', {
          class: 'jour-semaine', type: 'button', onclick: () => versJournal(j.date),
          'aria-label': `${libelleDate(j.date)} : ${j.nbPrises === 0 ? 'aucune prise alimentaire' : `${formaterValeur('energie_kcal', j.agregat.valeurs.energie_kcal)} kilocalories`}. Ouvrir le journal`,
        },
        el('span', { class: 'grandit' }, libelleDate(j.date)),
        pastilleEnergie(j, cibleEnergie),
        j.nbPrises > 0 && indicateurIncompletude(j.agregat.causes),
        el('span', { class: 'nombre' }, j.nbPrises === 0 ? '—' : `${formaterValeur('energie_kcal', j.agregat.valeurs.energie_kcal)} kcal`)));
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
  // Valeur tracée : écart à la cible d'énergie (borne la plus proche), ou énergie du jour sans cible.
  const valeurs = jours.map((j, i) => {
    if (j.nbPrises === 0) return null;
    return avecCible ? ecartACible(energies[i], effectives[i]) : energies[i];
  });
  const tracables = valeurs.filter((v) => v !== null);
  const max = Math.max(0, ...tracables);
  const min = Math.min(0, ...tracables);
  const etendue = max - min || 1;
  const positionZero = avecCible ? (max / etendue) * 100 : 100; // % depuis le haut

  const detail = el('p', { class: 'graphe__detail', role: 'status', 'aria-live': 'polite' });
  const boutonJournal = el('button', { class: 'bouton', type: 'button' }, 'Ouvrir le journal');
  const lignePied = el('div', { class: 'ligne ligne--espacee' }, detail, boutonJournal);
  let selection = null;

  const colonnes = jours.map((j, i) => {
    const v = valeurs[i];
    const aDesPrises = j.nbPrises > 0;
    const texteJour = !aDesPrises
      ? `${libelleDate(j.date)} : aucune prise alimentaire`
      : `${libelleDate(j.date)} : ${formaterValeur('energie_kcal', energies[i])} kcal${avecCible && effectives[i]?.calculable ? ` (${libellePosition('energie_kcal', positionner(energies[i], effectives[i]))})` : ''}`;
    const barre = el('span', { class: `graphe__barre${v !== null && v < 0 ? ' graphe__barre--negative' : ''}` });
    if (v !== null && v !== 0) {
      const hauteur = (Math.abs(v) / etendue) * 100;
      Object.assign(barre.style, v >= 0
        ? { bottom: `${100 - positionZero}%`, height: `${hauteur}%` }
        : { top: `${positionZero}%`, height: `${hauteur}%` });
    } else if (v === 0) {
      Object.assign(barre.style, { top: `calc(${positionZero}% - 1px)`, height: '2px' });
    }
    const bouton = el('button', {
      class: 'graphe__colonne', type: 'button', 'aria-label': `${texteJour}. Afficher le total`, 'aria-pressed': 'false',
      onclick: () => choisir(i),
    },
      el('span', { class: 'graphe__incompletude' }, aDesPrises && indicateurIncompletude(j.agregat.causes)),
      el('span', { class: 'graphe__zone' }, barre),
      el('span', { class: 'graphe__jour' }, JOUR_COURT.format(dateDe(j.date)).replace('.', '')),
      el('span', { class: 'graphe__date' }, String(dateDe(j.date).getDate())));
    bouton.dataset.texte = texteJour;
    return bouton;
  });

  function choisir(i) {
    selection = i;
    colonnes.forEach((c, k) => c.setAttribute('aria-pressed', String(k === i)));
    detail.textContent = colonnes[i].dataset.texte;
    boutonJournal.onclick = () => versJournal(jours[i].date);
    boutonJournal.hidden = jours[i].nbPrises === 0;
  }
  choisir(jours.length - 1);

  const grille = el('div', { class: 'graphe__grille' }, colonnes);
  grille.style.setProperty('--zero', `${positionZero}%`);

  const cibleEnergie = effectives.find((c) => c?.calculable);
  const legende = avecCible
    ? `Écart à la cible d'énergie (${libelleCibleEffective(cibleEnergie)}) : au-dessus de la ligne, apport supérieur à la cible ; au-dessous, inférieur.`
    : 'Énergie de chaque jour (kcal). Définissez une cible d\'énergie pour voir les écarts.';

  return el('section', { class: `carte pile graphe${avecCible ? ' graphe--ecarts' : ''}`, 'aria-labelledby': 'titre-graphe' },
    el('h2', { id: 'titre-graphe', class: 'texte-secondaire' }, avecCible ? 'Écart à la cible d\'énergie' : 'Énergie par jour'),
    el('p', { class: 'texte-secondaire' }, legende),
    grille,
    lignePied);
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
      ...blocsMoyenne({ jours, periode, cibles, poids, actives, versJournal, titrePeriode: 'des 7 jours' }),
    ],
  };
}
