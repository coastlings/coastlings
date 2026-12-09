import type { DayTime } from '../model/day-time.ts';
import type { FixtureName } from '../model/fixtures.ts';
import type { Point } from '../model/geometry.ts';
import type { Happening, Play, Where } from '../model/happening.ts';
import { pointAlong } from '../model/happening.ts';
import type { FixturePlacement, Scene } from '../scene/types.ts';
import { isClear, terrainOf } from './terrain.ts';

/**
Weltereignisse: kleine Begebenheiten, die mit den Agenten nichts zu tun haben —
Gänse ziehen vorbei, ein Fisch springt, nachts fällt eine Sternschnuppe. Es läuft
immer höchstens eines, danach ist eine Weile Ruhe. Hier stehen nur Katalog und
Ablauf; gezeichnet wird in `art/happenings`.
*/

type WhenCode = 'T' | 'A' | 'N' | 'TA' | 'AN' | 'TAN';

const WHEN: Readonly<Record<WhenCode, readonly DayTime[]>> = {
  T: ['tag'],
  A: ['abend'],
  N: ['nacht'],
  TA: ['tag', 'abend'],
  AN: ['abend', 'nacht'],
  TAN: ['tag', 'abend', 'nacht'],
};

type Row = readonly [id: string, where: Where, when: WhenCode, seconds: number, title: string];

