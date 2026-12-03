import type { Sprite } from '../gfx/surface.ts';
import { rgb, Surface } from '../gfx/surface.ts';
import type { CatKind, DogKind, PetKind } from '../model/pets.ts';
import { isCat, PET_FRAMES, PET_ORIGIN_X, PET_REST, PET_SIT } from '../model/pets.ts';

/**
Hunde und Katzen. Der braune Mischling ist die Vorlage; die anderen sind
nach seinem Bau gezeichnet — flache Flächen, keine Umrisse.
*/

const HEIGHT = 14;
const INK = '#303430';

type Put = (x: number, y: number, w: number, h: number, color: string) => void;

interface DogLook {
  readonly coat: string;
  readonly light: string;
  readonly legs: string;
  readonly ear: string;
  readonly muzzle: string;
  readonly collar: string;
  readonly length: number;
  readonly height: number;
  readonly leg: number;
  readonly ears: 'flop' | 'prick';
  readonly chest?: string;
  readonly tailTip?: string;
}

const DOGS: Readonly<Record<DogKind, DogLook>> = {
  mutt: {
    coat: '#9d7751',
    light: '#bf9568',
    legs: '#735c46',
    ear: '#654c39',
    muzzle: '#bd9c77',
    collar: '#a84f40',
    length: 13,
    height: 6,
    leg: 4,
    ears: 'flop',
  },
  collie: {
    coat: '#34373c',
    light: '#4c5057',
    legs: '#d9d4c6',
    ear: '#24262a',
    muzzle: '#e6e1d3',
    collar: '#4f7f86',
    length: 13,
    height: 6,
    leg: 4,
    ears: 'prick',
    chest: '#e6e1d3',
    tailTip: '#e6e1d3',
  },
  dachshund: {
    coat: '#8a4f34',
    light: '#a8674a',
    legs: '#6b3b28',
    ear: '#5d3222',
    muzzle: '#a8674a',
    collar: '#3f6b54',
    length: 15,
    height: 4,
    leg: 2,
    ears: 'flop',
  },
  westie: {
    coat: '#e4dfd2',
    light: '#f4f0e6',
    legs: '#c9c3b4',
    ear: '#cfc9ba',
    muzzle: '#f4f0e6',
    collar: '#b0563f',
    length: 10,
    height: 5,
    leg: 3,
    ears: 'prick',
  },
  bernese: {
    coat: '#2d2c2f',
    light: '#444247',
    legs: '#9a6238',
    ear: '#1f1e21',
    muzzle: '#e9e4d6',
    collar: '#b0563f',
    length: 15,
    height: 7,
    leg: 5,
    ears: 'flop',
    chest: '#e9e4d6',
    tailTip: '#e9e4d6',
  },
};

function drawDogHead(put: Put, look: DogLook, top: number): void {
  put(3, top, 5, 5, look.coat);
  put(6, top + 2, 4, 2, look.muzzle);
  put(9, top + 2, 1, 2, INK);
  if (look.ears === 'flop') {
    put(3, top, 2, 4, look.ear);
  } else {
    put(3, top - 1, 2, 2, look.ear);
    put(3, top - 2, 1, 1, look.ear);
  }
  put(6, top + 1, 1, 1, INK);
  put(2, top + 4, 4, 1, look.collar);
}

function drawSittingDog(put: Put, look: DogLook): void {
  const back = -(look.leg + look.height) + 1;
  put(-7, -look.height, 6, look.height, look.coat);
  put(-3, back + 1, 6, -(back + 1), look.coat);
  put(-6, -look.height, 4, 1, look.light);
  put(-3, back + 1, 2, 2, look.light);
  if (look.chest !== undefined) {
    put(1, back + 3, 2, look.height - 2, look.chest);
  }
  drawDogHead(put, look, back - 2);
  put(1, -look.leg, 2, look.leg, look.legs);
  put(-5, -1, 4, 1, look.legs);
  put(-10, -2, 4, 2, look.coat);
  if (look.tailTip !== undefined) {
    put(-10, -2, 2, 2, look.tailTip);
  }
}

