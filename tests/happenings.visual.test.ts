import { describe, expect, it } from 'vitest';

import { createRandom } from '../src/protocol/names.ts';
import { THEMES } from '../src/web/art/themes.ts';
import { DAY_TIMES } from '../src/web/model/day-time.ts';
import type { Play } from '../src/web/model/happening.ts';
import { compose, Stage } from '../src/web/render/stage.ts';
import { SCENES } from '../src/web/scene/index.ts';
import { createPlay, eligibleHappenings, playAt } from '../src/web/sim/happenings.ts';

/**
Malt ganze Bilder mit jedem Weltereignis; das dauert, deshalb läuft es mit `npm run test:visual`.
*/
const COMBINATIONS = SCENES.flatMap((scene) =>
  DAY_TIMES.map((dayTime) => [scene, dayTime] as const),
);

describe('Weltereignisse im fertigen Bild', () => {
  // Manche tauchen kurz ab oder ziehen hinter einem Baum durch; die meiste Zeit muss man sie sehen.
  const MOMENTS = [0.25, 0.5, 0.75];
  const SEEDS = [1, 2, 5];

  it.each(COMBINATIONS)(
    'sind in %o bei jedem Startwert die meiste Zeit zu sehen',
    (scene, dayTime) => {
      const stage = new Stage(scene, THEMES[dayTime], 1);
      const frame = { timeMs: 1000, showNames: false, calm: false };
      const plain = compose(stage, [], frame).data;
      const isShown = (play: Play, progress: number): boolean => {
        const shown = compose(stage, [], { ...frame, happening: playAt(play, progress) }).data;
        return shown.some((value, index) => value !== plain[index]);
      };
      const hidden = eligibleHappenings(scene, dayTime).flatMap((entry) =>
        SEEDS.filter((seed) => {
          const play = createPlay(entry, scene, createRandom(seed));
          return MOMENTS.filter((progress) => isShown(play, progress)).length < 2;
        }).map((seed) => `${entry.id} (Startwert ${seed})`),
      );
      expect(hidden).toEqual([]);
    },
    180_000,
  );
});