const ROWS: readonly Row[] = [
  ['geese-v', 'sky', 'TA', 36, 'Gänse ziehen in Keilformation vorbei'],
  ['swallows', 'sky', 'TA', 18, 'Schwalben jagen im Zickzack durch die Luft'],
  ['cranes', 'sky', 'TA', 34, 'Zwei Kraniche ziehen mit langen Hälsen vorbei'],
  ['buzzard-circle', 'sky', 'T', 30, 'Ein Bussard zieht weite Kreise'],
  ['starling-murmuration', 'sky', 'A', 28, 'Ein Starenschwarm wogt am Abendhimmel'],
  ['bats', 'sky', 'AN', 20, 'Fledermäuse flattern in der Dämmerung'],
  ['owl-flight', 'sky', 'N', 18, 'Eine Eule gleitet lautlos vorbei'],
  ['crows-home', 'sky', 'A', 26, 'Krähen fliegen heim zu ihren Schlafbäumen'],
  ['lark', 'sky', 'T', 18, 'Eine Lerche steigt flatternd in die Höhe'],
  ['kestrel-hover', 'sky', 'T', 18, 'Ein Turmfalke steht rüttelnd in der Luft'],
  ['duck-line', 'sky', 'TA', 20, 'Wildenten fliegen in einer Reihe vorbei'],
  ['heron-flight', 'sky', 'TA', 26, 'Ein Reiher fliegt mit eingezogenem Hals vorbei'],
  ['swans-flight', 'sky', 'T', 30, 'Zwei Schwäne fliegen nebeneinander vorbei'],
  ['hot-air-balloon', 'sky', 'TA', 55, 'Ein Heißluftballon schwebt vorbei'],
  ['lost-balloon', 'sky', 'TA', 26, 'Ein verlorener Kinderballon steigt auf'],
  ['runaway-kite', 'sky', 'T', 26, 'Ein losgerissener Drachen tanzt davon'],
  ['airship', 'sky', 'TA', 55, 'Ein Luftschiff zieht gemächlich vorbei'],
  ['banner-plane', 'sky', 'T', 30, 'Ein kleines Flugzeug zieht ein Band hinter sich'],
  ['contrail', 'sky', 'TA', 40, 'Ein Flugzeug malt einen Kondensstreifen'],
  ['sailplane', 'sky', 'T', 40, 'Ein Segelflugzeug gleitet lautlos dahin'],
  ['sky-lanterns', 'sky', 'AN', 34, 'Himmelslaternen steigen in die Nacht'],
  ['night-plane', 'sky', 'N', 34, 'Ein Flugzeug zieht mit stillen Lichtern vorbei'],
  ['satellite', 'sky', 'N', 28, 'Ein Satellit wandert als Lichtpunkt über den Himmel'],
  ['shooting-star', 'sky', 'N', 5, 'Eine Sternschnuppe zieht vorbei'],
  ['firework', 'sky', 'N', 16, 'Ein fernes Feuerwerk blüht auf'],
  ['paper-plane', 'everywhere', 'TA', 12, 'Ein Papierflieger segelt über die Wiese'],
  ['shower-rainbow', 'everywhere', 'T', 40, 'Ein kurzer Schauer, danach ein Regenbogen'],
  ['leaf-gust', 'everywhere', 'TAN', 9, 'Ein Windstoß wirbelt Blätter auf'],
  ['dandelion-seeds', 'everywhere', 'T', 22, 'Pusteblumensamen schweben vorbei'],
  ['soap-bubbles', 'everywhere', 'TA', 18, 'Seifenblasen treiben vorbei'],
  ['ground-fog', 'everywhere', 'AN', 40, 'Nebelschwaden ziehen über die Wiese'],
  ['sunbeams', 'sky', 'T', 30, 'Sonnenstrahlen fächern durch die Wolken'],
  ['moon-halo', 'sky', 'N', 30, 'Ein Hof legt sich um den Mond'],
  ['aurora', 'sky', 'N', 40, 'Ein Polarlicht wabert am Himmel'],
  ['moon-cloud', 'sky', 'N', 30, 'Eine Wolke zieht vor dem Mond vorbei'],
  ['big-dipper', 'sky', 'N', 24, 'Der Große Wagen tritt hervor'],
  ['steamer', 'sea', 'TA', 60, 'Ein Dampfer mit Rauchfahne zieht am Horizont vorbei'],
  ['dolphins', 'sea', 'TA', 20, 'Delfine springen in Bögen aus dem Wasser'],
  ['whale-spout', 'sea', 'T', 18, 'Ein Wal bläst in der Ferne eine Fontäne'],
  ['seal-peek', 'sea', 'TA', 24, 'Eine Robbe streckt neugierig den Kopf heraus'],
  ['rowing-boat', 'sea', 'TA', 50, 'Ein Ruderboot zieht übers Wasser'],
  ['fishing-cutter', 'sea', 'T', 55, 'Ein Kutter kommt heim, Möwen im Schlepp'],
  ['lantern-boat', 'sea', 'AN', 50, 'Ein Boot mit Laterne gleitet durch die Nacht'],
  ['fog-bank', 'sea', 'TA', 45, 'Eine Nebelbank treibt übers Wasser'],
  ['kayak', 'sea', 'T', 40, 'Ein Kajak paddelt vorbei'],
  ['windsurfer', 'sea', 'T', 28, 'Ein Windsurfer gleitet vorbei'],
  ['tall-ship', 'sea', 'TA', 70, 'Ein Großsegler mit drei Masten am Horizont'],
  ['cormorant', 'sea', 'T', 20, 'Ein Kormoran taucht ab und wieder auf'],
  ['gull-landing', 'sea', 'TA', 26, 'Eine Möwe landet auf dem Wasser und schaukelt'],
  ['ferry', 'sea', 'AN', 60, 'Eine Fähre mit hellen Fenstern zieht vorbei'],
  ['fish-shoal', 'sea', 'TA', 20, 'Ein Fischschwarm kräuselt das Wasser'],
  ['message-bottle', 'sea', 'TAN', 50, 'Eine Flaschenpost treibt vorbei'],
  ['sea-glow', 'sea', 'N', 30, 'Meeresleuchten glimmt in den Wellen'],
  ['gannet-plunge', 'sea', 'T', 12, 'Ein Basstölpel stößt ins Meer'],
  ['fish-jump', 'pond', 'TA', 10, 'Ein Fisch springt, Ringe bleiben zurück'],
  ['duck-family', 'pond', 'TA', 45, 'Eine Entenfamilie schwimmt über den Teich'],
  ['swan-glide', 'pond', 'TA', 45, 'Ein Schwan gleitet über den Teich'],
  ['dragonflies', 'pond', 'T', 22, 'Libellen schwirren über dem Teich'],
  ['paper-boat', 'pond', 'TAN', 40, 'Ein Papierschiffchen treibt über den Teich'],
  ['coot', 'pond', 'TA', 35, 'Ein Blässhuhn nickt beim Schwimmen'],
  ['otter', 'pond', 'AN', 24, 'Ein Otter taucht auf und wieder ab'],
  ['croaking-frog', 'pond', 'AN', 16, 'Ein Frosch quakt auf einem Seerosenblatt'],
  ['gnat-dance', 'pond', 'A', 18, 'Mücken tanzen über dem Wasser'],
  ['grass-snake', 'pond', 'T', 30, 'Eine Ringelnatter schlängelt durchs Wasser'],
  ['beaver', 'pond', 'A', 35, 'Ein Biber schwimmt mit einem Zweig vorbei'],
  ['heron-landing', 'shore', 'TA', 30, 'Ein Reiher landet am Ufer und wartet'],
  ['frog-leap', 'shore', 'TA', 8, 'Ein Frosch springt vom Ufer ins Wasser'],
  ['kingfisher', 'shore', 'T', 12, 'Ein Eisvogel schießt ins Wasser'],
  ['wagtail', 'shore', 'T', 18, 'Eine Bachstelze wippt am Ufer'],
  ['rabbit-hop', 'ground', 'TA', 20, 'Ein Hase hoppelt über die Wiese'],
  ['hedgehog', 'ground', 'AN', 30, 'Ein Igel trippelt durchs Gras'],
  ['cat-stroll', 'ground', 'TAN', 28, 'Eine Katze streift durchs Gras'],
  ['pheasant', 'ground', 'T', 26, 'Ein Fasan stolziert vorbei'],
  ['mole', 'ground', 'TA', 18, 'Ein Maulwurf wirft einen Hügel auf'],
  ['snail', 'ground', 'TA', 40, 'Eine Schnecke kriecht durchs Gras'],
  ['magpie', 'ground', 'T', 18, 'Eine Elster hüpft und pickt'],
  ['badger', 'ground', 'N', 26, 'Ein Dachs schnüffelt durch die Nacht'],
  ['mouse', 'ground', 'AN', 10, 'Eine Maus huscht durchs Gras'],
  ['blackbird-worm', 'ground', 'T', 16, 'Eine Amsel zieht einen Wurm aus dem Boden'],
  ['squirrel-nut', 'ground', 'T', 20, 'Ein Eichhörnchen vergräbt eine Nuss'],
  ['dung-beetle', 'ground', 'T', 30, 'Ein Käfer rollt eine Kugel vor sich her'],
  ['toad', 'ground', 'AN', 34, 'Eine Kröte wandert gemächlich'],
  ['pony', 'ground', 'T', 30, 'Ein Pony trottet über die Wiese'],
  ['firefly-dance', 'ground', 'AN', 24, 'Glühwürmchen tanzen einen Reigen'],
  ['fox', 'edge', 'AN', 28, 'Ein Fuchs schnürt am Rand der Wiese entlang'],
  ['deer', 'edge', 'TAN', 34, 'Ein Reh tritt hervor und äst'],
  ['boar-family', 'edge', 'AN', 30, 'Eine Bache führt ihre Frischlinge aus'],
  ['spiderweb', 'edge', 'AN', 30, 'Ein Spinnennetz glitzert im Tau'],
  ['squirrel-climb', 'tree', 'T', 14, 'Ein Eichhörnchen flitzt den Stamm hinauf'],
  ['woodpecker', 'tree', 'T', 20, 'Ein Specht klopft am Stamm'],
  ['tree-owl', 'tree', 'N', 30, 'Eine Eule sitzt im Baum und blinzelt'],
  ['nest-feeding', 'tree', 'T', 24, 'Ein Vogel füttert seine Jungen im Nest'],
  ['robin-song', 'tree', 'TA', 20, 'Ein Rotkehlchen singt auf einem Ast'],
  ['hanging-bat', 'tree', 'N', 26, 'Eine Fledermaus hängt kopfüber am Ast'],
  ['caterpillar', 'tree', 'T', 24, 'Eine Raupe seilt sich an einem Faden ab'],
  ['stork-chimney', 'roof', 'T', 30, 'Ein Storch klappert auf dem Schornstein'],
  ['roof-cat', 'roof', 'TA', 30, 'Eine Katze sonnt sich auf dem Dach'],
  ['smoke-rings', 'roof', 'TAN', 18, 'Der Schornstein pustet Rauchkringel'],
  ['roof-pigeons', 'roof', 'T', 26, 'Tauben trippeln über den Dachfirst'],
  ['lamp-moths', 'lamp', 'AN', 24, 'Nachtfalter umschwirren die Laterne'],
  ['postman-bike', 'edge', 'T', 20, 'Die Postbotin radelt mit ihrer Tasche vorbei'],
  ['jogger', 'edge', 'TA', 18, 'Ein Jogger trabt am Zaun entlang'],
  ['dog-walker', 'edge', 'TAN', 26, 'Jemand führt einen Hund an der Leine aus'],
  ['grandpa-cane', 'edge', 'TA', 34, 'Ein alter Herr geht am Stock spazieren'],
  ['kid-kite', 'edge', 'T', 20, 'Ein Kind rennt mit einem Drachen am Zaun entlang'],
  ['ice-cream-cart', 'edge', 'T', 30, 'Ein Eiswagen wird gemächlich vorbeigeschoben'],
  ['birdwatcher', 'edge', 'T', 30, 'Eine Vogelkundlerin bleibt mit dem Fernglas stehen'],
  ['painter-easel', 'edge', 'TA', 26, 'Eine Malerin trägt ihre Staffelei vorbei'],
  ['lamplighter', 'edge', 'A', 26, 'Ein Laternenanzünder zieht mit seiner Stange vorbei'],
  ['night-watchman', 'edge', 'N', 30, 'Ein Nachtwächter geht mit Laterne seine Runde'],
  ['couple-stroll', 'edge', 'TA', 30, 'Ein Paar schlendert Hand in Hand vorbei'],
  ['shepherd-sheep', 'edge', 'T', 40, 'Eine Schäferin treibt ein paar Schafe vorbei'],
  ['stroller', 'edge', 'TA', 28, 'Jemand schiebt einen Kinderwagen vorbei'],
  ['hiker', 'edge', 'T', 26, 'Eine Wanderin mit großem Rucksack zieht vorbei'],
  ['mushroom-picker', 'edge', 'TA', 30, 'Ein Pilzsammler sucht mit seinem Korb am Waldrand'],
  ['swimmer', 'sea', 'T', 30, 'Eine Schwimmerin zieht ihre Bahnen'],
  ['sailing-dinghy', 'sea', 'TA', 40, 'Eine kleine Jolle kreuzt im Wind'],
  ['regatta', 'sea', 'T', 50, 'Drei Segelboote liefern sich eine Regatta'],
  ['paddleboard', 'sea', 'T', 34, 'Jemand steht auf einem Paddelbrett'],
  ['canoe-pond', 'pond', 'TA', 30, 'Zwei paddeln im Kanu über den Teich'],
  ['angler-shore', 'shore', 'TAN', 40, 'Ein Angler wirft am Ufer seine Leine aus'],
  ['toy-sailboat', 'pond', 'T', 30, 'Ein Spielzeugsegelboot treibt über den Teich'],
  ['pedal-boat', 'pond', 'T', 40, 'Ein Tretboot in Schwanenform dreht eine Runde'],
  ['night-fisher', 'sea', 'N', 50, 'Ein Fischerboot lockt mit seiner Lampe die Fische'],
  ['submarine-periscope', 'sea', 'TA', 20, 'Ein Sehrohr taucht auf und schaut sich um'],
  ['seaplane', 'sea', 'TA', 30, 'Ein Wasserflugzeug setzt auf dem Wasser auf'],
  ['container-ship', 'sea', 'TAN', 70, 'Ein Containerschiff schiebt sich am Horizont vorbei'],
  ['rescue-boat', 'sea', 'T', 30, 'Ein Seenotkreuzer fährt eine Übungsrunde'],
  ['owl-hunt', 'everywhere', 'AN', 14, 'Eine Eule streicht tief über die Wiese und jagt'],
  ['barn-owl-roof', 'roof', 'AN', 30, 'Eine Schleiereule sitzt auf dem Dach und dreht den Kopf'],
  ['owl-lamp', 'lamp', 'N', 26, 'Eine Eule landet auf der Laterne und schaut sich um'],
  ['eagle', 'sky', 'T', 30, 'Ein Seeadler kreist hoch oben'],
  ['gull-squabble', 'sky', 'T', 20, 'Zwei Möwen streiten sich um einen Fisch'],
  ['stork-flight', 'sky', 'T', 30, 'Ein Storch segelt mit langen Beinen vorbei'],
  ['swifts', 'sky', 'TA', 16, 'Mauersegler jagen kreischend um die Wette'],
  ['budgies', 'sky', 'T', 20, 'Ausgebüxte Wellensittiche flattern bunt vorbei'],
  ['hang-glider', 'sky', 'T', 36, 'Ein Drachenflieger zieht seine Bahn'],
  ['helicopter', 'sky', 'T', 26, 'Ein Hubschrauber knattert in der Ferne vorbei'],
  ['skydivers', 'sky', 'T', 34, 'Fallschirmspringer schweben an bunten Schirmen herab'],
  ['biplane-loop', 'sky', 'T', 24, 'Ein Doppeldecker fliegt einen Looping'],
  ['rocket-launch', 'sky', 'N', 20, 'Weit weg steigt eine Rakete mit Lichtschweif auf'],
  ['witch-moon', 'sky', 'N', 14, 'Eine Hexe auf dem Besen kreuzt den Nachthimmel'],
  ['ufo', 'sky', 'N', 16, 'Ein kleines Ufo schwebt vorbei und ist schnell wieder weg'],
  ['comet', 'sky', 'N', 30, 'Ein Komet mit langem Schweif steht am Himmel'],
  ['chicken-run', 'ground', 'T', 24, 'Ein ausgebüxtes Huhn rennt gackernd über die Wiese'],
  ['goose-waddle', 'ground', 'T', 22, 'Eine Gans watschelt empört schnatternd vorbei'],
  ['hare-boxing', 'ground', 'T', 20, 'Zwei Hasen boxen miteinander'],
  ['lost-sheep', 'ground', 'T', 30, 'Ein entlaufenes Schaf trottet blökend vorbei'],
  ['goat', 'ground', 'T', 26, 'Eine Ziege meckert und knabbert am Gras'],
  ['ladybird', 'ground', 'T', 20, 'Ein Marienkäfer krabbelt einen Halm hinauf'],
  ['ant-trail', 'ground', 'T', 30, 'Eine Ameisenstraße trägt Krümel davon'],
  ['butterfly-pair', 'everywhere', 'T', 20, 'Zwei Zitronenfalter tanzen umeinander'],
  ['bumblebee', 'ground', 'T', 16, 'Eine Hummel brummt von Blüte zu Blüte'],
  ['grasshopper', 'ground', 'T', 14, 'Eine Heuschrecke springt in weiten Sätzen'],
  ['weasel', 'ground', 'TA', 16, 'Ein Wiesel flitzt durchs Gras und macht Männchen'],
  ['duck-walk', 'ground', 'TA', 26, 'Eine Ente watschelt mit ihren Küken über die Wiese'],
  ['tortoise', 'ground', 'T', 50, 'Eine Schildkröte wandert sehr, sehr langsam'],
  ['stray-ball', 'ground', 'TA', 12, 'Ein Ball kullert über die Wiese'],
  ['cat-eyes', 'ground', 'N', 16, 'Zwei Katzenaugen leuchten im Dunkeln auf'],
  ['turtle-sun', 'shore', 'T', 30, 'Eine Schildkröte sonnt sich am Ufer'],
  ['water-strider', 'pond', 'T', 20, 'Wasserläufer flitzen über die Oberfläche'],
  ['goose-pond', 'pond', 'TA', 40, 'Zwei Graugänse schwimmen über den Teich'],
  ['grebe-dance', 'pond', 'T', 26, 'Zwei Haubentaucher tanzen ihren Balztanz'],
  ['lily-bloom', 'pond', 'T', 24, 'Eine Seerose öffnet ihre Blüte'],
  ['newt', 'shore', 'TA', 20, 'Ein Molch kriecht ans Ufer'],
  ['muskrat', 'pond', 'AN', 26, 'Eine Bisamratte zieht eine Furche durchs Wasser'],
  ['rain-rings', 'pond', 'TA', 20, 'Ein paar Tropfen malen Ringe auf den Teich'],
  ['egret', 'shore', 'T', 28, 'Ein Silberreiher stakst durchs Flachwasser'],
  ['dabbling-duck', 'pond', 'TA', 24, 'Eine Ente gründelt, nur der Bürzel schaut heraus'],
  ['frog-chorus', 'pond', 'N', 20, 'Ein Froschkonzert, überall blinzeln Augen'],
  ['moon-reflection', 'pond', 'N', 30, 'Der Mond spiegelt sich zitternd im Teich'],
  ['leaf-sailor', 'pond', 'T', 30, 'Ein Marienkäfer segelt auf einem Blatt'],
  ['squirrel-chase', 'tree', 'T', 18, 'Zwei Eichhörnchen jagen sich um den Stamm'],
  ['jay-acorn', 'tree', 'T', 18, 'Ein Eichelhäher versteckt eine Eichel'],
  ['cuckoo', 'tree', 'T', 18, 'Ein Kuckuck ruft aus dem Baum'],
  ['apple-fall', 'tree', 'TA', 10, 'Ein Apfel fällt vom Baum und kullert davon'],
  ['cat-in-tree', 'tree', 'TA', 30, 'Eine Katze sitzt im Baum und traut sich nicht herunter'],
  ['dormouse', 'tree', 'N', 24, 'Ein Siebenschläfer lugt aus einem Astloch'],
  ['kite-in-tree', 'tree', 'T', 26, 'Ein Drachen hat sich in der Krone verfangen'],
  ['marten-roof', 'roof', 'N', 22, 'Ein Marder huscht über das Dach'],
  ['sparrow-squabble', 'roof', 'T', 22, 'Spatzen zanken sich auf dem Dach'],
  ['jackdaw-chimney', 'roof', 'TA', 20, 'Eine Dohle schaut neugierig in den Schornstein'],
  ['gull-roof', 'roof', 'TA', 24, 'Eine Möwe landet laut auf dem Dach'],
  ['chimney-sweep', 'roof', 'T', 30, 'Ein Schornsteinfeger winkt vom Dach'],
  ['lamp-flicker', 'lamp', 'AN', 12, 'Die Laterne flackert kurz und fängt sich wieder'],
  ['lamp-spider', 'lamp', 'AN', 26, 'Eine Spinne webt ihr Netz an der Laterne'],
  ['lamp-bat', 'lamp', 'N', 16, 'Eine Fledermaus schnappt Falter an der Laterne'],
  ['snow-flurry', 'everywhere', 'AN', 30, 'Ein paar Schneeflocken tanzen herab'],
  ['drizzle', 'everywhere', 'TA', 30, 'Feiner Nieselregen zieht durch'],
  ['double-rainbow', 'sky', 'T', 30, 'Ein doppelter Regenbogen steht am Himmel'],
  ['heat-lightning', 'sky', 'AN', 14, 'Fernes Wetterleuchten am Horizont'],
  ['dust-devil', 'everywhere', 'T', 12, 'Eine kleine Windhose wirbelt Staub auf'],
  ['blossom-petals', 'everywhere', 'T', 22, 'Blütenblätter wehen über die Szene'],
  ['sunset-glow', 'sky', 'A', 30, 'Die Wolken glühen rosa im Abendrot'],
  ['meteor-shower', 'sky', 'N', 20, 'Ein Schauer von Sternschnuppen'],
  ['milky-way', 'sky', 'N', 34, 'Die Milchstraße schimmert auf'],
  ['pollen-glitter', 'everywhere', 'T', 20, 'Pollen glitzern im Sonnenlicht'],
  ['confetti', 'everywhere', 'TA', 14, 'Konfetti weht von einem fernen Fest herüber'],
  ['will-o-wisp', 'everywhere', 'N', 20, 'Ein Irrlicht tanzt über die Wiese'],
  ['feather', 'everywhere', 'TA', 18, 'Eine Feder schaukelt sanft zu Boden'],
];

