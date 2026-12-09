import type { Sprite } from '../../gfx/surface.ts';
import { pic } from './kit.ts';

/**
Die Bildchen der Gäste auf der Wiese: je Tier ein oder mehrere Bilder, nach rechts blickend.
*/

const HEN_COLORS = {
  b: '#b8763a',
  t: '#6a4426',
  w: '#e8d2a4',
  r: '#c8402e',
  o: '#e0a02a',
  k: '#1e1a18',
  l: '#c89a3a',
};

export const HEN: readonly Sprite[] = [
  pic(
    `
    ......r....
    .....bbo...
    .....bkb...
    t...bbb....
    tt.bbbbbb..
    .tbbbwwbb..
    ..bbbbbb...
    ...l..l....
    `,
    HEN_COLORS,
  ),
  pic(
    `
    ......r....
    .....bbo...
    .....bkb...
    t..wbbb....
    tt.wbbbbb..
    .tbbbwwbb..
    ..bbbbbb...
    ..l....l...
    `,
    HEN_COLORS,
  ),
  pic(
    `
    t..........
    tt.bbbb....
    .tbbbbbbr..
    ..bbwwbbbo.
    ..bbbbbbbk.
    ...l..l....
    `,
    HEN_COLORS,
  ),
];

const GOOSE_COLORS = { w: '#f2eee4', g: '#c8c4b8', o: '#e8902a', k: '#1e1a18' };

export const GOOSE: readonly Sprite[] = [
  pic(
    `
    ..........ww.
    .........wkoo
    .........ww..
    .........w...
    ........ww...
    .ww.wwwww....
    wwwwwwwwwww..
    .wwwgggwwww..
    ..wwwwwwww...
    ....o..o.....
    ...oo..oo....
    `,
    GOOSE_COLORS,
  ),
  pic(
    `
    ..........ww.
    .........wkoo
    .........ww..
    .........w...
    ........ww...
    .ww.wwwww....
    wwwwwwwwwww..
    .wwwgggwwww..
    ..wwwwwwww...
    ...o....o....
    ...oo..oo....
    `,
    GOOSE_COLORS,
  ),
  pic(
    `
    ..........ww.
    .........wkoo
    .........wwwo
    .........w...
    ........ww...
    .ww.wwwww....
    wwwwwwwwwww..
    .wwwgggwwww..
    ..wwwwwwww...
    ....o..o.....
    ...oo..oo....
    `,
    GOOSE_COLORS,
  ),
];

const HARE_COLORS = {
  b: '#8a6a4c',
  d: '#5e4430',
  w: '#f2ece0',
  k: '#1e1a18',
  n: '#d89a90',
  r: '#c8402e',
};

export const HARE: readonly Sprite[] = [
  pic(
    `
    ..d..d...
    ..b..b...
    ..b..b...
    ..bbbb...
    ..bkbbn..
    ..bbbb...
    .bbbbbbr.
    bbbbbbb..
    bbwwbbb..
    .bwwbb...
    .bbbbb...
    .dd.dd...
    `,
    HARE_COLORS,
  ),
  pic(
    `
    ..d..d...
    ..b..b...
    ..b..b...
    ..bbbb...
    ..bkbbn..
    ..bbbb...
    .bbbbbbbr
    bbbbbbbbr
    bbwwbbb..
    .bwwbb...
    .bbbbb...
    .dd.dd...
    `,
    HARE_COLORS,
  ),
];

const SHEEP_COLORS = { w: '#ece6d6', s: '#c4bca8', d: '#4a4440', k: '#1e1a18' };

export const SHEEP: readonly Sprite[] = [
  pic(
    `
    ..wwwww.....
    .wwwwwwwww..
    wwwwwwwwwdd.
    wwswwwswwdkd
    .wwwwwwwwwd.
    ..d.d..d.d..
    `,
    SHEEP_COLORS,
  ),
  pic(
    `
    ..wwwww.....
    .wwwwwwwww..
    wwwwwwwwwdd.
    wwswwwswwdkd
    .wwwwwwwwwd.
    ...d.dd.d...
    `,
    SHEEP_COLORS,
  ),
  pic(
    `
    ..wwwww.....
    .wwwwwwwww..
    wwwwwwwwwwd.
    wwswwwswwddd
    .wwwwwwwwdkd
    ..d.d..d.d..
    `,
    SHEEP_COLORS,
  ),
];

const GOAT_COLORS = {
  b: '#c8c0b0',
  d: '#8a8272',
  h: '#6a5a44',
  k: '#1e1a18',
  w: '#f0ece0',
  n: '#d89a90',
};

export const GOAT: readonly Sprite[] = [
  pic(
    `
    .......hh....
    .......hbb...
    .......bbkb..
    .t......bbbn.
    .tbbbbbbbbw..
    ..bbbbbbbbb..
    ..bdbbbbdbb..
    ..d.d..d.d...
    ..k.k..k.k...
    `,
    GOAT_COLORS,
  ),
  pic(
    `
    .t.bbbbbb....
    .tbbbbbbbbb..
    ..bbbbbbbbbbh
    ..bdbbbbdbbbb
    ..d.d..d.dbkn
    ..k.k..k.kbbw
    `,
    GOAT_COLORS,
  ),
];

export const LADYBIRD: readonly Sprite[] = [
  pic(
    `
    .rrr.
    rkrkr
    .k.k.
    `,
    { r: '#d8382a', k: '#1e1a18' },
  ),
  pic(
    `
    .rrr.
    rkrkr
    k...k
    `,
    { r: '#d8382a', k: '#1e1a18' },
  ),
  pic(
    `
    rr.rr
    .krk.
    ..k..
    `,
    { r: '#d8382a', k: '#1e1a18' },
  ),
];

