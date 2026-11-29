// Banque d'icônes (RG-ICO-01 à 03, docs/03 §4.11) : emoji Unicode embarqués, sans dépendance, avec mots-clés
// français pour la recherche. Une icône est stockée telle quelle (texte) dans `icone`. Fonctions pures.

/** Minuscules sans accents (identique à recherche-elements.js, dupliqué pour éviter un import circulaire). */
const normaliser = (t) => String(t ?? '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().trim();

/** Icônes fixes de nature : jamais modifiables (RG-ICO-02). */
export const ICONE_RECETTE = '🥣';
export const ICONE_PLAT_PREPARE = '🍱';

export const CATEGORIES_ICONES = Object.freeze([
  { code: 'moments', libelle: 'Moments' },
  { code: 'fruits', libelle: 'Fruits' },
  { code: 'legumes', libelle: 'Légumes' },
  { code: 'feculents', libelle: 'Féculents' },
  { code: 'proteines', libelle: 'Viandes, poissons, œufs' },
  { code: 'laitages', libelle: 'Laitages' },
  { code: 'plats', libelle: 'Plats' },
  { code: 'douceurs', libelle: 'Douceurs' },
  { code: 'boissons', libelle: 'Boissons' },
  { code: 'divers', libelle: 'Divers' },
]);

// [emoji, catégorie, mots-clés]
const DONNEES = [
  ['🍽️', 'moments', 'repas assiette couvert table'], ['☕', 'moments', 'cafe petit dejeuner matin the'],
  ['🥐', 'moments', 'croissant viennoiserie petit dejeuner'], ['🥪', 'moments', 'sandwich dejeuner midi casse croute'],
  ['🍪', 'moments', 'gouter collation biscuit'], ['🥂', 'moments', 'aperitif apero verre fete champagne vin petillant'],
  ['🌙', 'moments', 'diner soir nuit'], ['🌌', 'moments', 'nuit tard collation nocturne'],
  ['⏰', 'moments', 'heure horaire reveil'], ['☀️', 'moments', 'matin midi soleil'],
  ['🍎', 'fruits', 'pomme fruit rouge'], ['🍏', 'fruits', 'pomme verte granny fruit'], ['🍐', 'fruits', 'poire fruit'],
  ['🍊', 'fruits', 'orange mandarine clementine agrume'], ['🍋', 'fruits', 'citron agrume'], ['🍌', 'fruits', 'banane fruit'],
  ['🍉', 'fruits', 'pasteque melon fruit'], ['🍇', 'fruits', 'raisin fruit'], ['🍓', 'fruits', 'fraise fruit rouge'],
  ['🫐', 'fruits', 'myrtille baie fruit'], ['🍒', 'fruits', 'cerise fruit'], ['🍑', 'fruits', 'peche abricot fruit'],
  ['🥭', 'fruits', 'mangue fruit exotique'], ['🍍', 'fruits', 'ananas fruit exotique'], ['🥥', 'fruits', 'coco noix de coco'],
  ['🥝', 'fruits', 'kiwi fruit'], ['🍈', 'fruits', 'melon fruit'], ['🫒', 'fruits', 'olive huile'],
  ['🥑', 'legumes', 'avocat'], ['🍅', 'legumes', 'tomate'], ['🍆', 'legumes', 'aubergine'], ['🥔', 'legumes', 'pomme de terre patate'],
  ['🥕', 'legumes', 'carotte'], ['🌽', 'legumes', 'mais'], ['🌶️', 'legumes', 'piment poivron epice'], ['🫑', 'legumes', 'poivron'],
  ['🥒', 'legumes', 'concombre cornichon courgette'], ['🥬', 'legumes', 'salade laitue chou vert epinard'], ['🥦', 'legumes', 'brocoli chou'],
  ['🧄', 'legumes', 'ail'], ['🧅', 'legumes', 'oignon echalote'], ['🍄', 'legumes', 'champignon'], ['🫛', 'legumes', 'petits pois haricot vert'],
  ['🎃', 'legumes', 'courge potiron citrouille potimarron'], ['🫚', 'legumes', 'gingembre racine'], ['🥜', 'legumes', 'cacahuete arachide noix'],
  ['🌰', 'legumes', 'chataigne noisette marron fruit a coque'], ['🫘', 'legumes', 'haricots lentilles pois chiches legumineuses tofu soja proteines vegetales'],
  ['🍞', 'feculents', 'pain tranche'], ['🥖', 'feculents', 'baguette pain'], ['🥯', 'feculents', 'bagel pain'], ['🫓', 'feculents', 'galette pain pita'],
  ['🥨', 'feculents', 'bretzel'], ['🥞', 'feculents', 'crepe pancake'], ['🧇', 'feculents', 'gaufre'],
  ['🍚', 'feculents', 'riz'], ['🍝', 'feculents', 'pates spaghetti'], ['🍜', 'feculents', 'nouilles ramen soupe'],
  ['🌾', 'feculents', 'cereales ble avoine flocons'], ['🥣', 'feculents', 'bol muesli porridge cereales'],
  ['🥩', 'proteines', 'viande boeuf steak'], ['🍖', 'proteines', 'viande os gigot'], ['🍗', 'proteines', 'poulet volaille cuisse'],
  ['🥓', 'proteines', 'bacon lard jambon charcuterie'], ['🌭', 'proteines', 'saucisse hot dog'], ['🐟', 'proteines', 'poisson'],
  ['🍣', 'proteines', 'sushi saumon poisson'], ['🦐', 'proteines', 'crevette crustace'], ['🦑', 'proteines', 'calamar encornet'],
  ['🦪', 'proteines', 'huitre fruits de mer'], ['🥚', 'proteines', 'oeuf'], ['🍳', 'proteines', 'oeuf poele omelette'],
  ['🧀', 'laitages', 'fromage'], ['🥛', 'laitages', 'lait verre boisson vegetale'], ['🧈', 'laitages', 'beurre'],
  ['🍦', 'laitages', 'glace creme glacee'], ['🥄', 'laitages', 'yaourt fromage blanc cuillere skyr'],
  ['🍕', 'plats', 'pizza'], ['🍔', 'plats', 'burger hamburger'], ['🍟', 'plats', 'frites'], ['🌮', 'plats', 'tacos mexicain'],
  ['🌯', 'plats', 'wrap burrito kebab'], ['🥙', 'plats', 'pita falafel kebab'], ['🥗', 'plats', 'salade composee'],
  ['🍲', 'plats', 'soupe ragout potee marmite'], ['🥘', 'plats', 'plat mijote paella cassoulet'], ['🍛', 'plats', 'curry riz'],
  ['🥟', 'plats', 'raviolis dumpling gyoza'], ['🍙', 'plats', 'onigiri riz boulette'], ['🍱', 'plats', 'bento plat prepare barquette'],
  ['🥡', 'plats', 'a emporter plat traiteur'], ['🫕', 'plats', 'fondue raclette'], ['🍢', 'plats', 'brochette'], ['🥫', 'plats', 'conserve boite'],
  ['🍰', 'douceurs', 'gateau part tarte'], ['🎂', 'douceurs', 'gateau anniversaire'], ['🧁', 'douceurs', 'cupcake muffin'],
  ['🥧', 'douceurs', 'tarte tourte'], ['🍩', 'douceurs', 'donut beignet'], ['🍫', 'douceurs', 'chocolat tablette'],
  ['🍬', 'douceurs', 'bonbon sucre'], ['🍭', 'douceurs', 'sucette bonbon'], ['🍯', 'douceurs', 'miel confiture pot'],
  ['🍮', 'douceurs', 'flan creme dessert'], ['🍿', 'douceurs', 'pop corn'], ['🥠', 'douceurs', 'biscuit chinois'],
  ['🍨', 'douceurs', 'glace coupe'],
  ['💧', 'boissons', 'eau'], ['🥤', 'boissons', 'soda boisson gobelet jus'], ['🧃', 'boissons', 'jus brique boisson'], ['🍵', 'boissons', 'the infusion tisane'],
  ['🫖', 'boissons', 'theiere the infusion'], ['🍺', 'boissons', 'biere'], ['🍷', 'boissons', 'vin rouge'],
  ['🍸', 'boissons', 'cocktail alcool'], ['🥃', 'boissons', 'whisky alcool digestif'], ['🧋', 'boissons', 'bubble tea boisson'],
  ['🍶', 'boissons', 'sake alcool'],
  ['🧂', 'divers', 'sel epice assaisonnement'], ['🥢', 'divers', 'baguettes asiatique'], ['🍴', 'divers', 'couverts fourchette couteau'],
  ['🧊', 'divers', 'glacon surgele'], ['🛒', 'divers', 'courses supermarche'], ['🏠', 'divers', 'maison fait maison'],
  ['🌱', 'divers', 'vegetal bio pousse'], ['💊', 'divers', 'complement supplement vitamine'], ['🏃', 'divers', 'sport effort'],
  ['⭐', 'divers', 'favori etoile'], ['❓', 'divers', 'autre inconnu'],
];

/** Banque dédoublonnée (une icône n'apparaît qu'une fois, dans sa première catégorie ; ses mots-clés sont fusionnés). */
export const BANQUE_ICONES = Object.freeze((() => {
  const parIcone = new Map();
  for (const [icone, categorie, motsCles] of DONNEES) {
    const existant = parIcone.get(icone);
    if (existant) existant.motsCles += ` ${motsCles}`;
    else parIcone.set(icone, { icone, categorie, motsCles });
  }
  return [...parIcone.values()].map((i) => Object.freeze({ ...i, cle: normaliser(i.motsCles) }));
})());

/**
 * Icônes de la banque correspondant à la recherche (tous les mots présents dans les mots-clés, insensible
 * à la casse et aux accents) et à la catégorie éventuelle. Sans critère : toute la banque.
 */
export function rechercherIcones(texte = '', categorie = null) {
  const mots = normaliser(texte).split(/\s+/).filter(Boolean);
  return BANQUE_ICONES.filter((i) => (!categorie || i.categorie === categorie)
    && mots.every((m) => i.cle.includes(m)));
}

/** Icône saisie : texte court sans espace, ou null si vide (aliment) ; refusée si trop longue (> 8 caractères). */
export function validerIcone(texte, { obligatoire = false } = {}) {
  const t = String(texte ?? '').trim();
  if (t === '') return obligatoire ? { erreur: 'Choisissez une icône.' } : { valeur: null };
  if ([...t].length > 8 || /\s/.test(t)) return { erreur: "L'icône doit être un seul emoji (8 caractères au plus)." };
  return { valeur: t };
}
