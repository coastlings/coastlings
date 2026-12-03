/**
Die Welt ist 640 × 360 Einheiten groß; das füllt Full HD (×3), WQHD (×4) und 4K (×6) jeweils genau.
*/
export const STAGE_WIDTH = 640;
export const STAGE_HEIGHT = 360;

export interface Point {
  readonly x: number;
  readonly y: number;
}

export interface Spot extends Point {
  readonly facing: 1 | -1;
  /**
  Sitzhöhe über dem Boden, z. B. auf der Bank.
  */
  readonly seat?: number;
  /**
  Am Turm oder an der Leiter: wie viele Pixel es hinaufgeht.
  */
  readonly climb?: number;
  /**
  Am Ufer: wo das Wasser ist (dort landet die Angelschnur).
  */
  readonly water?: Point;
}

export interface Area {
  readonly left: number;
  readonly right: number;
  readonly top: number;
  readonly bottom: number;
}
