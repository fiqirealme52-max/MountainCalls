// main.js — bootstrap, state machine, and ?seed= / ?shot= staging.
// One job: build a run, wire input to render, and stage the four
// screenshot scenes from the game's own code paths.

var game = null;
var canvas = null;

function newGame(seed) {
  var quest = makeQuest(seed);
  var world = buildWorld(seed, quest);
  populateEnemies(world, world.rng);
  var g = {
    world: world,
    quest: quest,
    player: makePlayer(),
    state: 'title',
    messages: [],
    visitedCount: 0,
    showInventory: false,
    endReason: '',
  };
  g.log = function (msg) {
    g.messages.push(msg);
    if (g.messages.length > 40) g.messages.shift();
  };
  // The first region is visited at the start of the run.
  var first = regionById(world, 1);
  first.visited = true;
  g.visitedCount = 1;
  g.log('You stand at the foot of the pass. ' + quest.clue);
  g.log('Find gear (!), supplies (+ %), and the gates (>) to climb.');
  return g;
}

function startRun(g) {
  g.state = 'play';
  g.log('The climb begins. Region 1 — ' + regionById(g.world, 1).name + '.');
  renderCurrent(g);
}

function restartRun(g) {
  var seed = g.world.seed;
  var fresh = newGame(seed);
  fresh.state = 'play';
  window.__mountain.game = fresh;
  game = fresh;
  fresh.log('A new climb begins under the same seed.');
  renderCurrent(fresh);
}

function renderCurrent(g) {
  drawGame(canvas, g || game);
  exposeDebug(g || game);
}

function exposeDebug(g) {
  window.__mountain = {
    seed: g.world.seed,
    region: g.player.region,
    regionName: regionById(g.world, g.player.region).name,
    hp: g.player.hp,
    maxHp: g.player.maxHp,
    quest: g.quest.type,
    questDone: g.quest.done,
    questProgress: g.quest.progress,
    target: g.quest.target,
    turns: g.player.turns,
    kills: g.player.kills,
    gear: g.player.gear.slice(),
    state: g.state,
    gameOver: g.state === 'dead' || g.state === 'won',
    visited: g.visitedCount,
    messages: g.messages.slice(-5),
    game: g,
  };
}

// --- screenshot staging ---------------------------------------------------
// Each scene is built from the real game code: a real run, real regions,
// real enemies, real mutation, real end screen. No fake pictures.

function stageShot(shot, seed) {
  var g = newGame(seed);
  window.__mountain = { game: g };
  game = g;
  if (shot === 'start') {
    // Title screen with the seed, quest and clue on it.
    g.state = 'title';
  } else if (shot === 'play') {
    stageEncounter(g);
  } else if (shot === 'return') {
    stageReturn(g);
  } else if (shot === 'end') {
    stageEnd(g);
  }
  renderCurrent(g);
  return g;
}

// play: a mid-run ordinary encounter with a real tactical choice — two
// wolves closing in, a rock-thrower at range, a choke point nearby, and
// the torch already in hand so the choice (hold the choke / kite / fight)
// is the player's, not the game's.
function stageEncounter(g) {
  g.state = 'play';
  var region = regionById(g.world, 3);
  g.player.region = 3;
  region.visited = true;
  g.visitedCount = 3;
  g.player.x = 22;
  g.player.y = 12;
  g.player.hp = 24;
  g.player.turns = 87;
  g.player.kills = 5;
  g.player.gear = ['torch', 'rope'];
  g.player.items = [{ id: 'potion', name: 'Healing Potion' }];
  region.enemies = [];
  region.enemies.push(makeEnemy('wolf', 19, 11, g.world.rng));
  region.enemies.push(makeEnemy('wolf', 25, 13, g.world.rng));
  region.enemies.push(makeEnemy('thrower', 30, 10, g.world.rng));
  region.enemies.push(makeEnemy('brute', 34, 16, g.world.rng));
  g.messages = [];
  g.log('Two wolves close in from the left — a Rock-thrower pelts you from the ridge.');
  g.log('Your TORCH keeps the wolves at bay. Fall back to the rocks and fight one at a time,');
  g.log('or close on the thrower before its stones find you. The choice is yours.');
}

function stageReturn(g) {
  g.state = 'play';
  var region = regionById(g.world, 4);
  g.player.region = 4;
  region.visited = true;
  g.visitedCount = 5;
  g.player.hp = 21;
  g.player.turns = 164;
  g.player.kills = 11;
  g.player.gear = ['torch', 'rope', 'cloak'];
  g.player.items = [{ id: 'food', name: 'Trail Rations' }];
  g.player.hasRelic = true;
  g.quest.progress = true;
  // Walk back in through the west gate: the real mutation runs.
  var changes = mutateRegion(g.world, region, 'w');
  g.player.x = 3;
  g.player.y = 12;
  region.enemies = [];
  region.enemies.push(makeEnemy('wolf', 10, 8, g.world.rng));
  region.enemies.push(makeEnemy('thrower', 16, 15, g.world.rng));
  g.messages = [];
  g.log('You turn back down the pass, ' + g.quest.relicName + ' in your pack.');
  if (changes) g.log('THE PASS HAS CHANGED: ' + changes.join('; ') + '!');
  g.log('The old corridor is buried. Find the new way down.');
}

function stageEnd(g) {
  g.state = 'won';
  g.player.region = 1;
  g.player.hp = 17;
  g.player.turns = 212;
  g.player.kills = 14;
  g.player.gear = ['torch', 'rope', 'cloak', 'picks', 'ward'];
  g.player.hasRelic = true;
  g.quest.done = true;
  g.quest.progress = true;
  g.visitedCount = 7;
  g.endReason = 'You lay ' + g.quest.relicName + ' on the shrine. The mountain is quiet.';
}

// --- boot -----------------------------------------------------------------

function boot() {
  canvas = document.getElementById('game');
  setupCanvas(canvas);
  var params = new URLSearchParams(window.location.search);
  var seedParam = params.get('seed');
  var seed = seedParam !== null && seedParam !== '' ? seedParam : String(Math.floor(Math.random() * 900000) + 100);
  var shot = params.get('shot');
  if (shot) {
    stageShot(shot, seed);
  } else {
    game = newGame(seed);
    window.__mountain = { game: game };
    renderCurrent(game);
  }
  document.addEventListener('keydown', function (ev) {
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', ' '].indexOf(ev.key) >= 0) ev.preventDefault();
    handleKey(game, ev.key);
  });
}

document.addEventListener('DOMContentLoaded', boot);