export const HAPPENINGS: readonly Happening[] = ROWS.map(([id, where, when, seconds, title]) => ({
  id,
  title,
  where,
  when: WHEN[when],
  seconds,
  drawing: id,
}));

export const WHERE_TITLES: Readonly<Record<Where, string>> = {
  sky: 'Himmel',
  sea: 'Meer',
  pond: 'Teich',
  shore: 'Teichufer',
  ground: 'Wiese',
  edge: 'Zaun oder Waldrand',
  tree: 'Baum',
  roof: 'Dach und Schornstein',
  lamp: 'Laterne',
  everywhere: 'über der ganzen Szene',
};

interface Placement {
  readonly from: Point;
  readonly to: Point;
  readonly at: Point;
}

type Placer = (scene: Scene, random: () => number, direction: 1 | -1) => Placement;

/**
Wie weit über dem Fuß der Stamm frei liegt und wo die Krone sitzt, je Baumart.
*/
const TREE_SHAPES: Partial<
  Record<FixtureName, { readonly trunk: number; readonly crown: number }>
> = {
  tree: { trunk: 30, crown: 66 },
  'fruit-tree': { trunk: 30, crown: 66 },
  poplar: { trunk: 22, crown: 72 },
  birch: { trunk: 40, crown: 64 },
};

