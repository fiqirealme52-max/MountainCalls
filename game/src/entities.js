// entities.js — the player and the three enemy kinds, plus combat.
// One job: who fights, how they move, and how hard they hit.
// Enemy behaviours differ on purpose — that is the tactical heart:
//   wolf     'w' fast and weak, hunts in packs, surrounds, fears the torch
//   thrower  'r' keeps its distance and throws rocks from range
//   brute    'B' slow and strong, hits hard up close
//   beast    'M' the quest beast (only in the target region, beast quest)

var ENEMY_DEFS = {
  wolf:    { ch: 'w', name: 'Wolf',        hp: 6,  dmg: [1, 3], speed: 2, ranged: false },
  thrower: { ch: 'r', name: 'Rock-thrower', hp: 5, dmg: [1, 2], speed: 1, ranged: true },
  brute:   { ch: 'B', name: 'Brute',       hp: 16, dmg: [3, 6], speed: 0, ranged: false },
  beast:   { ch: 'M', name: 'Beast',       hp: 24, dmg: [3, 7], speed: 1, ranged: false },
};

function makeEnemy(type, x, y, rng) {
  var def = ENEMY_DEFS[type];
  var e = {
    type: type, ch: def.ch, name: def.name,
    x: x, y: y, hp: def.hp, maxHp: def.hp,
    dmg: def.dmg, speed: def.speed, ranged: def.ranged,
    cooldown: 0, // throwers rest a turn between throws
    moveTick: 0, // brutes move every other turn
  };
  return e;
}

function makePlayer() {
  return {
    ch: '@', x: 23, y: 12,
    hp: 30, maxHp: 30,
    attack: [2, 5],
    region: 1,
    gear: [],       // ids: torch, rope, cloak, picks, ward
    items: [],      // consumables: {id, name}
    kills: 0,
    turns: 0,
    hasRelic: false,
  };
}

function hasGear(player, id) {
  return player.gear.indexOf(id) >= 0;
}

// Place the starting enemies for every region (called once per run).
function populateEnemies(world, rng) {
  for (var i = 0; i < world.regions.length; i++) {
    var region = world.regions[i];
    var count = 2 + rng.int(0, 2) + (region.id >= 7 ? 2 : 0);
    for (var j = 0; j < count; j++) {
      var p = freeFloor(region, rng);
      var type;
      var roll = rng.next();
      if (region.danger === 'dark') type = roll < 0.6 ? 'wolf' : 'thrower';
      else if (region.id <= 3) type = roll < 0.5 ? 'wolf' : 'thrower';
      else if (region.id <= 6) type = roll < 0.4 ? 'thrower' : roll < 0.7 ? 'wolf' : 'brute';
      else type = roll < 0.35 ? 'brute' : roll < 0.65 ? 'thrower' : 'wolf';
      region.enemies.push(makeEnemy(type, p.x, p.y, rng));
    }
    // The quest beast waits in the target region.
    if (world.quest.type === 'beast' && region.id === world.quest.target) {
      var bp = freeFloor(region, rng);
      region.enemies.push(makeEnemy('beast', bp.x, bp.y, rng));
    }
  }
}

// --- combat ---------------------------------------------------------------

function playerAttack(game, enemy) {
  var rng = game.world.rng;
  var dmg = rollDie(rng, 4) + 1; // 2..5
  enemy.hp -= dmg;
  game.log('You hit the ' + enemy.name + ' for ' + dmg + '.');
  if (enemy.hp <= 0) {
    game.log('The ' + enemy.name + ' dies.');
    game.player.kills++;
    if (enemy.type === 'beast') {
      game.quest.progress = true;
      game.quest.done = true;
      game.state = 'won';
      game.endReason = 'You drove out ' + game.quest.relicName + '. The pass is safe.';
    }
    return true;
  }
  return false;
}

function enemyAttack(game, enemy) {
  var rng = game.world.rng;
  var dmg = rollDie(rng, enemy.dmg[1] - enemy.dmg[0] + 1) + enemy.dmg[0] - 1;
  // Wolves in the dark hit harder when you have no torch.
  var region = regionById(game.world, game.player.region);
  if (enemy.type === 'wolf' && region.danger === 'dark' && !hasGear(game.player, 'torch')) dmg += 2;
  game.player.hp -= dmg;
  game.log('The ' + enemy.name + ' hits you for ' + dmg + '.');
  if (game.player.hp <= 0) {
    game.player.hp = 0;
    game.state = 'dead';
    game.endReason = 'Slain by a ' + enemy.name + ' in ' + region.name + '.';
  }
}

// --- enemy AI: one step per enemy, after the player's turn ----------------

