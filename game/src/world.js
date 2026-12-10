// world.js — the seeded mountain pass of nine connected regions.
// One job: build the pass (rooms, gates, terrain, gear, enemies, items)
// and mutate a visited region when the player comes back through it.

// The pass graph: region -> neighbours (chain with branches).
var GRAPH = {
  1: [2, 3],
  2: [1, 4],
  3: [1, 5],
  4: [2, 6],
  5: [3, 6],
  6: [4, 5, 7],
  7: [6, 8],
  8: [7, 9],
  9: [8],
};

var MAP_W = 46;
var MAP_H = 24;

// Weather that can change when a region mutates.
var WEATHERS = ['Clear', 'Light snow', 'Wind', 'Fog', 'Howling gale', 'Snowstorm'];

function emptyGrid() {
  var g = [];
  for (var y = 0; y < MAP_H; y++) {
    var row = [];
    for (var x = 0; x < MAP_W; x++) row.push('.');
    g.push(row);
  }
  return g;
}

function gateSide(fromId, toId) {
  // Deterministic side for a gate: lower id exits east/south, higher west/north.
  // We place gates on fixed sides per link so both rooms agree.
  var a = Math.min(fromId, toId);
  var b = Math.max(fromId, toId);
  var pair = a + '-' + b;
  var sides = {
    '1-2': ['e', 'w'], '1-3': ['s', 'n'],
    '2-4': ['e', 'w'], '3-5': ['e', 'w'],
    '4-6': ['e', 'w'], '5-6': ['n', 's'],
    '6-7': ['e', 'w'], '7-8': ['e', 'w'], '8-9': ['e', 'w'],
  };
  var s = sides[pair] || ['e', 'w'];
  return fromId === a ? s[0] : s[1];
}

function gatePos(rng, side) {
  if (side === 'e') return { x: MAP_W - 1, y: rng.int(4, MAP_H - 5) };
  if (side === 'w') return { x: 0, y: rng.int(4, MAP_H - 5) };
  if (side === 's') return { x: rng.int(6, MAP_W - 7), y: MAP_H - 1 };
  return { x: rng.int(6, MAP_W - 7), y: 0 };
}

function buildRegion(id, rng, quest) {
  var grid = emptyGrid();
  var danger = REGION_DANGERS[id - 1];
  // Border walls.
  for (var x = 0; x < MAP_W; x++) { grid[0][x] = '#'; grid[MAP_H - 1][x] = '#'; }
  for (var y = 0; y < MAP_H; y++) { grid[y][0] = '#'; grid[y][MAP_W - 1] = '#'; }
  // Scattered rocks (pillars).
  var rocks = rng.int(6, 11);
  for (var i = 0; i < rocks; i++) {
    var rx = rng.int(3, MAP_W - 4);
    var ry = rng.int(3, MAP_H - 4);
    grid[ry][rx] = '#';
    if (rng.chance(0.5)) grid[ry][rx + 1] = '#';
  }
  // Danger terrain.
  if (danger === 'chasm') {
    var cy = rng.int(9, 14);
    for (var cx = 1; cx < MAP_W - 1; cx++) grid[cy][cx] = '~';
    // The chasm has one narrow crossing that needs the rope.
    grid[cy][rng.int(10, MAP_W - 11)] = '.';
  } else if (danger === 'cursed') {
    for (var k = 0; k < 26; k++) {
      grid[rng.int(2, MAP_H - 3)][rng.int(2, MAP_W - 3)] = ',';
    }
  } else if (danger === 'blizzard' || danger === 'dark') {
    for (var s = 0; s < 14; s++) {
      grid[rng.int(2, MAP_H - 3)][rng.int(2, MAP_W - 3)] = '*';
    }
  }
  var region = {
    id: id,
    name: REGION_NAMES[id - 1],
    danger: danger,
    weather: rng.pick(WEATHERS.slice(0, 3)),
    grid: grid,
    gates: {},       // side -> {x, y, to}
    items: [],       // {x, y, kind, id, name}
    enemies: [],     // entity objects (filled by entities.js)
    visited: false,
    mutated: false,
    shrine: null,    // {x, y} when this region holds a shrine
    iceWall: null,   // {x, y} when the ice wall blocks the far gate
  };
  // Gates to neighbours.
  var neighbours = GRAPH[id];
  for (var n = 0; n < neighbours.length; n++) {
    var to = neighbours[n];
    var side = gateSide(id, to);
    var p = gatePos(rng, side);
    // Avoid two gates on the same tile.
    while (grid[p.y][p.x] === '>') p = gatePos(rng, side);
    grid[p.y][p.x] = '>';
    region.gates[side] = { x: p.x, y: p.y, to: to };
  }
  // Ice wall: blocks the onward gate of the ice region until picks break it.
  // The wall sits one tile inside the gate to the deeper region, so the
  // player can still enter — they just cannot pass onward without picks.
  if (danger === 'icewall') {
    var onward = null;
    var gsides = Object.keys(region.gates);
    for (var gi = 0; gi < gsides.length; gi++) {
      var gg = region.gates[gsides[gi]];
      if (!onward || gg.to > onward.to) onward = gg;
    }
    if (onward) {
      var ix = onward.x, iy = onward.y;
      if (onward.x === 0) ix = 1;
      else if (onward.x === MAP_W - 1) ix = MAP_W - 2;
      else if (onward.y === 0) iy = 1;
      else if (onward.y === MAP_H - 1) iy = MAP_H - 2;
      grid[iy][ix] = 'I';
      region.iceWall = { x: ix, y: iy, gate: onward };
    }
  }
  // Shrines: region 1 (relic return) and the quest target (curse quest).
  if (id === 1 || id === quest.target) {
    var sx = rng.int(6, MAP_W - 7);
    var sy = rng.int(4, MAP_H - 5);
    while (grid[sy][sx] !== '.') { sx = rng.int(6, MAP_W - 7); sy = rng.int(4, MAP_H - 5); }
    grid[sy][sx] = 'T';
    region.shrine = { x: sx, y: sy };
  }
  return region;
}

