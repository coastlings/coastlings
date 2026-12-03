import type { AgentView } from '../../protocol/world.ts';
import type { Pose } from './poses.ts';

/**
Die Figuren kommen jung zur Welt und altern mit ihrer Sitzung: Kleinkind, Kind,
Jugendliche, Erwachsene, Ältere und zuletzt hochbetagt. Wie alt eine Figur ist,
misst die Uhr des Servers ab `firstSeen`.
*/
export type LifeStage = 'toddler' | 'child' | 'teen' | 'adult' | 'senior' | 'elder';

export interface StageSpec {
  readonly stage: LifeStage;
  /**
  Bis zu diesem Alter der Sitzung (ausschließlich), in Minuten.
  */
  readonly untilMinutes: number;
  /**
  Anteil der üblichen Gehgeschwindigkeit; Klettern bleibt gleich schnell.
  */
  readonly pace: number;
  /**
  So viele Pixelzeilen sind Beine und Rumpf kürzer als bei Erwachsenen; der Kopf bleibt gleich groß.
  */
  readonly legRows: number;
  readonly torsoRows: number;
  /**
  So viele Pixel beugen sich Kopf und Schultern nach vorn.
  */
  readonly stoop: number;
}

export const LIFE_STAGES: readonly StageSpec[] = [
  { stage: 'toddler', untilMinutes: 2, pace: 0.75, legRows: 4, torsoRows: 4, stoop: 0 },
  { stage: 'child', untilMinutes: 6, pace: 1, legRows: 2, torsoRows: 3, stoop: 0 },
  { stage: 'teen', untilMinutes: 15, pace: 1, legRows: 1, torsoRows: 1, stoop: 0 },
  { stage: 'adult', untilMinutes: 45, pace: 1, legRows: 0, torsoRows: 0, stoop: 0 },
  { stage: 'senior', untilMinutes: 90, pace: 1, legRows: 0, torsoRows: 0, stoop: 0 },
  { stage: 'elder', untilMinutes: Infinity, pace: 0.6, legRows: 0, torsoRows: 1, stoop: 1 },
];

const ADULT: StageSpec = {
  stage: 'adult',
  untilMinutes: 45,
  pace: 1,
  legRows: 0,
  torsoRows: 0,
  stoop: 0,
};

export function specOf(stage: LifeStage): StageSpec {
  return LIFE_STAGES.find((spec) => spec.stage === stage) ?? ADULT;
}

export function lifeStageOf(ageMs: number): LifeStage {
  const minutes = ageMs / 60_000;
  return (LIFE_STAGES.find((spec) => minutes < spec.untilMinutes) ?? ADULT).stage;
}

export function lifeStageAt(agent: AgentView, nowMs: number): LifeStage {
  return lifeStageOf(nowMs - agent.firstSeen);
}

/**
Der Bau der Figur in Zeilen ihres 20 × 25 großen Felds: die Füße stehen auf Zeile 23, die Hüfte
beginnt bei 17, der Rumpf bei 9. Wer sitzt oder kniet, hat einen Rumpf von nur sechs Zeilen.
*/
const GROUND = 24;
const HIP = 17;
const TORSO_TOP = 9;
const SEATED_HIP = 15;
const LEG_SPAN = GROUND - HIP;

function isSeated(pose: Pose): boolean {
  return (
    pose === 'sit' || pose === 'sip' || pose === 'sip-start' || pose === 'bend' || pose === 'kneel'
  );
}

function squeeze(distance: number, span: number, cut: number): number {
  return Math.round((distance * (span - cut)) / span);
}

/**
Wohin eine Zeilenkante der erwachsenen Figur bei einer jüngeren oder älteren rückt. Beine und Rumpf
werden gestaucht, indem Zeilen entfallen — Pixel für Pixel, ohne zu verwischen. Wer sitzt, bleibt
mit der Hüfte auf der Bank; dann wird nur der Rumpf kürzer.
*/
export function bodyRow(stage: LifeStage, pose: Pose, edge: number): number {
  return isSeated(pose) ? seatedRow(specOf(stage), edge) : standingRow(specOf(stage), edge);
}

function seatedRow(spec: StageSpec, edge: number): number {
  if (edge >= SEATED_HIP) {
    return edge;
  }
  const span = SEATED_HIP - TORSO_TOP;
  const cut = Math.round((spec.torsoRows * span) / (HIP - TORSO_TOP));
  return edge >= TORSO_TOP ? SEATED_HIP - squeeze(SEATED_HIP - edge, span, cut) : edge + cut;
}

function standingRow(spec: StageSpec, edge: number): number {
  if (edge >= HIP) {
    return GROUND - squeeze(GROUND - edge, LEG_SPAN, spec.legRows);
  }
  return edge >= TORSO_TOP
    ? HIP + spec.legRows - squeeze(HIP - edge, HIP - TORSO_TOP, spec.torsoRows)
    : edge + spec.legRows + spec.torsoRows;
}

/**
Um so viele Zeilen sitzt der Scheitel tiefer als bei Erwachsenen; danach richten sich Sprechblase und
Ausrufezeichen.
*/
export function headDropOf(stage: LifeStage, pose: Pose): number {
  return bodyRow(stage, pose, 0);
}

/**
Die Laterne hängt an der Hand; bei Kleinen hängt sie tiefer, aber nie unter den Boden.
*/
export function lanternDropOf(stage: LifeStage): number {
  return Math.min(bodyRow(stage, 'stand', 16) - 16, 2);
}
