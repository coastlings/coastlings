import { describe, expect, it } from 'vitest';

import { displayFor, doesCoverScreen, fitFor, screenScale } from '../src/web/app/display.ts';

const STAGE = { width: 640, height: 360 };

describe('Anzeige', () => {
  it.each([
    ['Full HD', 1920, 1080, 1, 3],
    ['WQHD', 2560, 1440, 1, 4],
    ['4K', 3840, 2160, 1, 6],
    ['Laptop mit doppelter Dichte', 1440, 900, 2, 4],
    ['winziges Fenster', 300, 200, 1, 1],
  ])('füllt %s ganzzahlig', (_name, width, height, pixelRatio, expected) => {
    expect(screenScale({ width, height, pixelRatio }, STAGE)).toBe(expected);
  });

  it('malt ohne Angabe in voller Auflösung, aber nicht feiner als 4K', () => {
    const display = displayFor(new URLSearchParams(''));
    expect(display.frameMs).toBe(0);
    expect(fitFor({ width: 3840, height: 2160, pixelRatio: 1 }, STAGE, display).paintScale).toBe(6);
    const huge = fitFor({ width: 7680, height: 4320, pixelRatio: 1 }, STAGE, display);
    expect(huge.paintScale).toBe(6);
    expect(huge.cssWidth).toBe(7680);
  });

  it('malt sparsam gröber und seltener', () => {
    const display = displayFor(new URLSearchParams('anzeige=sparsam'));
    expect(display.maxPaintScale).toBe(2);
    expect(display.frameMs).toBeGreaterThan(60);
  });

  it('füllt große Bildschirme in ganzen Vielfachen', () => {
    const fit = fitFor(
      { width: 2560, height: 1440, pixelRatio: 1 },
      STAGE,
      displayFor(new URLSearchParams('')),
    );
    expect(fit).toEqual({ paintScale: 4, cssWidth: 2560, cssHeight: 1440, isFilling: false });
  });

  it('passt sich am Handy stufenlos ein, statt winzig zu bleiben', () => {
    const upright = fitFor(
      { width: 390, height: 844, pixelRatio: 3 },
      STAGE,
      displayFor(new URLSearchParams('')),
    );
    expect(upright.cssWidth).toBeCloseTo(390);
    expect(upright.cssHeight).toBeCloseTo(219.375);
    expect(upright.paintScale).toBe(2);
    const sideways = fitFor(
      { width: 844, height: 390, pixelRatio: 3 },
      STAGE,
      displayFor(new URLSearchParams('')),
    );
    expect(sideways.cssHeight).toBe(360);
    expect(sideways.paintScale).toBe(3);
    const wide = fitFor(
      { width: 932, height: 430, pixelRatio: 3 },
      STAGE,
      displayFor(new URLSearchParams('')),
    );
    expect(wide.cssHeight).toBeCloseTo(430);
    expect(wide.paintScale).toBe(4);
    expect(sideways.cssWidth).toBeLessThanOrEqual(844);
  });

  it('bleibt auch eingepasst sparsam, wenn das verlangt ist', () => {
    const fit = fitFor(
      { width: 1000, height: 700, pixelRatio: 2 },
      STAGE,
      displayFor(new URLSearchParams('anzeige=sparsam')),
    );
    expect(fit.paintScale).toBe(2);
    expect(fit.cssWidth).toBeLessThanOrEqual(1000);
  });

  it('ragt auf keinem Bildschirm über den sichtbaren Bereich hinaus', () => {
    const display = displayFor(new URLSearchParams(''));
    for (const [width, height, pixelRatio] of [
      [932, 312, 3],
      [932, 430, 3],
      [430, 932, 3],
      [360, 640, 2.625],
      [1280, 720, 1],
      [1470, 956, 2],
      [2560, 1440, 1],
      [300, 150, 1],
    ] as const) {
      const fit = fitFor({ width, height, pixelRatio }, STAGE, display);
      expect(fit.cssWidth).toBeLessThanOrEqual(width + 0.01);
      expect(fit.cssHeight).toBeLessThanOrEqual(height + 0.01);
      expect(fit.cssWidth / fit.cssHeight).toBeCloseTo(16 / 9, 3);
      expect(Math.max(fit.cssWidth / width, fit.cssHeight / height)).toBeGreaterThan(0.9);
    }
  });

  it('füllt im Vollbild ein breites Handy ganz und schneidet dafür nur oben am Himmel ab', () => {
    const display = displayFor(new URLSearchParams(''));
    const pixel = { width: 952, height: 427, pixelRatio: 3, wantsFill: true };
    const fit = fitFor(pixel, STAGE, display);
    expect(fit.isFilling).toBe(true);
    expect(fit.cssWidth).toBe(952);
    expect(fit.cssHeight).toBeCloseTo(535.5);
    expect(fit.cssHeight).toBeGreaterThan(pixel.height);
    expect(fit.paintScale).toBe(5);
  });

  it('füllt nicht ungefragt, nicht bei passendem Format und nicht, wenn zu viel wegfiele', () => {
    const display = displayFor(new URLSearchParams(''));
    expect(fitFor({ width: 952, height: 427, pixelRatio: 3 }, STAGE, display).isFilling).toBe(
      false,
    );
    const exact = { width: 1920, height: 1080, pixelRatio: 1, wantsFill: true };
    expect(fitFor(exact, STAGE, display)).toMatchObject({ isFilling: false, cssWidth: 1920 });
    const ribbon = { width: 2000, height: 600, pixelRatio: 1, wantsFill: true };
    const kept = fitFor(ribbon, STAGE, display);
    expect(kept.isFilling).toBe(false);
    expect(kept.cssHeight).toBeLessThanOrEqual(600);
    const always = displayFor(new URLSearchParams('fuellen'));
    expect(fitFor({ width: 952, height: 427, pixelRatio: 3 }, STAGE, always).isFilling).toBe(true);
    const upright = { width: 427, height: 952, pixelRatio: 3, wantsFill: true };
    expect(fitFor(upright, STAGE, display).isFilling).toBe(false);
  });

  it('erkennt ein Vollbild an der Größe des Fensters — auch quer, auch mit Kamera-Aussparung', () => {
    const pixel = { width: 427, height: 952 };
    expect(doesCoverScreen({ width: 952, height: 427 }, pixel)).toBe(true);
    expect(doesCoverScreen({ width: 890, height: 427 }, pixel)).toBe(true);
    expect(doesCoverScreen({ width: 427, height: 952 }, pixel)).toBe(true);
    expect(doesCoverScreen({ width: 952, height: 380 }, pixel)).toBe(false);
    expect(doesCoverScreen({ width: 760, height: 427 }, pixel)).toBe(false);
  });

  it('hält ein eingebettetes oder gewöhnliches Fenster nicht für ein Vollbild', () => {
    const desktop = { width: 1440, height: 900 };
    expect(doesCoverScreen({ width: 1192, height: 671 }, desktop)).toBe(false);
    expect(doesCoverScreen({ width: 1440, height: 780 }, desktop)).toBe(false);
    expect(doesCoverScreen({ width: 1440, height: 900 }, desktop)).toBe(true);
  });
});
