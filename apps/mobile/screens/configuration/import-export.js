// E-06 — Import / Export de la table d'aliments (docs/03 §5.5.5 et §5.6.5, F-CFG-05, F-CAT-04, RG-REF-07, docs/04 §3.8).
// Déclenché par le bouton d'action flottant de la Configuration ; adresse #/configuration/import.
// Import : choix du fichier → prévisualisation (erreurs, doublons, non évalués) → import en une
// seule transaction → compte-rendu. Toujours dans le Mandant actif.
import { el, remplacer } from '../../dom.js';
import { bandeauErreur, chargement, notifier } from '../../ui.js';
import { naviguer } from '../../navigation.js';
import {
  listerTousAliments, listerIdsAlimentsUtilises, importerAliments,
} from '../../../../shared/services/aliment.service.js';
import {
  lireFichierAliments, planifierImport, cleNom, exporterJson, exporterCsv, nomFichierExport,
} from '../../../../shared/utils/format-aliments.js';
import { dateLocale } from '../../../../shared/utils/fenetre-temporelle.js';

const CHOIX = [
  { valeur: 'IGNORER', libelle: 'Ignorer' },
  { valeur: 'METTRE_A_JOUR', libelle: 'Mettre à jour' },
  { valeur: 'CREER', libelle: 'Créer' },
];

