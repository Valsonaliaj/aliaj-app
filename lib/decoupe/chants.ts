// ══════════════════════════════════════════════════════════════════
// Commande des bandes de chant chez REHAU.
//
// Le portail client REHAU (portal.rehau.com → Commander / mon panier →
// « Télécharger la commande ») accepte un fichier CSV très simple :
//   numéro d'article ; quantité      (un article par ligne, point-virgule)
// On produit exactement ce fichier à partir des mètres de chant du
// récapitulatif, puis il n'y a plus qu'à le déposer sur le portail.
// ══════════════════════════════════════════════════════════════════

/** Page du portail REHAU où se dépose le fichier de commande. */
export const URL_PANIER_REHAU = "https://portal.rehau.com/rehaucp-be/fr/cart#t=upload";

// ── Profil de chant imposé par l'épaisseur du panneau ──────────────
// Règle atelier : panneau 18 mm → chant 23 × 0,8 mm
//                 panneau 36 mm → chant 43 × 0,8 mm
// Pour les autres épaisseurs on prend la première largeur REHAU qui
// dépasse le chant de panneau d'au moins 4 mm, toujours en 0,8 mm.
const PROFIL_IMPOSE: Record<number, number> = { 18: 23, 36: 43 };
const LARGEURS_REHAU = [19, 22, 23, 25, 28, 33, 35, 43, 54, 64, 70, 104];

/** Épaisseur lue dans le nom du décor : « 0H397-BST 18mm » → 18. */
export function epaisseurDe(materiau: string): number | null {
  const m = materiau.match(/(\d{1,3})\s*mm/i);
  return m ? parseInt(m[1], 10) : null;
}

/** Largeur de chant à commander pour cette épaisseur de panneau, en mm. */
export function largeurChant(epaisseur: number): number {
  if (PROFIL_IMPOSE[epaisseur]) return PROFIL_IMPOSE[epaisseur];
  return LARGEURS_REHAU.find((l) => l >= epaisseur + 4) ?? LARGEURS_REHAU[LARGEURS_REHAU.length - 1];
}

/** Profil affichable, ex. « 23 × 0,8 mm ». Null si l'épaisseur est illisible. */
export function profilChant(materiau: string): string | null {
  const e = epaisseurDe(materiau);
  return e === null ? null : `${largeurChant(e)} × 0,8 mm`;
}

// ── Catalogue REHAU (table chants_catalogue) ───────────────────────
// Correspondances décor de panneau → bande de chant, reprises du
// « moteur de recherche de bandes de chant » REHAU (Unilin + Egger).
// Le n° d'article dépend du décor et de l'épaisseur du chant ; la
// largeur se choisit dans « largeurs ».

export type EntreeCatalogue = {
  cle: string;
  fabricant: string;
  ref_panneau: string;
  decor_rehau: string | null;
  grainage: string | null;
  laque: string | null;
  ep_chant: number;
  largeurs: string;
  article: string;
  pro_stock: boolean;
};

/** Épaisseur de chant utilisée par l'atelier. */
export const EP_CHANT = 0.8;

const normalise = (s: string) => s.toUpperCase().replace(/[^A-Z0-9]/g, "");

/**
 * Clés de recherche à essayer pour un décor du bon, de la plus précise
 * à la plus large : « 0H864 BST / 18 mm » → 0H864BST, puis 0H864.
 */
export function clesPossibles(materiau: string): string[] {
  const sansEp = materiau.toUpperCase().replace(/\b\d{1,3}\s*MM\b/g, " ");
  const mots = sansEp.match(/[A-Z0-9]+/g) ?? [];
  const out: string[] = [];
  for (let i = 0; i < mots.length; i++) {
    for (const n of [2, 1]) {
      const k = normalise(mots.slice(i, i + n).join(""));
      if (k.length >= 4 && !out.includes(k)) out.push(k);
    }
  }
  return out;
}

/** Entrées du catalogue qui correspondent à ce décor, les plus précises d'abord. */
export function trouverArticles(materiau: string, catalogue: EntreeCatalogue[]): EntreeCatalogue[] {
  for (const k of clesPossibles(materiau)) {
    const hits = catalogue.filter((c) => c.cle === k);
    if (hits.length) return hits;
  }
  return [];
}

/** Référence de chant associée à un décor de panneau. */
export type ChantRef = {
  materiau: string;
  /** N° d'article REHAU, tel qu'il est commandé sur le portail. */
  article: string;
  /** Libellé libre : « ABS 23 × 1 mm », épaisseur, collection… */
  libelle: string | null;
  /** Longueur d'un rouleau en m. Vide = l'article se commande au mètre. */
  rouleau_m: number | null;
  /** Marge de sécurité en % ajoutée aux mètres calculés. */
  marge_pct: number;
};

export const MARGE_DEFAUT = 10;

export function chantVide(materiau: string): ChantRef {
  return { materiau, article: "", libelle: null, rouleau_m: null, marge_pct: MARGE_DEFAUT };
}

export type LigneCommande = {
  materiau: string;
  /** Mètres nets calculés sur les 4 côtés des pièces. */
  metresNets: number;
  /** Mètres majorés de la marge. */
  metresAvecMarge: number;
  article: string;
  libelle: string | null;
  rouleau_m: number | null;
  marge_pct: number;
  /** Quantité à encoder : nombre de rouleaux, ou mètres arrondis au m supérieur. */
  quantite: number;
  unite: "rouleau" | "m";
};

/** Calcule ce qu'il faut commander pour un décor. */
export function ligneCommande(materiau: string, metresNets: number, ref: ChantRef): LigneCommande {
  const marge = Number.isFinite(ref.marge_pct) ? ref.marge_pct : MARGE_DEFAUT;
  const avecMarge = metresNets * (1 + marge / 100);
  const rouleau = ref.rouleau_m && ref.rouleau_m > 0 ? ref.rouleau_m : null;
  return {
    materiau,
    metresNets,
    metresAvecMarge: avecMarge,
    article: ref.article.trim(),
    libelle: ref.libelle,
    rouleau_m: rouleau,
    marge_pct: marge,
    quantite: rouleau ? Math.max(1, Math.ceil(avecMarge / rouleau)) : Math.max(1, Math.ceil(avecMarge)),
    unite: rouleau ? "rouleau" : "m",
  };
}

/**
 * Fichier attendu par le portail REHAU : « numéro d'article ; quantité ».
 * Les décors sans n° d'article sont ignorés (ils ne sont pas commandables).
 */
export function csvRehau(lignes: LigneCommande[]): string {
  return (
    lignes
      .filter((l) => l.article)
      .map((l) => `${l.article};${l.quantite}`)
      .join("\r\n") + "\r\n"
  );
}