function pick<T>(items: readonly T[], random: () => number): T | undefined {
  return items[Math.floor(random() * items.length)];
}

function edges(direction: 1 | -1, near: number, far: number): readonly [number, number] {
  return direction === 1 ? [near, far] : [far, near];
}

function pondShores(scene: Scene): readonly { readonly land: Point; readonly water: Point }[] {
  const pond = scene.pond;
  if (pond === undefined) {
    return [];
  }
  const isInPond = (point: Point): boolean =>
    ((point.x - pond.x) / pond.radiusX) ** 2 + ((point.y - pond.y) / pond.radiusY) ** 2 < 1;
  return scene.places.shore
    .filter((spot) => spot.water !== undefined && isInPond(spot.water))
    .map((spot) => ({ land: { x: spot.x, y: spot.y }, water: spot.water ?? spot }));
}

function trees(scene: Scene): readonly FixturePlacement[] {
  return scene.fixtures.filter(
    (placement) =>
      TREE_SHAPES[placement.fixture] !== undefined && placement.x >= 40 && placement.x <= 600,
  );
}

function lanterns(scene: Scene): readonly FixturePlacement[] {
  return scene.fixtures.filter((placement) => placement.fixture === 'lantern');
}

const placeInSky: Placer = (scene, random, direction) => {
  const band = scene.cloudBand;
  const y = band.top + 6 + random() * (band.bottom + 20 - band.top);
  const [left, right] = edges(direction, -40, 680);
  return {
    from: { x: left, y },
    to: { x: right, y: y + (random() - 0.5) * 16 },
    at: { x: 70 + random() * 500, y },
  };
};

