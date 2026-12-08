// ══════════════════════════════════════════════════════════════════
// Récapitulatif d'achat / de façonnage, par décor de panneau :
//   • nombre de panneaux neufs (et de chutes entamées)
//   • mètres de chant : on compte un chant sur les 4 côtés de CHAQUE pièce,
//     c'est ce qu'il faut commander
//   • mètres de coupe : longueur de trait de scie du plan de découpe,
//     coupe de rive comprise, facturée au mètre courant
// ══════════════════════════════════════════════════════════════════
import type { Panneau, Piece } from "./optimiseur";

/** Prix du mètre courant de coupe (€). */
export const PRIX_COUPE_ML = 0.75;

export type LigneRecap = {
  materiau: string;
  pieces: number;
  panneauxNeufs: number;
  chutes: number;
  chantM: number;
  coupeM: number;
  cout: number;
  horsFormat: number;
};

/** Chant sur les 4 côtés de chaque pièce, en mètres. */
export function metresDeChant(pieces: Piece[]): number {
  return pieces.reduce((s, p) => s + 2 * (p.L + p.W), 0) / 1000;
}

/** Trait de scie de tous les panneaux entamés, en mètres. */
export function metresDeCoupe(panneaux: Panneau[]): number {
  return panneaux.reduce((s, p) => s + p.coupe, 0) / 1000;
}

export function ligneRecap(
  materiau: string,
  pieces: Piece[],
  res: { panneaux: Panneau[]; nbNeufs: number; horsFormat: Piece[] }
): LigneRecap {
  const coupeM = metresDeCoupe(res.panneaux);
  return {
    materiau,
    pieces: pieces.length,
    panneauxNeufs: res.nbNeufs,
    chutes: res.panneaux.length - res.nbNeufs,
    chantM: metresDeChant(pieces),
    coupeM,
    cout: coupeM * PRIX_COUPE_ML,
    horsFormat: res.horsFormat.length,
  };
}

export function totaux(lignes: LigneRecap[]) {
  return lignes.reduce(
    (t, l) => ({
      pieces: t.pieces + l.pieces,
      panneauxNeufs: t.panneauxNeufs + l.panneauxNeufs,
      chutes: t.chutes + l.chutes,
      chantM: t.chantM + l.chantM,
      coupeM: t.coupeM + l.coupeM,
      cout: t.cout + l.cout,
      horsFormat: t.horsFormat + l.horsFormat,
    }),
    { pieces: 0, panneauxNeufs: 0, chutes: 0, chantM: 0, coupeM: 0, cout: 0, horsFormat: 0 }
  );
}
