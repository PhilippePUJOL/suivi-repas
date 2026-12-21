// E-06 — Types de prise alimentaire (docs/03 §5.6.1, F-CFG-01, RG-TMP-02 à 07, CA-12).
import { definirActionCentrale } from '../../navigation.js';
import { el, remplacer } from '../../dom.js';
import { ouvrirFeuille, barreActions, bandeauErreur, confirmer, notifier, notifierAvecAction, supprimerAnnulable, chargement } from '../../ui.js';
import {
  listerTypesPriseAlimentaire, creerTypePriseAlimentaire, modifierTypePriseAlimentaire, reordonnerTypes,
  designerTypeParDefaut, archiverType, restaurerType, compterPrisesDuType, supprimerType,
} from '../../../../shared/services/configuration.service.js';
import {
  validerType, libelleFenetre, libelleJours, normaliserJours, JOURS_SEMAINE, traverseMinuit, deplacer, actionsPossibles, separerTypes, heureCourte, ICONES_TYPES,
} from '../../../../shared/utils/types-prise.js';
import { enteteSection, avecBouton } from './commun.js';
import { creerSelecteurIcone } from '../../selecteur-icone.js';
import { creerOnglets } from '../../onglets-feuille.js';
import { TOUS_LES_JOURS } from '../../../../shared/utils/fenetre-temporelle.js';
import { ligneGlissante } from '../../glisser.js';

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
    const contenu = el('div', { class: 'config-ligne' },
      el('span', { class: 'config-poignee', role: 'img', 'aria-label': `Glisser pour réordonner ${t.libelle}`, title: 'Glisser pour réordonner' }, '⠿'),
      el('button', {
        class: 'config-ligne__corps grandit', type: 'button', 'aria-label': `Modifier ${t.libelle}`,
        onclick: () => ouvrirFiche(t),
      },
      el('span', { class: 'config-ligne__titre' }, el('span', { 'aria-hidden': 'true' }, `${t.icone} `), t.libelle,
        ' ', t.est_type_par_defaut && el('span', { class: 'badge' }, 'Par défaut')),
      el('span', { class: 'texte-secondaire' }, `Priorité ${t.priorite} · ${libelleFenetre(t.fenetre_debut, t.fenetre_fin)} · ${libelleJours(t.jours_semaine)}`)),
      el('button', {
        class: 'bouton bouton--icone bouton--discret', type: 'button', 'aria-label': `Monter ${t.libelle}`,
        disabled: index === 0, onclick: () => deplacerType(index, index - 1),
      }, '▲'),
      el('button', {
        class: 'bouton bouton--icone bouton--discret', type: 'button', 'aria-label': `Descendre ${t.libelle}`,
        disabled: index === total - 1, onclick: () => deplacerType(index, index + 1),
      }, '▼'));
    // Même geste que le journal (RG-LST-03) : gauche court = Modifier, gauche long = Supprimer, droite = Archiver.
    return el('li', { class: 'config-item carte', 'data-id': t.id }, ligneGlissante({
      contenu, declencher: true,
      actions: [
        { libelle: 'Modifier', ariaLabel: `Modifier ${t.libelle}`, onclick: () => ouvrirFiche(t) },
        { libelle: 'Supprimer', ariaLabel: `Supprimer ${t.libelle}`, danger: true, onclick: () => retirer(t) },
      ],
      gauche: [{ libelle: 'Archiver', archiver: true, ariaLabel: `Archiver ${t.libelle}`, onclick: () => archiver(t) }],
    }));
  }

  function dessiner() {
    const { actifs, archives } = separerTypes(types);
    const liste = el('ol', { class: 'config-liste' }, actifs.map((t, i) => ligneType(t, i, actifs.length)));
    activerGlisser(liste);
    remplacer(zoneListe,
      el('p', { class: 'texte-secondaire' }, '1 = priorité la plus élevée : à l\'heure et le jour d\'une prise, c\'est le type de priorité la plus élevée dont la fenêtre et les jours correspondent qui est proposé.'),
      liste,
      archives.length > 0 && el('details', { class: 'carte pile' },
        el('summary', {}, `Types archivés (${archives.length})`),
        el('ul', { class: 'config-liste' }, archives.map((t) => el('li', { class: 'config-item carte' }, ligneGlissante({
          declencher: true,
          contenu: el('div', { class: 'config-ligne' }, el('span', { class: 'grandit' },
            el('span', { 'aria-hidden': 'true' }, `${t.icone} `), t.libelle, ' ', el('span', { class: 'badge' }, 'Archivé'),
            el('br'), el('span', { class: 'texte-secondaire' }, `${libelleFenetre(t.fenetre_debut, t.fenetre_fin)} · ${libelleJours(t.jours_semaine)}`))),
          actions: [
            { libelle: 'Modifier', ariaLabel: `Modifier ${t.libelle}`, onclick: () => ouvrirFiche(t) },
            { libelle: 'Supprimer', ariaLabel: `Supprimer ${t.libelle}`, danger: true, onclick: () => retirer(t) },
          ],
          gauche: [{ libelle: 'Restaurer', ariaLabel: `Restaurer ${t.libelle}`, onclick: () => restaurer(t) }],
        }))))));
  }

  async function restaurer(t) {
    remplacer(zoneErreur);
    try {
      await restaurerType(mandantId, t.id);
      notifier(`« ${t.libelle} » est restauré, en dernière priorité.`);
      await charger();
    } catch (erreur) { erreurAffichee(erreur); }
  }

  /** Suppression d'un type non référencé (après confirmation) ; sinon explication (RG-TMP-07). */
  /** Archivage d'un type (après confirmation) ; sinon explication (RG-TMP-07). */
  async function archiver(t) {
    remplacer(zoneErreur);
    try {
      const possible = actionsPossibles(t, await compterPrisesDuType(mandantId, t.id));
      if (!possible.archiver) { notifier(possible.raison); return; }
      // Geste déclenché en fin de glissement : pas de dialogue, annulation possible pendant 4 s (RG-LST-06).
      await archiverType(mandantId, t.id);
      notifierAvecAction(`« ${t.libelle} » est archivé.`, 'Annuler', async () => {
        try { await restaurerType(mandantId, t.id); await charger(); } catch (erreur) { erreurAffichee(erreur); }
      });
      await charger();
    } catch (erreur) { erreurAffichee(erreur); }
  }

  async function retirer(t) {
    remplacer(zoneErreur);
    try {
      const nb = await compterPrisesDuType(mandantId, t.id);
      const possible = actionsPossibles(t, nb);
      if (!possible.supprimer) { notifier(possible.raison); return false; }
      if (!(await confirmer({ message: `Supprimer définitivement « ${t.libelle} » ? Aucune prise ne l'utilise.`, libelleOui: 'Supprimer', danger: true }))) return false;
      // Suppression différée de 4 s, annulable (RG-LST-03) : le type reste en base jusqu'à la fin du délai.
      supprimerAnnulable({
        message: `« ${t.libelle} » est supprimé.`,
        masquer: () => { types = types.filter((x) => x.id !== t.id); dessiner(); },
        restituer: () => charger(),
        executer: async () => { try { await supprimerType(mandantId, t.id); } catch (erreur) { erreurAffichee(erreur); } await charger(); },
      });
      return true;
    } catch (erreur) { erreurAffichee(erreur); return false; }
  }

  // ---------------------------------------------------------------- fiche d'un type
  // Disposition compacte (NFR-SUP-UI-04) : deux panneaux (Type, Horaires), un seul visible à la fois ; avec le clavier
  // ouvert, le libellé reste visible avec l'en-tête, les onglets et le pied. Les heures s'éditent au sélecteur d'heure
  // du téléphone (pas de clavier).
  function ouvrirFiche(type) {
    const creation = !type;
    const titre = creation ? 'Ajouter un type' : `Modifier ${type.libelle}`;
    const { feuille, fermer, annuler } = ouvrirFeuille({ titre, pleine: true });
    const erreurFiche = el('div', { 'aria-live': 'assertive' });
    const libelle = el('input', { class: 'saisie', type: 'text', value: type?.libelle ?? '', autocomplete: 'off', maxlength: '60', required: true, enterkeyhint: 'done' });
    const icone = creerSelecteurIcone({ valeur: type?.icone ?? ICONES_TYPES[0], obligatoire: true, libelle: 'Icône du type' });
    const debut = el('input', { class: 'saisie', type: 'time', value: heureCourte(type?.fenetre_debut ?? '12:00'), required: true });
    const fin = el('input', { class: 'saisie', type: 'time', value: heureCourte(type?.fenetre_fin ?? '14:00'), required: true });
    const defaut = el('input', { type: 'checkbox', checked: Boolean(type?.est_type_par_defaut), disabled: Boolean(type?.est_type_par_defaut), id: 'type-defaut' });
    const mentionMinuit = el('p', { class: 'texte-secondaire', 'aria-live': 'polite' });
    let jours = new Set(normaliserJours(type?.jours_semaine ?? TOUS_LES_JOURS));
    const resumeJours = el('span', { class: 'texte-secondaire', 'aria-live': 'polite' });
    const boutonsJours = JOURS_SEMAINE.map((j) => el('button', {
      class: 'puce', type: 'button', 'aria-label': j.complet, onclick: () => { basculerJour(j.numero); },
    }, j.court));

    const majJours = () => {
      boutonsJours.forEach((b, i) => b.setAttribute('aria-pressed', String(jours.has(i + 1))));
      resumeJours.textContent = jours.size === 0 ? 'Aucun jour choisi' : libelleJours([...jours]);
    };
    const basculerJour = (n) => {
      if (jours.has(n)) jours.delete(n); else jours.add(n);
      majJours();
      feuille.dispatchEvent(new Event('input', { bubbles: true })); // marque la feuille comme modifiée (confirmation d'abandon)
    };
    const fixerJours = (liste) => { jours = new Set(liste); majJours(); feuille.dispatchEvent(new Event('input', { bubbles: true })); };
    majJours();

    const majMinuit = () => {
      mentionMinuit.textContent = debut.value && fin.value && debut.value !== fin.value && traverseMinuit(debut.value, fin.value)
        ? 'Cette fenêtre traverse minuit.' : '';
    };
    debut.addEventListener('input', majMinuit);
    fin.addEventListener('input', majMinuit);
    majMinuit();

    const choixIcones = el('div', { class: 'config-type__puces', role: 'group', 'aria-label': 'Choisir une icône' },
      ICONES_TYPES.map((i) => el('button', {
        class: 'puce', type: 'button', 'aria-label': `Icône ${i}`, onclick: () => { icone.value = i; },
      }, i)));

    const enregistrer = el('button', { class: 'bouton bouton--principal bouton--large', type: 'button' }, 'Enregistrer');
    enregistrer.addEventListener('click', async () => {
      remplacer(erreurFiche);
      const v = validerType({ libelle: libelle.value, icone: icone.value, debut: debut.value, fin: fin.value, jours: [...jours] });
      if (v.erreur) {
        remplacer(erreurFiche, bandeauErreur(v.erreur));
        onglets.panneaux[/libellé/.test(v.erreur) ? 0 : 1].ouvrir();
        return;
      }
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

    const onglets = creerOnglets([
      {
        titre: 'Type',
        contenu: [
          el('div', { class: 'config-type__identite' },
            el('label', { class: 'champ grandit' }, el('span', {}, 'Libellé'), libelle),
            el('div', { class: 'champ' }, el('span', {}, 'Icône'), icone.noeud)),
          choixIcones,
        ],
      },
      {
        titre: 'Horaires',
        contenu: [
          el('div', { class: 'config-type__heures' },
            el('label', { class: 'champ' }, el('span', {}, 'Heure de début'), debut),
            el('label', { class: 'champ' }, el('span', {}, 'Heure de fin'), fin)),
          mentionMinuit,
          el('div', { class: 'champ' },
            el('div', { class: 'config-type__jours-tete' },
              el('span', {}, 'Jours'),
              el('span', { class: 'config-type__raccourcis' },
                el('button', { type: 'button', onclick: () => fixerJours(TOUS_LES_JOURS) }, 'Tous'),
                el('button', { type: 'button', onclick: () => fixerJours([1, 2, 3, 4, 5]) }, 'Semaine'),
                el('button', { type: 'button', onclick: () => fixerJours([6, 7]) }, 'Week-end'))),
            el('div', { class: 'config-type__jours', role: 'group', 'aria-label': 'Jours de la semaine' }, boutonsJours),
            resumeJours),
          el('label', { class: 'ligne config-type__defaut', for: 'type-defaut' }, defaut, el('span', {}, 'Type par défaut'),
            type?.est_type_par_defaut && el('span', { class: 'texte-secondaire' }, '— désignez-en un autre pour en changer')),
        ],
      },
    ], { ouvert: 0 });

    feuille.classList.add('fiche-compacte');
    remplacer(feuille,
      el('div', { class: 'ligne ligne--espacee fiche-entete' },
        el('h2', {}, titre),
        el('button', { class: 'bouton bouton--icone', type: 'button', 'aria-label': 'Fermer', onclick: annuler }, '✕')),
      erreurFiche,
      onglets.barre,
      onglets.zone,
      onglets.points,
      el('div', { class: 'fiche-pied' },
        barreActions(el('button', { class: 'bouton bouton--large', type: 'button', onclick: annuler }, 'Annuler'), enregistrer)));
    libelle.focus();
  }

  remplacer(conteneur, enteteSection('Types de prise alimentaire'), zoneErreur, zoneListe);
  remplacer(zoneListe, chargement());
  charger();
  const retirerAction = definirActionCentrale(() => ouvrirFiche(null));
  return () => { actif = false; retirerAction(); };
}
