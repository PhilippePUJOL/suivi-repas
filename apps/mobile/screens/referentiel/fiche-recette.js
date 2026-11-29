// E-05 — Fiche recette (docs/03 §5.5.3, F-CAT-02, RG-REC-01, RG-ETAT-02, RG-CAL-05, RG-SUP-*) :
// composition d'aliments avec poids et état à la pesée, poids total net facultatif, valeurs
// calculées, en feuille plein écran.
import { el, remplacer, normaliserTexte } from '../../dom.js';
import { ouvrirFeuille, barreActions, bandeauErreur, notifier, blocValeurs } from '../../ui.js';
import { listerAlimentsActifs } from '../../../../shared/services/aliment.service.js';
import {
  enregistrerRecette, archiverRecette, supprimerRecette, compterUtilisationsRecette,
} from '../../../../shared/services/recette.service.js';
import { statutAliment } from '../../../../shared/utils/statut-aliment.js';
import { lireNombre, formaterNombre } from '../../../../shared/utils/calcul-nutritionnel.js';
import { erreurRecette, resumeRecette, etatRequis, LIBELLE_ELEMENT_SUPPRIME } from '../../../../shared/utils/recette-referentiel.js';
import { ouvrirFicheAliment } from './fiche-aliment.js';
import { decisionSuppression } from './dialogues-referentiel.js';

/**
 * Ouvre la fiche d'une recette : { mandantId, recette (absente = création), surChange }.
 * `recette` est une ligne de listerRecettes (avec compositions). surChange() est appelé après
 * toute modification (enregistrement, archivage, restauration, suppression).
 */