function drawDog(put: Put, look: DogLook, frame: number): void {
  if (frame === PET_SIT) {
    drawSittingDog(put, look);
    return;
  }
  const rear = 5 - look.length;
  const top = -(look.leg + look.height) + 1;
  put(rear, top, look.length, look.height, look.coat);
  put(rear + 1, top, Math.min(9, look.length - 4), 2, look.light);
  if (look.chest !== undefined) {
    put(2, top + 2, 3, look.height - 2, look.chest);
  }
  drawDogHead(put, look, frame === PET_REST ? -4 : top - 2);
  const stride = frame < PET_REST ? ([-2, 0, 2, 0][frame] ?? 0) : 0;
  put(rear + 1 + stride, -look.leg, 2, look.leg, look.legs);
  put(2 - stride, -look.leg, 2, look.leg, look.legs);
  const tailY = top + (frame % 2 === 1 ? -1 : 1);
  put(rear - 2, tailY, 4, 2, look.coat);
  if (look.tailTip !== undefined) {
    put(rear - 2, tailY, 2, 2, look.tailTip);
  }
}

interface CatLook {
  readonly coat: string;
  readonly stripe: string;
  readonly chest: string;
  readonly paws: string;
}

const CATS: Readonly<Record<CatKind, CatLook>> = {
  'ginger-cat': { coat: '#c9803f', stripe: '#a8622c', chest: '#ecd9b8', paws: '#ecd9b8' },
  'black-cat': { coat: '#2f2f35', stripe: '#2f2f35', chest: '#e8e4d8', paws: '#e8e4d8' },
  'grey-cat': { coat: '#8a8f93', stripe: '#62676c', chest: '#c7cbcc', paws: '#6f7478' },
};

function drawCatHead(put: Put, look: CatLook, x: number, top: number, isAsleep: boolean): void {
  put(x, top, 5, 4, look.coat);
  put(x, top - 1, 1, 1, look.coat);
  put(x + 3, top - 1, 1, 1, look.coat);
  put(x + 3, top + 2, 2, 2, look.chest);
  put(x + 4, top + 2, 1, 1, '#b9776b');
  if (isAsleep) {
    put(x + 2, top + 1, 2, 1, INK);
  } else {
    put(x + 3, top + 1, 1, 1, INK);
  }
}

function drawWalkingCat(put: Put, look: CatLook, frame: number): void {
  const stride = [-1, 0, 1, 0][frame] ?? 0;
  put(-6, -7, 10, 4, look.coat);
  for (const x of [-4, -1, 2]) {
    put(x, -7, 1, 2, look.stripe);
  }
  put(-5 + stride, -3, 1, 3, look.paws);
  put(-3 - stride, -3, 1, 3, look.stripe);
  put(1 + stride, -3, 1, 3, look.stripe);
  put(3 - stride, -3, 1, 3, look.paws);
  put(-7, -10, 1, 4, look.coat);
  put(frame % 2 === 1 ? -8 : -6, -11, 1, 2, look.coat);
  drawCatHead(put, look, 3, -11, false);
}

function drawLyingCat(put: Put, look: CatLook): void {
  put(-6, -5, 11, 5, look.coat);
  put(-5, -6, 8, 1, look.coat);
  for (const x of [-4, -1, 2]) {
    put(x, -6, 1, 2, look.stripe);
  }
  put(-8, -2, 3, 2, look.coat);
  put(-8, -3, 1, 1, look.coat);
  put(4, -1, 3, 1, look.paws);
  drawCatHead(put, look, 3, -7, true);
}

function drawSittingCat(put: Put, look: CatLook): void {
  put(-3, -7, 6, 7, look.coat);
  put(-4, -4, 1, 4, look.coat);
  put(-2, -7, 1, 2, look.stripe);
  put(1, -6, 2, 4, look.chest);
  put(1, -2, 2, 2, look.paws);
  put(-8, -1, 5, 1, look.coat);
  put(-8, -2, 1, 1, look.coat);
  drawCatHead(put, look, -1, -11, false);
}

function drawCat(put: Put, look: CatLook, frame: number): void {
  if (frame === PET_SIT) {
    drawSittingCat(put, look);
  } else if (frame === PET_REST) {
    drawLyingCat(put, look);
  } else {
    drawWalkingCat(put, look, frame);
  }
}

function buildFrame(kind: PetKind, frame: number): Sprite {
  const surface = new Surface(24, HEIGHT);
  const put: Put = (x, y, w, h, color) => {
    surface.rect(x + PET_ORIGIN_X, y + HEIGHT, w, h, rgb(color));
  };
  if (isCat(kind)) {
    drawCat(put, CATS[kind], frame);
  } else {
    drawDog(put, DOGS[kind], frame);
  }
  return { width: surface.width, height: surface.height, pixels: surface.data };
}

export function buildPet(kind: PetKind): readonly Sprite[] {
  return Array.from({ length: PET_FRAMES }, (_, frame) => buildFrame(kind, frame));
}