function placeGear(world, rng) {
  // Each danger's gear sits in an earlier region, on the floor.
  var keys = Object.keys(GEAR_FOR_DANGER);
  for (var i = 0; i < keys.length; i++) {
    var def = GEAR_FOR_DANGER[keys[i]];
    var region = world.regions[def.foundIn - 1];
    var p = freeFloor(region, rng);
    region.items.push({ x: p.x, y: p.y, kind: 'gear', id: def.id, name: def.name });
  }
  // Consumables scattered through the pass.
  for (var r = 0; r < world.regions.length; r++) {
    var reg = world.regions[r];
    var count = rng.int(1, 3);
    for (var j = 0; j < count; j++) {
      var q = freeFloor(reg, rng);
      var kind = rng.chance(0.5) ? 'potion' : 'food';
      reg.items.push({ x: q.x, y: q.y, kind: kind, id: kind, name: kind === 'potion' ? 'Healing Potion' : 'Trail Rations' });
    }
  }
  // The relic waits in the target region (relic quest only).
  if (world.quest.type === 'relic') {
    var t = world.regions[world.quest.target - 1];
    var rp = freeFloor(t, rng);
    t.items.push({ x: rp.x, y: rp.y, kind: 'relic', id: 'relic', name: world.quest.relicName });
  }
}

function freeFloor(region, rng) {
  for (var tries = 0; tries < 200; tries++) {
    var x = rng.int(2, MAP_W - 3);
    var y = rng.int(2, MAP_H - 3);
    if (region.grid[y][x] === '.') return { x: x, y: y };
  }
  return { x: 2, y: 2 };
}

function buildWorld(seed, quest) {
  var rng = makeRng(seed);
  var world = { seed: seed, quest: quest, regions: [], rng: rng };
  for (var id = 1; id <= 9; id++) {
    world.regions.push(buildRegion(id, rng, quest));
  }
  placeGear(world, rng);
  return world;
}

function regionById(world, id) {
  return world.regions[id - 1];
}

// --- The pass changes on the way back -------------------------------------
// When the player re-enters a visited region after quest progress, the
// region mutates for real: rockfall blocks the corridor they came in
// through, a new shortcut gate opens on another wall, fresh enemies move
// in, and the weather turns.

function mutateRegion(world, region, entrySide) {
  if (region.mutated) return null;
  var rng = world.rng;
  region.mutated = true;
  var changes = [];
  // 1. Rockfall: block the floor just inside the gate the player entered by.
  var gate = region.gates[entrySide];
  if (gate) {
    var dx = gate.x === 0 ? 1 : gate.x === MAP_W - 1 ? -1 : 0;
    var dy = gate.y === 0 ? 1 : gate.y === MAP_H - 1 ? -1 : 0;
    var blocked = 0;
    for (var k = 1; k <= 3 && blocked < 3; k++) {
      var bx = gate.x + dx * k;
      var by = gate.y + dy * k;
      if (bx > 0 && bx < MAP_W - 1 && by > 0 && by < MAP_H - 1 && region.grid[by][bx] === '.') {
        region.grid[by][bx] = '#';
        blocked++;
      }
    }
    if (blocked > 0) changes.push('rockfall blocks the old corridor');
  }
  // 2. A new shortcut gate opens on a wall that had none.
  var sides = ['n', 's', 'e', 'w'];
  var free = sides.filter(function (s) { return !region.gates[s]; });
  if (free.length > 0) {
    var side = free[rng.int(0, free.length - 1)];
    var p = gatePos(rng, side);
    region.grid[p.y][p.x] = '>';
    // The shortcut leads back toward the start of the pass.
    var to = region.id > 1 ? region.id - 1 : 2;
    region.gates[side] = { x: p.x, y: p.y, to: to, shortcut: true };
    changes.push('a new shortcut opens to Region ' + to);
  }
  // 3. Fresh enemies move in.
  var spawned = spawnReturnEnemies(region, rng);
  if (spawned === 1) changes.push('a new creature moves in');
  else if (spawned > 1) changes.push(spawned + ' new creatures move in');
  // 4. The weather turns.
  var oldWeather = region.weather;
  region.weather = rng.pick(WEATHERS.slice(3));
  if (region.weather !== oldWeather) changes.push('weather turns to ' + region.weather.toLowerCase());
  return changes;
}

function spawnReturnEnemies(region, rng) {
  var count = rng.int(1, 2);
  var spawned = 0;
  for (var i = 0; i < count; i++) {
    var p = freeFloor(region, rng);
    var type = rng.pick(['wolf', 'wolf', 'thrower']);
    var e = makeEnemy(type, p.x, p.y, rng);
    region.enemies.push(e);
    spawned++;
  }
  return spawned;
}