function telecharger(contenu, nomFichier, type) {
  const url = URL.createObjectURL(new Blob([contenu], { type }));
  const lien = el('a', { href: url, download: nomFichier });
  document.body.append(lien);
  lien.click();
  lien.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

/** Export JSON ou CSV de la table d'aliments du Mandant actif. */
export async function exporterAliments(contexte, format) {
  const aliments = await listerTousAliments(contexte.mandant.id);
  const date = dateLocale(new Date());
  if (format === 'csv') {
    telecharger(exporterCsv(aliments), nomFichierExport(contexte.mandant.code, date, 'csv'), 'text/csv;charset=utf-8');
  } else {
    telecharger(exporterJson(aliments, contexte.mandant.code), nomFichierExport(contexte.mandant.code, date, 'json'), 'application/json');
  }
  notifier(`${aliments.length} aliment(s) exporté(s).`);
}

/** Écran d'import. */
export function afficherImport(conteneur, contexte) {
  let actif = true;
  const etat = {
    lignes: null, // résultat de lireFichierAliments
    nomFichier: '',
    existants: [],
    idsUtilises: new Set(),
    choix: new Map(), // numéro de ligne → IGNORER | METTRE_A_JOUR | CREER
    enCours: false,
  };
  const zoneErreur = el('div', { 'aria-live': 'assertive' });
  const zoneApercu = el('div', { class: 'pile' });

  const entete = el('div', { class: 'pile' },
    el('div', { class: 'ligne' },
      el('button', { class: 'bouton bouton--icone', type: 'button', 'aria-label': 'Retour à la configuration', onclick: () => naviguer('configuration') }, '‹'),
      el('h2', { class: 'grandit' }, 'Importer des aliments')),
    el('p', {}, 'Import dans le mandant ', el('strong', {}, `${contexte.mandant.code} — ${contexte.mandant.libelle}`), '.'),
    el('p', { class: 'texte-secondaire' }, 'Fichier JSON ou CSV au format d\'import (par exemple produit par le Préparateur). Rien n\'est enregistré avant de toucher « Importer ».'));

  const champFichier = el('input', {
    type: 'file', accept: '.json,.csv,application/json,text/csv', class: 'saisie', 'aria-label': 'Fichier d\'aliments',
    onchange: () => lireFichier(champFichier.files?.[0]),
  });

  async function lireFichier(fichier) {
    remplacer(zoneErreur);
    remplacer(zoneApercu);
    etat.lignes = null;
    etat.choix = new Map();
    if (!fichier) return;
    remplacer(zoneApercu, chargement('Lecture du fichier…'));
    try {
      const texte = await fichier.text();
      const resultat = lireFichierAliments(texte);
      if (resultat.erreurFichier) {
        remplacer(zoneApercu);
        remplacer(zoneErreur, bandeauErreur(resultat.erreurFichier));
        return;
      }
      [etat.existants, etat.idsUtilises] = await Promise.all([
        listerTousAliments(contexte.mandant.id),
        listerIdsAlimentsUtilises(contexte.mandant.id),
      ]);
      if (!actif) return;
      etat.lignes = resultat.lignes;
      etat.nomFichier = fichier.name;
      dessinerApercu();
    } catch (erreur) {
      remplacer(zoneApercu);
      remplacer(zoneErreur, bandeauErreur(erreur.message ?? 'Le fichier n\'a pas pu être lu.', () => lireFichier(fichier)));
    }
  }

  function doublons() {
    const parCle = new Map(etat.existants.map((a) => [cleNom(a.nom), a]));
    return etat.lignes
      .filter((l) => l.erreurs.length === 0 && parCle.has(cleNom(l.aliment.nom)))
      .map((l) => ({ ligne: l, existant: parCle.get(cleNom(l.aliment.nom)) }));
  }

  function plan() {
    return planifierImport(etat.lignes, etat.existants, (l) => etat.choix.get(l.numero) ?? 'IGNORER', etat.idsUtilises);
  }

  function dessinerApercu() {
    const listeDoublons = doublons();
    const sansChoix = listeDoublons.filter((d) => !etat.choix.has(d.ligne.numero)).length;
    const { operations, compteRendu } = plan();
    const rejets = operations.filter((o) => o.type === 'REJETER');
    const nonEvalues = operations.filter((o) => (o.type === 'CREER' || o.type === 'METTRE_A_JOUR') && o.statut === 'NON_EVALUE');
    const aEcrire = compteRendu.crees + compteRendu.mis_a_jour;
    const aAvertir = operations.filter((o) => (o.type === 'CREER' || o.type === 'METTRE_A_JOUR') && o.avertissements?.length > 0);

    const blocs = [
      el('section', { class: 'carte pile' },
        el('h2', {}, etat.nomFichier),
        el('p', {}, `${etat.lignes.length} aliment(s) lu(s).`),
        el('ul', { style: 'margin: 0; padding-left: 20px' },
          el('li', {}, `${compteRendu.crees} à créer`),
          el('li', {}, `${compteRendu.mis_a_jour} à mettre à jour`),
          el('li', {}, `${compteRendu.ignores} ignoré(s)`),
          el('li', {}, `${compteRendu.rejetes} rejeté(s) pour erreur`),
          el('li', {}, `${compteRendu.non_evalues} seront « Non évalué » (valeurs manquantes)`))),
    ];

    if (listeDoublons.length > 0) {
      const appliquerATous = (valeur) => {
        listeDoublons.forEach((d) => etat.choix.set(d.ligne.numero, valeur));
        dessinerApercu();
      };
      blocs.push(el('section', { class: 'carte pile' },
        el('h2', {}, `Doublons de nom (${listeDoublons.length})`),
        el('p', { class: 'texte-secondaire' }, 'Ces aliments existent déjà dans le mandant. Choisissez quoi faire pour chacun.'),
        el('div', { class: 'ligne', style: 'flex-wrap: wrap' }, el('span', {}, 'Appliquer à tous :'),
          CHOIX.map((c) => el('button', { class: 'puce', type: 'button', onclick: () => appliquerATous(c.valeur) }, c.libelle))),
        listeDoublons.map((d) => el('div', { class: 'ligne-detail', style: 'flex-direction: column; align-items: stretch' },
          el('span', {}, el('strong', {}, d.ligne.aliment.nom), d.existant.est_archive ? ' (archivé)' : ''),
          el('div', { class: 'segmente', role: 'group', 'aria-label': `Doublon ${d.ligne.aliment.nom}` },
            CHOIX.map((c) => el('button', {
              type: 'button', 'aria-pressed': String(etat.choix.get(d.ligne.numero) === c.valeur),
              onclick: () => { etat.choix.set(d.ligne.numero, c.valeur); dessinerApercu(); },
            }, c.libelle)))))));
    }

    if (rejets.length > 0) {
      blocs.push(el('section', { class: 'carte pile' },
        el('h2', {}, `Lignes rejetées (${rejets.length})`),
        rejets.map((r) => el('div', { class: 'ligne-detail', style: 'flex-direction: column' },
          el('strong', {}, `Ligne ${r.numero} — ${r.nom || 'sans nom'}`),
          el('span', { class: 'avertissement' }, r.motifs.join(' '))))));
    }

    if (aAvertir.length > 0) { // formats XS à XL non croissants : avertissement non bloquant (RG-REF-08)
      blocs.push(el('section', { class: 'carte pile' },
        el('h2', {}, `Avertissements (${aAvertir.length})`),
        aAvertir.map((o) => el('div', { class: 'ligne-detail', style: 'flex-direction: column' },
          el('strong', {}, o.nom), el('span', { class: 'avertissement' }, o.avertissements.join(' '))))));
    }

    if (nonEvalues.length > 0) {
      blocs.push(el('details', { class: 'carte' },
        el('summary', { style: 'cursor: pointer; min-height: 44px; display: flex; align-items: center' }, `Aliments qui seront « Non évalué » (${nonEvalues.length})`),
        el('p', { class: 'texte-secondaire' }, nonEvalues.map((o) => o.nom).join(', '))));
    }

    const motif = sansChoix > 0
      ? `Choisissez quoi faire pour ${sansChoix} doublon(s).`
      : aEcrire === 0 ? 'Aucun aliment à créer ni à mettre à jour.' : null;
    const bouton = el('button', {
      class: 'bouton bouton--principal bouton--large', type: 'button',
      disabled: Boolean(motif) || etat.enCours, 'aria-busy': etat.enCours ? 'true' : false,
      onclick: () => importer(operations, compteRendu),
    }, etat.enCours ? 'Import en cours…' : `Importer ${aEcrire} aliment(s)`);
    blocs.push(motif && el('p', { class: 'texte-secondaire' }, motif), bouton);
    remplacer(zoneApercu, blocs);
  }

  async function importer(operations, compteRendu) {
    etat.enCours = true;
    remplacer(zoneErreur);
    dessinerApercu();
    try {
      await importerAliments(contexte.mandant.id, operations);
      if (!actif) return;
      remplacer(conteneur,
        entete,
        el('section', { class: 'carte pile', role: 'status' },
          el('h2', {}, 'Import terminé'),
          el('p', {}, `${compteRendu.crees} créé(s), ${compteRendu.mis_a_jour} mis à jour, ${compteRendu.ignores} ignoré(s), ${compteRendu.rejetes} rejeté(s), ${compteRendu.non_evalues} non évalué(s).`),
          el('button', { class: 'bouton bouton--principal bouton--large', type: 'button', onclick: () => naviguer('referentiel') }, 'Voir le référentiel')));
    } catch (erreur) {
      etat.enCours = false;
      remplacer(zoneErreur, bandeauErreur(erreur.message, () => importer(operations, compteRendu)));
      dessinerApercu();
    }
  }

  remplacer(conteneur, entete, zoneErreur, el('label', { class: 'champ' }, el('span', {}, 'Fichier'), champFichier), zoneApercu);
  return () => { actif = false; };
}
