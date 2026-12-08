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