export function ouvrirFicheRecette({ mandantId, recette = null, surChange }) {
  const creation = !recette;
  const { feuille, fermer, annuler } = ouvrirFeuille({ titre: creation ? 'Créer une recette' : recette.nom, pleine: true });
  const etat = { est_archive: Boolean(recette?.est_archive), aliments: null };
  let compteur = 0;
  // Une ligne : { cle, aliment, est_element_supprime, etat_aliment, poidsTexte }
  const lignes = (recette?.compositions ?? []).map((c) => ({
    cle: ++compteur,
    aliment: c.est_element_supprime ? null : c.aliment,
    est_element_supprime: Boolean(c.est_element_supprime),
    etat_aliment: c.etat_aliment ?? null,
    poidsTexte: formaterNombre(c.poids_g),
  }));

  const zoneErreur = el('div', { 'aria-live': 'assertive' });
  const nom = el('input', { class: 'saisie', type: 'text', value: recette?.nom ?? '', autocomplete: 'off', required: true });
  const poidsTotal = el('input', { class: 'saisie', type: 'text', inputmode: 'decimal', autocomplete: 'off', 'aria-label': 'Poids total net de la recette en grammes', value: formaterNombre(recette?.poids_total_net_g) });
  const zoneLignes = el('div', { class: 'pile' });
  const zoneResume = el('div', { class: 'pile', 'aria-live': 'polite' });

  // ---------------------------------------------------------------- lecture
  function lignesLues() {
    return lignes.map((l) => ({ ...l, poids_g: lireNombre(l.poidsTexte) }));
  }

  function lireFormulaire() {
    const p = lireNombre(poidsTotal.value);
    return { nom: nom.value, poidsTotalNet: p, lignes: lignesLues() };
  }

  // ---------------------------------------------------------------- valeurs calculées
  function dessinerResume() {
    const lu = lireFormulaire();
    const calcul = lu.lignes.map((l) => ({ ...l, poids_g: l.poids_g > 0 ? l.poids_g : 0 }));
    const poidsNet = lu.poidsTotalNet > 0 ? lu.poidsTotalNet : null;
    const r = resumeRecette({ poidsTotalNet: poidsNet, lignes: calcul });
    remplacer(zoneResume,
      el('h2', {}, 'Valeurs calculées'),
      r.partiellementEvalue && el('div', { class: 'pile' },
        el('div', { class: 'ligne', style: 'flex-wrap: wrap' }, el('span', { class: 'badge badge--ambre' }, 'Partiellement évaluée')),
        el('ul', { class: 'texte-secondaire' }, r.enCause.map((c) => el('li', {}, c.motif ? `${c.nom} : ${c.motif}` : c.nom)))),
      lignes.length === 0
        ? el('p', { class: 'texte-secondaire' }, 'Ajoutez des aliments pour voir les valeurs de la recette.')
        : [el('h3', {}, 'Recette entière'), blocValeurs(r.valeurs),
          r.valeursPour100g
            ? [el('h3', {}, 'Aux 100 g'), blocValeurs(r.valeursPour100g)]
            : el('p', { class: 'texte-secondaire' }, 'Les valeurs aux 100 g apparaissent lorsque le poids total net est renseigné.')]);
  }
  poidsTotal.addEventListener('input', dessinerResume);

  // ---------------------------------------------------------------- lignes
  function dessinerLignes() {
    remplacer(zoneLignes,
      lignes.length === 0 && el('p', { class: 'texte-secondaire' }, 'Aucun aliment pour l\'instant.'),
      lignes.map(ligneDOM));
  }

  function retirer(ligne) {
    lignes.splice(lignes.indexOf(ligne), 1);
    dessinerLignes();
    dessinerResume();
  }

  function ligneDOM(l) {
    const poids = el('input', {
      class: 'saisie', type: 'text', inputmode: 'decimal', autocomplete: 'off', value: l.poidsTexte,
      'aria-label': `Poids en grammes de ${l.est_element_supprime ? LIBELLE_ELEMENT_SUPPRIME : l.aliment.nom}`,
      oninput: () => { l.poidsTexte = poids.value; dessinerResume(); },
    });
    const titre = l.est_element_supprime
      ? el('em', { class: 'grandit' }, LIBELLE_ELEMENT_SUPPRIME)
      : el('span', { class: 'grandit' }, l.aliment.icone ? `${l.aliment.icone} ` : '', l.aliment.nom);
    const nonEvalue = !l.est_element_supprime && statutAliment(l.aliment) === 'NON_EVALUE';
    const choixEtat = !l.est_element_supprime && etatRequis(l.aliment)
      ? el('div', { class: 'segmente', role: 'group', 'aria-label': `État à la pesée de ${l.aliment.nom}` },
        ['CRU', 'CUIT'].map((valeur) => el('button', {
          type: 'button', 'aria-pressed': String(l.etat_aliment === valeur),
          onclick: () => { l.etat_aliment = valeur; dessinerLignes(); dessinerResume(); },
        }, valeur === 'CRU' ? 'Cru' : 'Cuit')))
      : null;
    return el('div', { class: 'carte pile ligne-recette' },
      el('div', { class: 'ligne' },
        titre,
        nonEvalue && el('span', { class: 'badge badge--ambre' }, 'Non évalué'),
        el('button', {
          class: 'bouton bouton--icone bouton--discret', type: 'button',
          'aria-label': `Retirer ${l.est_element_supprime ? LIBELLE_ELEMENT_SUPPRIME : l.aliment.nom} de la recette`,
          onclick: () => retirer(l),
        }, '✕')),
      el('div', { class: 'ligne', style: 'flex-wrap: wrap' },
        el('label', { class: 'champ grandit' }, el('span', {}, 'Poids (g)'), poids),
        choixEtat));
  }

  // ---------------------------------------------------------------- ajout d'un aliment (recherche restreinte aux aliments)
  async function ouvrirRecherche() {
    remplacer(zoneErreur);
    if (!etat.aliments) {
      try {
        etat.aliments = await listerAlimentsActifs(mandantId);
      } catch (erreur) {
        remplacer(zoneErreur, bandeauErreur(erreur.message, ouvrirRecherche));
        return;
      }
    }
    const { feuille: recherche, fermer: fermerRecherche, annuler: annulerRecherche } = ouvrirFeuille({ titre: 'Ajouter un aliment', pleine: true, confirmerAbandon: false });
    const champ = el('input', { class: 'saisie', type: 'search', placeholder: 'Rechercher un aliment', autocomplete: 'off', 'aria-label': 'Rechercher un aliment' });
    const resultats = el('div', { class: 'carte', style: 'padding: 0; overflow: hidden', role: 'listbox', 'aria-label': 'Aliments' });

    const ajouter = (aliment) => {
      etat.aliments = [...etat.aliments.filter((a) => a.id !== aliment.id), aliment].sort((a, b) => a.nom.localeCompare(b.nom, 'fr'));
      lignes.push({ cle: ++compteur, aliment, est_element_supprime: false, etat_aliment: null, poidsTexte: '' });
      dessinerLignes();
      dessinerResume();
      fermerRecherche();
      zoneLignes.querySelector('.ligne-recette:last-child input')?.focus();
    };
    const creerALaVolee = () => {
      const texte = champ.value.trim();
      fermerRecherche();
      ouvrirFicheAliment({ mandantId, aliment: null, nomInitial: texte, surChange: (a) => { if (a) ajouter(a); } });
    };

    function dessiner() {
      const cle = normaliserTexte(champ.value);
      const visibles = etat.aliments.filter((a) => !cle || normaliserTexte(a.nom).includes(cle)).slice(0, 50);
      remplacer(resultats,
        visibles.map((a) => el('button', {
          class: 'resultat-recherche', type: 'button', role: 'option', 'aria-label': `Ajouter ${a.nom}`, onclick: () => ajouter(a),
        },
        el('span', { class: 'grandit' }, a.icone ? `${a.icone} ` : '', a.nom),
        statutAliment(a) === 'NON_EVALUE' && el('span', { class: 'badge badge--ambre' }, 'Non évalué'),
        a.est_cuisinable && el('span', { class: 'badge' }, 'Se cuisine'))),
        champ.value.trim() && el('button', { class: 'resultat-recherche resultat-recherche--creer', type: 'button', onclick: creerALaVolee },
          `+ Créer l'aliment « ${champ.value.trim()} »`),
        visibles.length === 0 && !champ.value.trim() && el('p', { class: 'texte-secondaire', style: 'padding: var(--espace-3)' }, 'Aucun aliment actif. Saisissez un nom pour en créer un.'));
    }
    champ.addEventListener('input', dessiner);
    remplacer(recherche,
      el('div', { class: 'ligne ligne--espacee' },
        el('h2', {}, 'Ajouter un aliment'),
        el('button', { class: 'bouton bouton--icone', type: 'button', 'aria-label': 'Fermer', onclick: annulerRecherche }, '✕')),
      champ, resultats);
    dessiner();
    champ.focus();
  }

  // ---------------------------------------------------------------- enregistrement
  const boutonEnregistrer = el('button', { class: 'bouton bouton--principal bouton--large', type: 'button' }, creation ? 'Créer la recette' : 'Enregistrer');
  boutonEnregistrer.addEventListener('click', async () => {
    remplacer(zoneErreur);
    const lu = lireFormulaire();
    const message = erreurRecette(lu);
    if (message) return remplacer(zoneErreur, bandeauErreur(message));
    boutonEnregistrer.disabled = true;
    boutonEnregistrer.setAttribute('aria-busy', 'true');
    try {
      await enregistrerRecette(mandantId, { id: recette?.id ?? null, nom: lu.nom, poidsTotalNet: lu.poidsTotalNet, lignes: lu.lignes });
      fermer();
      notifier(creation ? `« ${lu.nom.trim()} » créée.` : `« ${lu.nom.trim()} » enregistrée.`);
      surChange?.();
    } catch (erreur) {
      remplacer(zoneErreur, bandeauErreur(erreur.message));
      boutonEnregistrer.disabled = false;
      boutonEnregistrer.removeAttribute('aria-busy');
    }
  });

  // ---------------------------------------------------------------- archivage / suppression (docs/03 §4.6)
  async function archiverOuRestaurer(archive) {
    try {
      await archiverRecette(mandantId, recette.id, archive);
      fermer();
      notifier(archive ? `« ${recette.nom} » est archivée : elle ne sera plus proposée.` : `« ${recette.nom} » est de nouveau disponible.`);
      surChange?.();
    } catch (erreur) {
      remplacer(zoneErreur, bandeauErreur(erreur.message));
    }
  }

  async function supprimer() {
    remplacer(zoneErreur);
    let decision;
    try {
      decision = await decisionSuppression('recette', recette.nom, await compterUtilisationsRecette(mandantId, recette.id));
    } catch (erreur) {
      return remplacer(zoneErreur, bandeauErreur(erreur.message));
    }
    if (decision === 'ARCHIVER') return archiverOuRestaurer(true);
    if (decision !== 'SUPPRIMER') return;
    try {
      await supprimerRecette(mandantId, recette.id);
      fermer();
      notifier(`« ${recette.nom} » est supprimée.`);
      surChange?.();
    } catch (erreur) {
      remplacer(zoneErreur, bandeauErreur(erreur.message));
    }
  }

  const actions = creation ? null : el('div', { class: 'pile' },
    etat.est_archive
      ? el('button', { class: 'bouton bouton--large', type: 'button', onclick: () => archiverOuRestaurer(false) }, 'Restaurer')
      : el('button', { class: 'bouton bouton--large', type: 'button', onclick: () => archiverOuRestaurer(true) }, 'Archiver'),
    el('button', { class: 'bouton bouton--danger bouton--large', type: 'button', onclick: supprimer }, 'Supprimer'));

  // ---------------------------------------------------------------- assemblage
  remplacer(feuille,
    el('div', { class: 'ligne ligne--espacee' },
      el('h2', {}, creation ? 'Créer une recette' : 'Fiche recette'),
      el('button', { class: 'bouton bouton--icone', type: 'button', 'aria-label': 'Fermer', onclick: annuler }, '✕')),
    zoneErreur,
    etat.est_archive && el('div', { class: 'ligne' }, el('span', { class: 'badge' }, 'Archivée')),
    el('label', { class: 'champ' }, el('span', {}, 'Nom'), nom),
    el('h2', {}, 'Aliments'),
    zoneLignes,
    el('button', { class: 'bouton bouton--large', type: 'button', onclick: ouvrirRecherche }, '+ Ajouter un aliment'),
    el('label', { class: 'champ' },
      el('span', {}, 'Poids total net (g, facultatif)'), poidsTotal,
      el('small', { class: 'texte-secondaire' }, 'Renseignez-le pour pouvoir saisir une portion en grammes.')),
    zoneResume,
    actions,
    barreActions(el('button', { class: 'bouton bouton--large', type: 'button', onclick: annuler }, 'Annuler'), boutonEnregistrer));

  dessinerLignes();
  dessinerResume();
  if (creation) nom.focus();
}
