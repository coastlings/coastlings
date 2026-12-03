/**
Die Tiere, die über den Schauplatz ziehen. Sie gehören niemandem und melden
nichts. Jedes steht in einem Feld von 24 × 14 Pixeln; der Fußpunkt liegt bei
x = 12 auf der untersten Zeile.
*/
export const PET_ORIGIN_X = 12;

/**
Bilder 0–3 laufen; Bild 4 ruht (Hunde schnüffeln, Katzen liegen); Bild 5 sitzt.
*/
export const PET_REST = 4;
export const PET_SIT = 5;
export const PET_FRAMES = 6;

export const DOG_KINDS = ['mutt', 'collie', 'dachshund', 'westie', 'bernese'] as const;
export const CAT_KINDS = ['ginger-cat', 'black-cat', 'grey-cat'] as const;

export type DogKind = (typeof DOG_KINDS)[number];
export type CatKind = (typeof CAT_KINDS)[number];
export type PetKind = DogKind | CatKind;

export function isCat(kind: PetKind): kind is CatKind {
  return kind.endsWith('-cat');
}
