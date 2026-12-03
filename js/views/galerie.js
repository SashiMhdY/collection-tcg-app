// Galerie : toutes les cartes, avec filtres (jeu, série, langue, cote), recherche et tri.
import { html, useState, useMemo } from '../vendor/htm-preact.js';
import { useStore, Barre, Visuel, Ico } from '../ui.js';
import { valeur, variation, parCollection, nomCourt, total, alerte, derniere } from '../collection.js';
import { norm, parNom, euros, eurosSigne, pluriel } from '../util.js';

const TRIS = [
  ['prix', 'Prix'],
  ['prix-bas', 'Prix croissant'],
  ['nom', 'Nom'],
  ['ajout', 'Récentes'],
  ['hausse', 'En hausse'],
];
// Filtre « Cote » : cotes à vérifier, cotes sur une seule source, cartes sans prix.
const COTES = [
  ['alerte', 'À vérifier', (prix, c) => Boolean(alerte(prix, c.id))],
  ['source', 'Une seule source', (prix, c) => derniere(prix, c.id)?.sources === 1],
  ['sans', 'Sans prix', (prix, c) => valeur(prix, c.id) == null],
];
const VIDE = { q: '', collection: '', serie: '', langue: '', cote: '', tri: 'prix' };
// Filtres gardés tant que l'app est ouverte (retour depuis une fiche), jamais d'une ouverture à l'autre.
let memo = { ...VIDE };

export function Galerie({ q: query }) {
  const s = useStore();
  const cartes = s.cartes;
  const prix = s.prix;
  const [f, setF] = useState(() => {
    if (query.c != null) memo = { ...memo, collection: query.c, serie: '' };
    if (query.cote != null) memo = { ...VIDE, cote: query.cote, tri: memo.tri };
    return memo;
  });
  const maj = (x) => {
    memo = { ...f, ...x };
    setF(memo);
  };

  const groupes = useMemo(() => parCollection(cartes, prix), [cartes, prix]);
  const dansJeu = useMemo(() => (f.collection ? cartes.filter((c) => c.collection === f.collection) : cartes), [cartes, f.collection]);
  const series = useMemo(() => [...new Set(dansJeu.map((c) => c.serie))].sort(parNom), [dansJeu]);
  const langues = useMemo(() => [...new Set(cartes.map((c) => c.langue))].sort(parNom), [cartes]);
  const cotes = useMemo(() => COTES.map(([k, lib, test]) => [k, lib, test, cartes.filter((c) => test(prix, c)).length]), [cartes, prix]);

  const liste = useMemo(() => {
    const mots = norm(f.q).split(/\s+/).filter(Boolean);
    const l = dansJeu.filter((c) => {
      if (f.serie && c.serie !== f.serie) return false;
      if (f.langue && c.langue !== f.langue) return false;
      const cote = f.cote && COTES.find(([k]) => k === f.cote);
      if (cote && !cote[2](prix, c)) return false;
      if (!mots.length) return true;
      const foin = norm([c.nom, c.numero, c.serie, c.collection, c.variante, c.langue].join(' '));
      return mots.every((m) => foin.includes(m));
    });
    const v = (c) => valeur(prix, c.id) ?? -1;
    const tri = {
      prix: (a, b) => v(b) - v(a) || parNom(a.nom, b.nom),
      'prix-bas': (a, b) => v(a) - v(b) || parNom(a.nom, b.nom),
      nom: (a, b) => parNom(a.nom, b.nom) || parNom(a.serie, b.serie),
      ajout: (a, b) => String(b.ajoutee_le || '').localeCompare(String(a.ajoutee_le || '')) || v(b) - v(a),
      hausse: (a, b) => (variation(prix, b.id) ?? -Infinity) - (variation(prix, a.id) ?? -Infinity) || v(b) - v(a),
    }[f.tri];
    return l.sort(tri);
  }, [dansJeu, f, prix]);

  const filtre = f.q || f.collection || f.serie || f.langue || f.cote;
  const sousTotal = useMemo(() => total(liste, prix), [liste, prix]);

  return html`<main class="vue">
    <${Barre} />
    <h1 class="titre-vue">Galerie</h1>
    <label class="recherche">
      ${Ico.chercher()}
      <input type="search" placeholder="Nom, numéro, série" value=${f.q} onInput=${(e) => maj({ q: e.target.value })} aria-label="Chercher une carte" />
    </label>
    <div class="filtres" role="group" aria-label="Filtrer par jeu">
      <button class=${`filtre${!f.collection ? ' actif' : ''}`} aria-pressed=${!f.collection} onClick=${() => maj({ collection: '', serie: '' })}>Toutes</button>
      ${groupes.map(
        (g) => html`<button key=${g.collection} class=${`filtre${f.collection === g.collection ? ' actif' : ''}`} aria-pressed=${f.collection === g.collection}
          onClick=${() => maj({ collection: f.collection === g.collection ? '' : g.collection, serie: '' })}>
          ${nomCourt(g.collection)} <span class="filtre-n">${g.cartes}</span>
        </button>`,
      )}
    </div>
    <div class="selecteurs">
      <label><span>Série</span>
        <select value=${f.serie} onChange=${(e) => maj({ serie: e.target.value })}>
          <option value="">Toutes</option>
          ${series.map((x) => html`<option key=${x} value=${x}>${x}</option>`)}
        </select>
      </label>
      <label><span>Langue</span>
        <select value=${f.langue} onChange=${(e) => maj({ langue: e.target.value })}>
          <option value="">Toutes</option>
          ${langues.map((x) => html`<option key=${x} value=${x}>${x}</option>`)}
        </select>
      </label>
      <label><span>Cote</span>
        <select value=${f.cote} onChange=${(e) => maj({ cote: e.target.value })}>
          <option value="">Toutes</option>
          ${cotes.map(([k, lib, , n]) => html`<option key=${k} value=${k}>${lib} (${n})</option>`)}
        </select>
      </label>
      <label><span>Tri</span>
        <select value=${f.tri} onChange=${(e) => maj({ tri: e.target.value })}>
          ${TRIS.map(([k, lib]) => html`<option key=${k} value=${k}>${lib}</option>`)}
        </select>
      </label>
    </div>
    <p class="resume" aria-live="polite">
      <span>${pluriel(liste.length, 'carte', 'cartes')}, ${euros(sousTotal)}</span>
      ${filtre && html`<button class="btn-lien" onClick=${() => maj({ ...VIDE, tri: f.tri })}>Tout afficher</button>`}
    </p>
    ${liste.length
      ? html`<ul class="grille">
          ${liste.map((c) => {
            const v = valeur(prix, c.id);
            const d = f.tri === 'hausse' ? variation(prix, c.id) : null;
            const douteuse = Boolean(alerte(prix, c.id));
            return html`<li key=${c.id}>
              <a href=${`#/carte/${c.id}`} class="tuile">
                <${Visuel} carte=${c} />
                ${douteuse && html`<span class="tuile-alerte" title="Cote à vérifier"><span aria-hidden="true">!</span><span class="masque">Cote à vérifier</span></span>`}
                <span class="tuile-nom">${c.nom}</span>
                <span class="tuile-prix">${v == null ? 'Sans prix' : euros(v)}${d != null && d !== 0 ? html` <span class=${d > 0 ? 'hausse' : 'baisse'}>${eurosSigne(d)}</span>` : ''}</span>
              </a>
            </li>`;
          })}
        </ul>`
      : html`<div class="vide"><p>Aucune carte ne correspond.</p><p>Change la recherche ou les filtres.</p></div>`}
  </main>`;
}
