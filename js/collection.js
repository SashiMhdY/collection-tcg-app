// Calculs sur la collection : valeur actuelle de chaque carte, totaux, historique.
// La valeur d'une carte est sa dernière cotation (data/prix.json) ; une carte sans cotation vaut 0 et est signalée « sans prix ».
import { lienWeb } from './util.js';

// Teinte de chaque jeu, pour les cartes sans photo (le nom du jeu est toujours écrit à côté).
const TEINTES = {
  'Pokémon': '#C99A00',
  'Super Dragon Ball Heroes': '#D9622B',
  'Dragon Ball': '#D9622B',
  'Dragon Ball Carddass': '#C0465A',
  'Naruto Kayou': '#2E8C68',
  'Yu-Gi-Oh!': '#2F6BC4',
  'One Piece': '#B23A3A',
  'Lorcana': '#6A4FB3',
  'Magic': '#7A6A55',
  'Final Fantasy': '#3B7F9C',
};
export const teinte = (collection) => TEINTES[collection] || '#6E7288';

const COURTS = { 'Super Dragon Ball Heroes': 'SDBH', 'Dragon Ball Carddass': 'Carddass' };
export const nomCourt = (collection) => COURTS[collection] || collection;

export const cotations = (prix, id) => prix[id] || [];
export const derniere = (prix, id) => {
  const l = cotations(prix, id);
  return l.length ? l[l.length - 1] : null;
};
export const valeur = (prix, id) => derniere(prix, id)?.prix ?? null;

// Méthode d'une cotation : relevé automatique du fichier « Price Guide » de Cardmarket, ou la source relevée à la main.
const methode = (x) => (x.source === 'Cardmarket' && /Price Guide/.test(x.detail || '') ? 'price-guide' : x.source);

// Pourquoi deux cotations successives ne se comparent pas (null si elles se comparent) : une variation entre deux
// méthodes ou deux produits Cardmarket différents ne dit rien du marché.
export function nonComparable(avant, apres) {
  if (apres.rupture) return 'produit Cardmarket changé';
  if (methode(avant) !== methode(apres)) return 'méthode de cotation différente';
  return null;
}

// Écart entre les deux dernières cotations, ou null (une seule cotation, ou deux cotations non comparables).
export function variation(prix, id) {
  const l = cotations(prix, id);
  if (l.length < 2) return null;
  const [p, d] = l.slice(-2);
  if (nonComparable(p, d)) return null;
  return Math.round((d.prix - p.prix) * 100) / 100;
}

// Raison de douter de la cote actuelle (posée par la cotation automatique), ou null.
export const alerte = (prix, id) => derniere(prix, id)?.alerte || null;

// Ce que couvre une cote, à afficher à côté du prix : « toutes langues confondues », « une seule source ».
export function portee(x) {
  const l = [];
  if (/toutes langues confondues/.test(x?.detail || '')) l.push('toutes langues confondues');
  if (x?.sources === 1) l.push('une seule source');
  return l;
}

// Lien Cardmarket filtré sur les offres dans la langue de la carte (la cote, elle, peut mêler les langues).
const LANGUES_CARDMARKET = { Anglais: 1, Français: 2, Allemand: 3, Espagnol: 4, Italien: 5, Chinois: 6, Japonais: 7, Portugais: 8, Russe: 9, Coréen: 10 };
export function lienCardmarket(c) {
  const u = lienWeb(c.cardmarket);
  const n = LANGUES_CARDMARKET[c.langue];
  if (!u || !n) return u;
  try {
    const x = new URL(u);
    if (!x.searchParams.has('language')) x.searchParams.set('language', String(n));
    return x.toString();
  } catch {
    return u;
  }
}

export const total = (cartes, prix) => Math.round(cartes.reduce((s, c) => s + (valeur(prix, c.id) || 0), 0) * 100) / 100;

// Somme des variations des cartes cotées au moins deux fois : l'évolution des prix, sans les ajouts de cartes.
export function variationTotale(cartes, prix) {
  let v = 0;
  let n = 0;
  for (const c of cartes) {
    const d = variation(prix, c.id);
    if (d != null) {
      v += d;
      n++;
    }
  }
  return n ? { valeur: Math.round(v * 100) / 100, cartes: n } : null;
}

export function derniereMaj(cartes, prix) {
  let d = '';
  for (const c of cartes) {
    const x = derniere(prix, c.id)?.date;
    if (x && x > d) d = x;
  }
  return d || null;
}

// Valeur de la collection en fin de mois, pour chaque mois qui compte au moins une cotation.
// Regrouper par mois évite qu'une mise à jour étalée sur plusieurs jours dessine une fausse hausse.
export function historiqueMensuel(cartes, prix) {
  const mois = new Set();
  for (const c of cartes) for (const x of cotations(prix, c.id)) if (x.date) mois.add(x.date.slice(0, 7));
  return [...mois].sort().map((m) => {
    const fin = `${m}-31`;
    let v = 0;
    for (const c of cartes) {
      const l = cotations(prix, c.id).filter((x) => !x.date || x.date <= fin);
      if (l.length) v += l[l.length - 1].prix;
    }
    return { date: `${m}-01`, valeur: Math.round(v * 100) / 100 };
  });
}

export function parCollection(cartes, prix) {
  const m = new Map();
  for (const c of cartes) {
    const e = m.get(c.collection) || { collection: c.collection, cartes: 0, valeur: 0 };
    e.cartes++;
    e.valeur += valeur(prix, c.id) || 0;
    m.set(c.collection, e);
  }
  return [...m.values()].map((e) => ({ ...e, valeur: Math.round(e.valeur * 100) / 100 })).sort((a, b) => b.valeur - a.valeur);
}

// Source d'une cotation, écrite pour suivre une virgule (« Cote du 22 août 2026, hors Cardmarket »).
export const sourceLisible = (s) => {
  if (s === 'Cardmarket') return 'Cardmarket, prix moyen 30 jours';
  return /^eBay/.test(s) ? s : s.charAt(0).toLowerCase() + s.slice(1);
};