function enemiesAct(game) {
  var region = regionById(game.world, game.player.region);
  var player = game.player;
  var torch = hasGear(player, 'torch');
  for (var i = region.enemies.length - 1; i >= 0; i--) {
    var e = region.enemies[i];
    if (e.hp <= 0) { region.enemies.splice(i, 1); continue; }
    var d = manhattan(e.x, e.y, player.x, player.y);
    // Brutes are slow: they move every other turn.
    if (e.type === 'brute') {
      e.moveTick++;
      if (e.moveTick % 2 === 1) {
        if (d === 1) enemyAttack(game, e);
        continue;
      }
    }
    if (e.type === 'wolf') {
      // Wolves fear the torch: they will not close within 2 tiles of a torch-bearer.
      if (torch && d <= 2) {
        stepAway(game, region, e);
        continue;
      }
      // Fast: wolves may move twice, circling to surround.
      var moves = e.speed;
      for (var m = 0; m < moves && game.state === 'play'; m++) {
        if (manhattan(e.x, e.y, player.x, player.y) === 1) { enemyAttack(game, e); break; }
        stepToward(game, region, e, true);
      }
    } else if (e.type === 'thrower') {
      if (d === 1) {
        // Cornered throwers usually flee — but a panicked one sometimes
        // freezes, and that is the opening to strike. (A thrower that
        // always fled could never be caught in open ground.)
        if (game.world.rng.chance(0.5)) stepAway(game, region, e);
      } else if (d <= 5 && hasLineOfSight(region, e.x, e.y, player.x, player.y)) {
        if (e.cooldown > 0) { e.cooldown--; }
        else {
          e.cooldown = 1;
          var rng = game.world.rng;
          var dmg = rollDie(rng, 2);
          player.hp -= dmg;
          game.log('The Rock-thrower hurls a stone for ' + dmg + '.');
          if (player.hp <= 0) {
            player.hp = 0;
            game.state = 'dead';
            game.endReason = 'Stoned by a Rock-thrower in ' + region.name + '.';
          }
        }
      } else {
        stepToward(game, region, e, false);
      }
    } else {
      // Brute and beast: walk straight at the player.
      if (d === 1) enemyAttack(game, e);
      else stepToward(game, region, e, false);
    }
    if (game.state !== 'play') return;
  }
}

function stepToward(game, region, e, flank) {
  // Move one tile closer to the player; wolves sometimes sidestep to flank.
  var dx = Math.sign(game.player.x - e.x);
  var dy = Math.sign(game.player.y - e.y);
  var options = [];
  if (dx !== 0) options.push([e.x + dx, e.y]);
  if (dy !== 0) options.push([e.x, e.y + dy]);
  if (flank && game.world.rng.chance(0.35)) {
    // Sidestep: a lateral move that still closes the ring around the player.
    if (dx !== 0) options.push([e.x, e.y + (game.world.rng.chance(0.5) ? 1 : -1)]);
    else options.push([e.x + (game.world.rng.chance(0.5) ? 1 : -1), e.y]);
  }
  for (var i = 0; i < options.length; i++) {
    var nx = options[i][0], ny = options[i][1];
    if (canEnemyStand(game, region, nx, ny)) { e.x = nx; e.y = ny; return; }
  }
}

function stepAway(game, region, e) {
  var dx = Math.sign(e.x - game.player.x);
  var dy = Math.sign(e.y - game.player.y);
  var options = [];
  if (dx !== 0) options.push([e.x + dx, e.y]);
  if (dy !== 0) options.push([e.x, e.y + dy]);
  if (dx !== 0 && dy !== 0) options.push([e.x + dx, e.y + dy]);
  for (var i = 0; i < options.length; i++) {
    var nx = options[i][0], ny = options[i][1];
    if (canEnemyStand(game, region, nx, ny)) { e.x = nx; e.y = ny; return; }
  }
}

function canEnemyStand(game, region, x, y) {
  if (x < 1 || x >= MAP_W - 1 || y < 1 || y >= MAP_H - 1) return false;
  var t = region.grid[y][x];
  if (t === '#' || t === '>' || t === 'I') return false;
  if (t === '~' && !hasGear(game.player, 'rope')) return false;
  if (x === game.player.x && y === game.player.y) return false;
  for (var i = 0; i < region.enemies.length; i++) {
    if (region.enemies[i].x === x && region.enemies[i].y === y) return false;
  }
  return true;
}

function hasLineOfSight(region, x0, y0, x1, y1) {
  // Bresenham: a rock or wall between thrower and player blocks the throw.
  var dx = Math.abs(x1 - x0), dy = Math.abs(y1 - y0);
  var sx = x0 < x1 ? 1 : -1, sy = y0 < y1 ? 1 : -1;
  var err = dx - dy, x = x0, y = y0;
  while (!(x === x1 && y === y1)) {
    var e2 = 2 * err;
    if (e2 > -dy) { err -= dy; x += sx; }
    if (e2 < dx) { err += dx; y += sy; }
    if (x === x1 && y === y1) break;
    var t = region.grid[y][x];
    if (t === '#' || t === 'I') return false;
  }
  return true;
}
