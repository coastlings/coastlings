/**
FNV-1a, 32 Bit: klein, schnell, überall gleich — genau richtig, um aus einer Kennung ein Aussehen zu würfeln.
*/
export function hashText(text: string): number {
  let hash = 0x81_1c_9d_c5;
  for (let index = 0; index < text.length; index += 1) {
    hash ^= text.codePointAt(index) ?? 0;
    hash = Math.imul(hash, 0x01_00_01_93);
  }
  return hash >>> 0;
}

/**
Kleiner, reproduzierbarer Zufallsgenerator (mulberry32). Gleicher Startwert, gleiche Folge.
*/
export function createRandom(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d_2b_79_f5) >>> 0;
    let value = state;
    value = Math.imul(value ^ (value >>> 15), value | 1);
    value ^= value + Math.imul(value ^ (value >>> 7), value | 61);
    return ((value ^ (value >>> 14)) >>> 0) / 4_294_967_296;
  };
}

const NAMES = [
  'Ada',
  'Bo',
  'Cleo',
  'Dana',
  'Emil',
  'Fenja',
  'Gus',
  'Hanne',
  'Ivo',
  'Jule',
  'Kai',
  'Lotte',
  'Mats',
  'Nele',
  'Ole',
  'Pia',
  'Runa',
  'Sven',
  'Tilda',
  'Uwe',
  'Vera',
  'Wim',
  'Yara',
  'Zoe',
] as const;

/**
Ein freundlicher Name für Agenten, die keinen mitbringen — immer derselbe für dieselbe Kennung.
*/
export function friendlyName(agentId: string): string {
  return NAMES[hashText(agentId) % NAMES.length] ?? 'Ada';
}
