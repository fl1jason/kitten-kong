// Stage data. World is 800 x 700. Everything a designer would want to tweak is here.
//
// plats:   [x1, y1, x2, y2, dir]  dir = which way thrown things travel on a flat girder:
//          1 right, -1 left, 'in' towards the middle, 'out' away from it, 0 keep going.
//          Sloped girders ignore it and roll downhill.
// lifts:   {x, y, w, ax, ay, period, phase}  moves +-ax / +-ay around x, y
// ladders: [x, upper girder index, lower girder index]
// mice:    [x, girder index, optional left limit of the patrol]
// throws:  what Voo grabs, weighted by repetition
// land:    where her throws come down: [xMin, xMax, girder index]
const STAGES = [
  {
    name: 'Girder Scramble', sky: 'night',
    tip: 'Jump the barrels. Swipe the stash.',
    plats: [
      [0, 668, 800, 668, -1],
      [0, 528, 730, 554],
      [70, 436, 800, 410],
      [0, 292, 730, 318],
      [150, 190, 800, 190],
    ],
    ladders: [[680, 1, 0], [110, 2, 1], [470, 2, 1], [680, 3, 2], [330, 3, 2], [290, 4, 3]],
    start: [60, 0], voo: [580, 4], stash: [205, 4], land: [[40, 110, 3]],
    throws: ['barrel', 'barrel', 'barrel', 'barrel', 'tin'], every: 2.35,
    items: [['bone', 400, 1], ['food', 740, 2], ['star', 180, 2], ['bone', 480, 3]],
    crates: [[770, 4]], crane: [22, 3],
  },
  {
    name: 'Pantry Padlock', sky: 'violet',
    tip: 'The stash is locked. Find the key first!',
    plats: [
      [0, 668, 800, 668, -1],
      [0, 552, 330, 552, 1], [410, 552, 800, 552, 1],
      [60, 434, 560, 434, -1], [640, 434, 800, 434, -1],
      [0, 312, 360, 312, 1], [440, 312, 800, 312, -1],
      [150, 190, 800, 190],
    ],
    ladders: [[460, 2, 0], [150, 1, 0], [740, 4, 2], [240, 3, 1], [120, 5, 3], [500, 6, 3], [290, 7, 5]],
    start: [740, 0], voo: [580, 7], stash: [205, 7], land: [[30, 90, 5]],
    throws: ['barrel', 'tin', 'shoe', 'pot', 'barrel'], every: 2.6,
    mice: [[600, 6]],
    items: [['key', 690, 4], ['bone', 50, 1], ['food', 740, 6], ['star', 370, 3], ['bone', 620, 2]],
    crates: [[770, 7]],
  },
  {
    name: 'Crane Yard', sky: 'teal',
    tip: 'Ride the lifts. Cats land on their feet, but not in a pit.',
    plats: [
      [0, 640, 190, 640, 0],
      [350, 540, 430, 540, 0],
      [590, 600, 800, 600, -1],
      [590, 440, 800, 440, -1],
      [590, 320, 800, 320, -1],
      [0, 310, 210, 310, 1],
      [150, 190, 800, 190],
    ],
    lifts: [
      { x: 270, y: 565, w: 78, ax: 0, ay: 70, period: 5, phase: 0 },
      { x: 510, y: 510, w: 78, ax: 0, ay: 85, period: 5.6, phase: 2 },
      { x: 400, y: 325, w: 90, ax: 135, ay: 0, period: 7, phase: 1 },
    ],
    ladders: [[770, 3, 2], [740, 4, 3], [180, 6, 5]],
    start: [50, 0], voo: [590, 6], stash: [275, 6], land: [[40, 120, 5]],
    throws: ['cushion', 'shoe', 'pot', 'cushion'], every: 3.2,
    mice: [[740, 2, 620]],
    items: [['oneup', 660, 2], ['bone', 390, 1], ['food', 640, 4], ['bone', 40, 5]],
    crates: [[770, 6]],
  },
  {
    name: 'Topple the Tower', sky: 'sunset', bolts: true,
    tip: 'Pull all eight bolts and bring Voo down to earth.',
    plats: [
      [0, 668, 800, 668, 0],
      [40, 552, 760, 552, 'in'],
      [80, 434, 720, 434, 'in'],
      [120, 316, 680, 316, 'out'],
      [240, 190, 560, 190],
    ],
    ladders: [[90, 1, 0], [710, 1, 0], [400, 1, 0], [130, 2, 1], [670, 2, 1], [300, 3, 2], [500, 3, 2]],
    start: [50, 0], voo: [400, 4], stash: [400, 4], land: [[160, 210, 3], [590, 640, 3]],
    throws: ['barrel', 'tin', 'pot', 'mouse', 'barrel'], every: 2.9,
    mice: [[600, 1]],
    pull: [[200, 1], [400, 1], [600, 1], [200, 2], [400, 2], [600, 2], [230, 3], [570, 3]],
    items: [['star', 400, 3], ['food', 740, 1], ['food', 100, 2]],
    crates: [],
  },
];

// How each thrown thing behaves. r = hit radius, scale = sprite scale.
const HAZARDS = {
  barrel:  { sprite: 'barrel_roll', scale: .76, r: 12, speed: 108, spin: true, ladder: .3 },
  tin:     { sprite: 'tin', scale: .7, r: 9, speed: 148, ladder: 0 },
  shoe:    { sprite: 'shoe', scale: .62, r: 11, speed: 112, hop: 170, tumble: true },
  cushion: { sprite: 'cushion', scale: .72, r: 14, speed: 82, hop: 350 },
  mouse:   { sprite: 'mouse', scale: .62, r: 10, speed: 98, ladder: .35, face: true },
  pot:     { sprite: 'pot', scale: .72, r: 15 },
};
const PICKUPS = {
  bone:  { score: 200, scale: .6 },
  food:  { score: 500, scale: .66 },
  oneup: { score: 0, scale: .72 },
  star:  { score: 100, scale: .72 },
  key:   { score: 300, scale: .72 },
};