const placeOnSea: Placer = (scene, random, direction) => {
  const sea = scene.sea ?? { left: 0, right: 640, top: 124, bottom: 168 };
  const y = sea.top + 4 + random() * (sea.bottom - sea.top - 4);
  const [left, right] = edges(direction, sea.left - 40, sea.right + 40);
  const atLeft = Math.max(sea.left, 270);
  return {
    from: { x: left, y },
    to: { x: right, y },
    at: { x: atLeft + random() * (Math.min(sea.right, 600) - atLeft), y },
  };
};

/**
Auf dem Teich bleibt alles in der vorderen Hälfte; dahinter liegt das gemalte Ruderboot.
*/
const placeOnPond: Placer = (scene, random, direction) => {
  const pond = scene.pond ?? { x: 320, y: 300, radiusX: 40, radiusY: 14 };
  const lane = 0.38 + random() * 0.22;
  const y = pond.y + lane * pond.radiusY;
  const half = pond.radiusX * Math.sqrt(1 - lane * lane) * 0.72;
  const [left, right] = edges(direction, pond.x - half, pond.x + half);
  return {
    from: { x: left, y },
    to: { x: right, y },
    at: {
      x: pond.x + (random() - 0.5) * pond.radiusX * 0.8,
      y: pond.y + (0.3 + random() * 0.2) * pond.radiusY,
    },
  };
};

