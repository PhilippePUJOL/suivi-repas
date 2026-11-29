// E-06 — Types de prise alimentaire (docs/03 §5.6.1, F-CFG-01, RG-TMP-02 à 07, CA-12).
import { definirActionCentrale } from '../../navigation.js';
import { el, remplacer } from '../../dom.js';
import { ouvrirFeuille, barreActions, bandeauErreur, confirmer, notifier, chargement } from '../../ui.js';
import {
  listerTypesPriseAlimentaire, creerTypePriseAlimentaire, modifierTypePriseAlimentaire, reordonnerTypes,
  designerTypeParDefaut, archiverType, restaurerType, compterPrisesDuType, supprimerType,
} from '../../../../shared/services/configuration.service.js';
import {
  validerType, libelleFenetre, traverseMinuit, deplacer, actionsPossibles, separerTypes, heureCourte, ICONES_TYPES,
} from '../../../../shared/utils/types-prise.js';
import { barreSections, avecBouton } from './commun.js';
import { creerSelecteurIcone } from '../../selecteur-icone.js';

export function afficherTypes(conteneur, contexte) {
  const mandantId = contexte.mandant.id;
  let actif = true;
  let types = [];
  const zoneErreur = el('div', { 'aria-live': 'assertive' });
  const zoneListe = el('div', { class: 'pile' });

  const erreurAffichee = (erreur) => remplacer(zoneErreur, bandeauErreur(erreur.message, charger));

  async function charger() {
    remplacer(zoneErreur);
    try {
      const lus = await listerTypesPriseAlimentaire(mandantId);
      if (!actif) return;
      types = lus;
      dessiner();
    } catch (erreur) {
      if (actif) { remplacer(zoneListe); erreurAffichee(erreur); }
    }
  }

  // ---------------------------------------------------------------- réordonnancement
  async function enregistrerOrdre(idsOrdonnes) {
    remplacer(zoneErreur);
    try {
      await reordonnerTypes(mandantId, idsOrdonnes);
      await charger();
    } catch (erreur) {
      erreurAffichee(erreur);
      await charger();
      erreurAffichee(erreur);
    }
  }

  function deplacerType(index, vers) {
    const { actifs } = separerTypes(types);
    const ordre = deplacer(actifs, index, vers).map((t) => t.id);
    // Affichage immédiat, puis écriture atomique ; en cas d'échec la liste est rechargée.
    types = types.map((t) => (ordre.includes(t.id) ? { ...t, priorite: ordre.indexOf(t.id) + 1 } : t));
    dessiner();
    enregistrerOrdre(ordre);
  }

  // Glisser-déposer : la ligne déplacée suit le pointeur (transformation visuelle) et n'est
  // jamais déplacée dans le DOM pendant le geste, sinon le navigateur perd la capture du
  // pointeur et la fin du geste n'est plus reçue. L'ordre n'est écrit qu'au relâchement.
  function activerGlisser(liste) {
    liste.addEventListener('pointerdown', (e) => {
      const poignee = e.target.closest('.config-poignee');
      if (!poignee || e.button > 0) return;
      const ligne = poignee.closest('li');
      const lignes = [...liste.children];
      const autres = lignes.filter((li) => li !== ligne);
      const centres = autres.map((li) => { const r = li.getBoundingClientRect(); return r.top + r.height / 2; });
      const depart = lignes.map((li) => li.dataset.id);
      const y0 = e.clientY;
      let cible = autres.length === lignes.length ? 0 : lignes.indexOf(ligne); // index d'insertion parmi `autres`
      e.preventDefault();
      try { poignee.setPointerCapture(e.pointerId); } catch { /* le suivi par transformation fonctionne sans capture */ }
      ligne.classList.add('config-ligne--glissee');

      const marquer = () => {
        autres.forEach((li) => li.classList.remove('config-ligne--avant', 'config-ligne--apres'));
        if (cible < autres.length) autres[cible].classList.add('config-ligne--avant');
        else if (autres.length > 0) autres[autres.length - 1].classList.add('config-ligne--apres');
      };
      const deplacerVers = (ev) => {
        if (ev.pointerId !== e.pointerId) return;
        ligne.style.transform = `translateY(${ev.clientY - y0}px)`;
        cible = centres.filter((c) => c < ev.clientY).length;
        marquer();
      };
      const terminer = (ev) => {
        if (ev.pointerId !== e.pointerId) return;
        poignee.removeEventListener('pointermove', deplacerVers);
        poignee.removeEventListener('pointerup', terminer);
        poignee.removeEventListener('pointercancel', terminer);
        ligne.style.transform = '';
        ligne.classList.remove('config-ligne--glissee');
        autres.forEach((li) => li.classList.remove('config-ligne--avant', 'config-ligne--apres'));
        if (ev.type === 'pointercancel') return;
        const ids = autres.map((li) => li.dataset.id);
        ids.splice(cible, 0, ligne.dataset.id);
        if (ids.join() !== depart.join()) {
          types = types.map((t) => (ids.includes(t.id) ? { ...t, priorite: ids.indexOf(t.id) + 1 } : t));
          dessiner();
          enregistrerOrdre(ids);
        }
      };
      poignee.addEventListener('pointermove', deplacerVers);
      poignee.addEventListener('pointerup', terminer);
      poignee.addEventListener('pointercancel', terminer);
      marquer();
    });
  }

  // ---------------------------------------------------------------- affichage
  function ligneType(t, index, total) {
    return el('li', { class: 'config-ligne carte', 'data-id': t.id },
      el('span', { class: 'config-poignee', role: 'img', 'aria-label': `Glisser pour réordonner ${t.libelle}`, title: 'Glisser pour réordonner' }, '⠿'),
      el('button', {
        class: 'config-ligne__corps grandit', type: 'button', 'aria-label': `Modifier ${t.libelle}`,
        onclick: () => ouvrirFiche(t),
      },
      el('span', { class: 'config-ligne__titre' }, el('span', { 'aria-hidden': 'true' }, `${t.icone} `), t.libelle,
        ' ', t.est_type_par_defaut && el('span', { class: 'badge' }, 'Par défaut')),
      el('span', { class: 'texte-secondaire' }, `Priorité ${t.priorite} · ${libelleFenetre(t.fenetre_debut, t.fenetre_fin)}`)),
      el('button', {
        class: 'bouton bouton--icone bouton--discret', type: 'button', 'aria-label': `Monter ${t.libelle}`,
        disabled: index === 0, onclick: () => deplacerType(index, index - 1),
      }, '▲'),
      el('button', {
        class: 'bouton bouton--icone bouton--discret', type: 'button', 'aria-label': `Descendre ${t.libelle}`,
        disabled: index === total - 1, onclick: () => deplacerType(index, index + 1),
      }, '▼'));
  }

  function dessiner() {
    const { actifs, archives } = separerTypes(types);
    const liste = el('ol', { class: 'config-liste' }, actifs.map((t, i) => ligneType(t, i, actifs.length)));
    activerGlisser(liste);
    remplacer(zoneListe,
      el('p', { class: 'texte-secondaire' }, '1 = priorité la plus élevée : à l\'heure d\'une prise, c\'est le type de priorité la plus élevée dont la fenêtre couvre l\'heure qui est proposé.'),
      liste,
      el('button', { class: 'bouton bouton--principal bouton--large', type: 'button', onclick: () => ouvrirFiche(null) }, 'Ajouter un type'),
      archives.length > 0 && el('details', { class: 'carte pile' },
        el('summary', {}, `Types archivés (${archives.length})`),
        el('ul', { class: 'config-liste' }, archives.map((t) => el('li', { class: 'config-ligne' },
          el('span', { class: 'grandit' },
            el('span', { 'aria-hidden': 'true' }, `${t.icone} `), t.libelle, ' ', el('span', { class: 'badge' }, 'Archivé'),
            el('br'), el('span', { class: 'texte-secondaire' }, libelleFenetre(t.fenetre_debut, t.fenetre_fin))),
          el('button', {
            class: 'bouton', type: 'button', 'aria-label': `Restaurer ${t.libelle}`,
            onclick: (e) => restaurer(t, e.currentTarget),
          }, 'Restaurer'),
          el('button', {
            class: 'bouton bouton--danger', type: 'button', 'aria-label': `Supprimer ${t.libelle}`,
            onclick: (e) => retirer(t, e.currentTarget),
          }, 'Supprimer'))))));
  }

  async function restaurer(t, bouton) {
    remplacer(zoneErreur);
    try {
      await avecBouton(bouton, () => restaurerType(mandantId, t.id));
      notifier(`« ${t.libelle} » est restauré, en dernière priorité.`);
      await charger();
    } catch (erreur) { erreurAffichee(erreur); }
  }

  /** Suppression d'un type non référencé (après confirmation) ; sinon explication (RG-TMP-07). */
  async function retirer(t, bouton) {
    remplacer(zoneErreur);
    try {
      const nb = await avecBouton(bouton, () => compterPrisesDuType(mandantId, t.id));
      const possible = actionsPossibles(t, nb);
      if (!possible.supprimer) { notifier(possible.raison); return false; }
      if (!(await confirmer({ message: `Supprimer définitivement « ${t.libelle} » ? Aucune prise ne l'utilise.`, libelleOui: 'Supprimer', danger: true }))) return false;
      await supprimerType(mandantId, t.id);
      notifier(`« ${t.libelle} » est supprimé.`);
      await charger();
      return true;
    } catch (erreur) { erreurAffichee(erreur); return false; }
  }

  // ---------------------------------------------------------------- fiche d'un type
  function ouvrirFiche(type) {
    const creation = !type;
    const { feuille, fermer, annuler } = ouvrirFeuille({ titre: creation ? 'Ajouter un type' : `Modifier ${type.libelle}`, pleine: true });
    const erreurFiche = el('div', { 'aria-live': 'assertive' });
    const libelle = el('input', { class: 'saisie', type: 'text', value: type?.libelle ?? '', autocomplete: 'off', maxlength: '60', required: true });
    const icone = creerSelecteurIcone({ valeur: type?.icone ?? ICONES_TYPES[0], obligatoire: true, libelle: 'Icône du type' });
    const debut = el('input', { class: 'saisie', type: 'time', value: heureCourte(type?.fenetre_debut ?? '12:00'), required: true });
    const fin = el('input', { class: 'saisie', type: 'time', value: heureCourte(type?.fenetre_fin ?? '14:00'), required: true });
    const defaut = el('input', { type: 'checkbox', checked: Boolean(type?.est_type_par_defaut), disabled: Boolean(type?.est_type_par_defaut), id: 'type-defaut' });
    const mentionMinuit = el('p', { class: 'texte-secondaire', 'aria-live': 'polite' });
    const zoneRetrait = el('div', { class: 'pile' });

    const majMinuit = () => {
      mentionMinuit.textContent = debut.value && fin.value && debut.value !== fin.value && traverseMinuit(debut.value, fin.value)
        ? 'Cette fenêtre traverse minuit.' : '';
    };
    debut.addEventListener('input', majMinuit);
    fin.addEventListener('input', majMinuit);
    majMinuit();

    const choixIcones = el('div', { class: 'puces', role: 'group', 'aria-label': 'Choisir une icône' },
      ICONES_TYPES.map((i) => el('button', {
        class: 'puce', type: 'button', 'aria-label': `Icône ${i}`, onclick: () => { icone.value = i; },
      }, i)));

    const enregistrer = el('button', { class: 'bouton bouton--principal bouton--large', type: 'button' }, 'Enregistrer');
    enregistrer.addEventListener('click', async () => {
      remplacer(erreurFiche);
      const v = validerType({ libelle: libelle.value, icone: icone.value, debut: debut.value, fin: fin.value });
      if (v.erreur) { remplacer(erreurFiche, bandeauErreur(v.erreur)); return; }
      try {
        await avecBouton(enregistrer, async () => {
          let id = type?.id;
          if (creation) id = await creerTypePriseAlimentaire(mandantId, v.valeurs);
          else await modifierTypePriseAlimentaire(mandantId, id, v.valeurs);
          if (defaut.checked && !type?.est_type_par_defaut) await designerTypeParDefaut(mandantId, id);
        });
        fermer();
        notifier(creation ? `« ${v.valeurs.libelle} » est ajouté, en dernière priorité.` : 'Type enregistré.');
        await charger();
      } catch (erreur) {
        remplacer(erreurFiche, bandeauErreur(erreur.message));
        if (creation) charger(); // le type a pu être créé avant l'échec de la désignation
      }
    });

    if (!creation) {
      remplacer(zoneRetrait, chargement('Vérification de l\'usage du type…'));
      compterPrisesDuType(mandantId, type.id).then((nb) => {
        if (!actif) return;
        const possible = actionsPossibles(type, nb);
        remplacer(zoneRetrait,
          possible.raison && el('p', { class: 'texte-secondaire', role: 'note' }, possible.raison),
          el('button', {
            class: 'bouton bouton--large', type: 'button', disabled: !possible.archiver,
            onclick: async () => {
              if (!(await confirmer({ message: `Archiver « ${type.libelle} » ? Il ne sera plus proposé pour les nouvelles prises ; l'historique reste intact.`, libelleOui: 'Archiver' }))) return;
              try {
                await archiverType(mandantId, type.id);
                fermer();
                notifier(`« ${type.libelle} » est archivé.`);
                await charger();
              } catch (erreur) { remplacer(erreurFiche, bandeauErreur(erreur.message)); }
            },
          }, 'Archiver'),
          el('button', {
            class: 'bouton bouton--large bouton--danger', type: 'button', disabled: !possible.supprimer,
            onclick: async (e) => { if (await retirer(type, e.currentTarget)) fermer(); },
          }, 'Supprimer'));
      }).catch((erreur) => remplacer(zoneRetrait, bandeauErreur(erreur.message)));
    }

    remplacer(feuille,
      el('h2', {}, creation ? 'Ajouter un type' : 'Modifier le type'),
      erreurFiche,
      el('label', { class: 'champ' }, el('span', {}, 'Libellé'), libelle),
      el('div', { class: 'champ' }, el('span', {}, 'Icône'), icone.noeud, choixIcones),
      el('div', { class: 'ligne' },
        el('label', { class: 'champ grandit' }, el('span', {}, 'Heure de début'), debut),
        el('label', { class: 'champ grandit' }, el('span', {}, 'Heure de fin'), fin)),
      mentionMinuit,
      el('label', { class: 'ligne', for: 'type-defaut' }, defaut, el('span', {}, 'Type par défaut'),
        type?.est_type_par_defaut && el('span', { class: 'texte-secondaire' }, '— pour en changer, désignez un autre type par défaut')),
      !creation && el('h3', {}, 'Retirer ce type'),
      zoneRetrait,
      barreActions(el('button', { class: 'bouton bouton--large', type: 'button', onclick: annuler }, 'Annuler'), enregistrer));
    libelle.focus();
  }

  remplacer(conteneur, barreSections('types'), el('h2', {}, 'Types de prise alimentaire'), zoneErreur, zoneListe);
  remplacer(zoneListe, chargement());
  charger();
  const retirerAction = definirActionCentrale(() => ouvrirFiche(null));
  return () => { actif = false; retirerAction(); };
}