export const BUTTERFLY: readonly Sprite[] = [
  pic(
    `
    .yy...yy.
    yyyy.yyyy
    yyoyxyoyy
    .yyyxyyy.
    ..yy.yy..
    `,
    { y: '#f2e04a', x: '#5a4a20', o: '#e89a30' },
  ),
  pic(
    `
    ..yyyyy..
    .yyyxyyy.
    .yyyxyyy.
    ..yy.yy..
    `,
    { y: '#f2e04a', x: '#5a4a20', o: '#e89a30' },
  ),
  pic(
    `
    ...y...
    ..yxy..
    ..yxy..
    ..yxy..
    ...y...
    `,
    { y: '#f2e04a', x: '#5a4a20', o: '#e89a30' },
  ),
];

export const BEE: readonly Sprite[] = [
  pic(
    `
    .ww..
    ykykk
    .yky.
    `,
    { y: '#f0c030', k: '#2a2218', w: '#e8f0f4' },
  ),
  pic(
    `
    ww...
    ykykk
    .yky.
    `,
    { y: '#f0c030', k: '#2a2218', w: '#e8f0f4' },
  ),
];

const HOPPER_COLORS = { g: '#7aa83a', d: '#4e7a2a', l: '#b8d060', k: '#1e1a18' };

export const HOPPER: readonly Sprite[] = [
  pic(
    `
    ..k......
    ..gk.....
    .ggggg.gk
    .dgggggg.
    dgggggl..
    d.llg.l..
    `,
    HOPPER_COLORS,
  ),
  pic(
    `
    ............gk
    ...........ggg
    d.......gggg..
    .dd.gggggg....
    ..dllggl......
    ...l..ll......
    `,
    HOPPER_COLORS,
  ),
];

const WEASEL_COLORS = { b: '#a8683a', w: '#f0e4cc', k: '#1e1a18', t: '#2a2018', n: '#d89a90' };

export const WEASEL: readonly Sprite[] = [
  pic(
    `
    ..........bb.
    tbbbbbbbbbbkn
    .wwwwwwwwwbb.
    b..b.....b..b
    `,
    WEASEL_COLORS,
  ),
  pic(
    `
    ..........bb.
    .bbbbbbbbbbkn
    tbwwwwwwwbbb.
    ..bb.....bb..
    `,
    WEASEL_COLORS,
  ),
  pic(
    `
    ..bb..
    ..bkn.
    ..bbb.
    ..wwb.
    ..wwb.
    .bwwbb
    tb..b.
    t.bb.b
    `,
    WEASEL_COLORS,
  ),
];

const DUCK_COLORS = {
  b: '#9a7448',
  d: '#6a4c2c',
  w: '#f0e8d4',
  o: '#e8902a',
  k: '#1e1a18',
  s: '#4a6a9a',
};

export const DUCK: readonly Sprite[] = [
  pic(
    `
    ......bb.
    .....bbkoo
    ....bbb..
    d.bbbbbb.
    ddbbsswbb
    .bbbbbbb.
    ..o..o...
    `,
    DUCK_COLORS,
  ),
  pic(
    `
    ......bb.
    .....bbkoo
    ....bbb..
    d.bbbbbb.
    ddbbsswbb
    .bbbbbbb.
    ...o.o...
    `,
    DUCK_COLORS,
  ),
];

export const DUCKLING: readonly Sprite[] = [
  pic(
    `
    ..yk
    yyyyo
    .o.o
    `,
    { y: '#f2d450', k: '#1e1a18', o: '#e8902a' },
  ),
  pic(
    `
    ..yk
    yyyyo
    ..o.
    `,
    { y: '#f2d450', k: '#1e1a18', o: '#e8902a' },
  ),
];

const TORTOISE_COLORS = { s: '#7a8a44', d: '#4e5a2a', b: '#a89868', g: '#8a9a58', k: '#1e1a18' };

export const TORTOISE: readonly Sprite[] = [
  pic(
    `
    ...ssssss...
    ..sdsddsds..
    .sdsdsdsdsgg
    .bbbbbbbbbgk
    ..gg....gg..
    `,
    TORTOISE_COLORS,
  ),
  pic(
    `
    ...ssssss...
    ..sdsddsds..
    .sdsdsdsdsgg
    .bbbbbbbbbgk
    .gg......gg.
    `,
    TORTOISE_COLORS,
  ),
  pic(
    `
    ...ssssss...
    ..sdsddsds..
    .sdsdsdsdss.
    .bbbbbbbbbb.
    ..bb....bb..
    `,
    TORTOISE_COLORS,
  ),
];

export const BALL: readonly Sprite[] = [
  pic(
    `
    .rrr.
    wwrrr
    wrrrr
    rrrrr
    .rrr.
    `,
    { r: '#d8402e', w: '#f4eee0' },
  ),
  pic(
    `
    .wwr.
    rwwrr
    rrrrr
    rrrrr
    .rrr.
    `,
    { r: '#d8402e', w: '#f4eee0' },
  ),
  pic(
    `
    .rrr.
    rrrww
    rrrrw
    rrrrr
    .rrr.
    `,
    { r: '#d8402e', w: '#f4eee0' },
  ),
  pic(
    `
    .rrr.
    rrrrr
    rrrrr
    rwwrr
    .wwr.
    `,
    { r: '#d8402e', w: '#f4eee0' },
  ),
];