const placeAtShore: Placer = (scene, random) => {
  const shore = pick(pondShores(scene), random) ?? {
    land: { x: 300, y: 300 },
    water: { x: 320, y: 300 },
  };
  return {
    from: shore.land,
    to: shore.water,
    at: { x: (shore.land.x + shore.water.x) / 2, y: (shore.land.y + shore.water.y) / 2 },
  };
};

/**
Halbe Breite, in der ein Baum verdeckt, was hinter ihm liegt.
*/
const TREE_COVER = 40;
const EDGE_WALK = 50;

function isCovered(scene: Scene, left: number, right: number, y: number): boolean {
  return scene.fixtures.some(
    (placement) =>
      TREE_SHAPES[placement.fixture] !== undefined &&
      placement.y > y &&
      placement.x + TREE_COVER > left &&
      placement.x - TREE_COVER < right,
  );
}

/**
Steht dicht davor ein Baum, verschwindet am Boden alles hinter seiner Krone.
*/
function isBehindTree(scene: Scene, from: Point, to: Point): boolean {
  const y = Math.max(from.y, to.y);
  return scene.fixtures.some(
    (placement) =>
      TREE_SHAPES[placement.fixture] !== undefined &&
      placement.y > y &&
      placement.y - y < 110 &&
      placement.x + 30 > Math.min(from.x, to.x) &&
      placement.x - 30 < Math.max(from.x, to.x),
  );
}

