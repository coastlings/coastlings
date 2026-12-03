/**
Wo eine Tätigkeit stattfindet. Jeder Schauplatz hält für jede Art Ort mehrere Plätze bereit.
*/
export type Place =
  | 'bench'
  | 'blanket'
  | 'tree'
  | 'bed'
  | 'tower'
  | 'house'
  | 'shore'
  | 'fence'
  | 'open'
  | 'front'
  | 'corner';

export const PLACES: readonly Place[] = [
  'bench',
  'blanket',
  'tree',
  'bed',
  'tower',
  'house',
  'shore',
  'fence',
  'open',
  'front',
  'corner',
];