const placeOnGround: Placer = (scene, random, direction) => {
  const terrain = terrainOf(scene);
  let from = { x: 300, y: 300 };
  let to = { x: 340, y: 300 };
  // Ein paar Versuche für einen Weg, der an Brunnen, Bank und Beet vorbeiführt und nicht hinter einem Baum liegt.
  for (let attempt = 0; attempt < 40; attempt += 1) {
    const area = pick(scene.strolls, random) ?? { left: 300, right: 340, top: 300, bottom: 310 };
    const width = area.right - area.left;
    const [start, end] = edges(
      direction,
      area.left + random() * width * 0.2,
      area.right - random() * width * 0.2,
    );
    const height = area.bottom - area.top;
    from = { x: start, y: area.top + random() * height };
    to = { x: end, y: area.top + random() * height };
    if (isClear(terrain, from, to) && !isBehindTree(scene, from, to)) {
      break;
    }
  }
  return { from, to, at: { x: (from.x + to.x) / 2, y: (from.y + to.y) / 2 } };
};

const placeAtEdge: Placer = (scene, random, direction) => {
  const walks = scene.places.fence.map((spot) => ({
    spot,
    end: Math.min(620, Math.max(20, spot.x + direction * EDGE_WALK)),
  }));
  const open = walks.filter(
    ({ spot, end }) => !isCovered(scene, Math.min(spot.x, end), Math.max(spot.x, end), spot.y),
  );
  const walk = pick(open.length > 0 ? open : walks, random);
  const from = { x: walk?.spot.x ?? 320, y: walk?.spot.y ?? 200 };
  return { from, to: { x: walk?.end ?? 370, y: from.y }, at: from };
};

const placeInTree: Placer = (scene, random) => {
  const tree = pick(trees(scene), random);
  const shape = (tree && TREE_SHAPES[tree.fixture]) ?? { trunk: 30, crown: 66 };
  const base = { x: tree?.x ?? 320, y: tree?.y ?? 260 };
  return {
    from: base,
    to: { x: base.x, y: base.y - shape.trunk },
    at: { x: base.x, y: base.y - shape.crown },
  };
};

const placeOnRoof: Placer = (scene, random) => {
  const chimney = pick(scene.chimneys, random) ?? { x: 320, y: 180 };
  return { from: chimney, to: chimney, at: chimney };
};

/**
Der Kopf der Laterne sitzt so hoch über ihrem Fuß.
*/
const LANTERN_HEIGHT = 30;

const placeAtLamp: Placer = (scene, random) => {
  const lantern = pick(lanterns(scene), random) ?? { x: 320, y: 250 };
  const head = { x: lantern.x, y: lantern.y - LANTERN_HEIGHT };
  return { from: head, to: { x: lantern.x, y: lantern.y }, at: head };
};

const placeEverywhere: Placer = (_scene, random, direction) => {
  const y = 190 + random() * 110;
  const [left, right] = edges(direction, -30, 670);
  return {
    from: { x: left, y },
    to: { x: right, y: y + (random() - 0.5) * 60 },
    at: { x: 120 + random() * 400, y },
  };
};

const PLACES: Readonly<
  Record<Where, { readonly isAvailable: (scene: Scene) => boolean; readonly place: Placer }>
> = {
  sky: { isAvailable: () => true, place: placeInSky },
  sea: { isAvailable: (scene) => scene.sea !== undefined, place: placeOnSea },
  pond: { isAvailable: (scene) => scene.pond !== undefined, place: placeOnPond },
  shore: { isAvailable: (scene) => pondShores(scene).length > 0, place: placeAtShore },
  ground: { isAvailable: (scene) => scene.strolls.length > 0, place: placeOnGround },
  edge: { isAvailable: (scene) => scene.places.fence.length > 0, place: placeAtEdge },
  tree: { isAvailable: (scene) => trees(scene).length > 0, place: placeInTree },
  roof: { isAvailable: (scene) => scene.chimneys.length > 0, place: placeOnRoof },
  lamp: { isAvailable: (scene) => lanterns(scene).length > 0, place: placeAtLamp },
  everywhere: { isAvailable: () => true, place: placeEverywhere },
};

/**
Was nur aufs Meer gehört und auf einem See nichts verloren hat.
*/
const SALT_WATER_ONLY: ReadonlySet<string> = new Set([
  'steamer',
  'dolphins',
  'whale-spout',
  'seal-peek',
  'fishing-cutter',
  'tall-ship',
  'ferry',
  'message-bottle',
  'sea-glow',
  'gannet-plunge',
  'container-ship',
  'submarine-periscope',
  'rescue-boat',
]);

export function canHappen(happening: Happening, scene: Scene, dayTime: DayTime): boolean {
  const isMisplaced = scene.isLake === true && SALT_WATER_ONLY.has(happening.id);
  return (
    !isMisplaced && happening.when.includes(dayTime) && PLACES[happening.where].isAvailable(scene)
  );
}

export function eligibleHappenings(scene: Scene, dayTime: DayTime): readonly Happening[] {
  return HAPPENINGS.filter((happening) => canHappen(happening, scene, dayTime));
}

export function findHappening(id: string): Happening | undefined {
  return HAPPENINGS.find((happening) => happening.id === id);
}

/**
Würfelt Ort, Richtung und Eigenheiten eines Durchgangs aus; der Fortschritt beginnt bei 0.
*/
export function createPlay(happening: Happening, scene: Scene, random: () => number): Play {
  const direction = random() < 0.5 ? 1 : -1;
  const placement = PLACES[happening.where].place(scene, random, direction);
  return { happening, progress: 0, elapsed: 0, direction, variant: random(), ...placement };
}

export function playAt(play: Play, progress: number): Play {
  const clamped = Math.min(1, Math.max(0, progress));
  return { ...play, progress: clamped, elapsed: clamped * play.happening.seconds };
}

/**
Wo das Ereignis in der Tiefe liegt: Dinge am Baum oder an der Laterne liegen vor ihrem Ding.
*/
export function depthOf(play: Play): number {
  const where = play.happening.where;
  const y =
    where === 'tree' || where === 'lamp'
      ? Math.max(play.from.y, play.to.y)
      : pointAlong(play, play.progress).y;
  return y + 0.3;
}

/**
Wo es gerade etwas zu sehen gibt; Wetter und Licht über der ganzen Szene haben keinen solchen Ort.
*/
export function focusOf(play: Play): Point | undefined {
  const where = play.happening.where;
  if (where === 'everywhere') {
    return undefined;
  }
  return where === 'tree' || where === 'lamp' || where === 'roof'
    ? play.at
    : pointAlong(play, play.progress);
}

const PAUSE_SECONDS = 6;
const PAUSE_SPREAD = 14;
/**
Ein Ereignis kommt erst wieder, wenn drei Viertel der übrigen passenden dran waren.
*/
const MEMORY_SHARE = 0.75;

interface Running {
  play: Play;
  elapsed: number;
}

/**
Spielt ein Weltereignis nach dem anderen ab, mit Pausen dazwischen. Die Zeit
kommt von außen über `step`, wie bei der Truppe und dem Hund.
*/
export class WorldLife {
  readonly #random: () => number;
  readonly #shown: string[] = [];
  #scene: Scene;
  #dayTime: DayTime;
  #running: Running | null = null;
  #pause: number;

  constructor(scene: Scene, dayTime: DayTime, random: () => number) {
    this.#scene = scene;
    this.#dayTime = dayTime;
    this.#random = random;
    this.#pause = this.#nextPause();
  }

  #nextPause(): number {
    return PAUSE_SECONDS + this.#random() * PAUSE_SPREAD;
  }

  #begin(): void {
    const eligible = eligibleHappenings(this.#scene, this.#dayTime);
    const remembered = Math.floor(eligible.length * MEMORY_SHARE);
    const recent = new Set(remembered > 0 ? this.#shown.slice(-remembered) : []);
    const happening = pick(
      eligible.filter((candidate) => !recent.has(candidate.id)),
      this.#random,
    );
    if (happening === undefined) {
      this.#pause = this.#nextPause();
      return;
    }
    this.#shown.push(happening.id);
    if (this.#shown.length > HAPPENINGS.length) {
      this.#shown.shift();
    }
    this.#running = { play: createPlay(happening, this.#scene, this.#random), elapsed: 0 };
  }

  #end(): void {
    this.#running = null;
    this.#pause = this.#nextPause();
  }

  /**
  Das laufende Ereignis samt Fortschritt; `null` in der Pause.
  */
  get current(): Play | null {
    const running = this.#running;
    return running === null
      ? null
      : playAt(running.play, running.elapsed / running.play.happening.seconds);
  }

  step(deltaSeconds: number): void {
    const running = this.#running;
    if (running !== null) {
      running.elapsed += deltaSeconds;
      if (running.elapsed >= running.play.happening.seconds) {
        this.#end();
      }
      return;
    }
    this.#pause -= deltaSeconds;
    if (this.#pause <= 0) {
      this.#begin();
    }
  }

  /**
  Nach einem Wechsel des Schauplatzes bekommt ein weiterhin passendes Ereignis neue Orte, sonst endet es.
  */
  setScene(scene: Scene): void {
    this.#scene = scene;
    const running = this.#running;
    if (running === null) {
      return;
    }
    if (!canHappen(running.play.happening, scene, this.#dayTime)) {
      this.#end();
      return;
    }
    running.play = createPlay(running.play.happening, scene, this.#random);
  }

  setDayTime(dayTime: DayTime): void {
    this.#dayTime = dayTime;
    const running = this.#running;
    if (running !== null && !canHappen(running.play.happening, this.#scene, dayTime)) {
      this.#end();
    }
  }
}
