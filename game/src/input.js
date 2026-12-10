// input.js — keyboard turns. One job: turn keypresses into game actions.
// One keypress = one turn; enemies move after the player acts.

var KEY_DIRS = {
  ArrowUp: [0, -1], ArrowDown: [0, 1], ArrowLeft: [-1, 0], ArrowRight: [1, 0],
  w: [0, -1], s: [0, 1], a: [-1, 0], d: [1, 0],
  W: [0, -1], S: [0, 1], A: [-1, 0], D: [1, 0],
  k: [0, -1], j: [0, 1], h: [-1, 0], l: [1, 0],
  K: [0, -1], J: [0, 1], H: [-1, 0], L: [1, 0],
};

function handleKey(game, key) {
  if (game.state === 'title') {
    if (key === 'Enter' || key === ' ') startRun(game);
    return;
  }
  if (game.state === 'dead' || game.state === 'won') {
    if (key === 'r' || key === 'R' || key === 'Enter') restartRun(game);
    return;
  }
  if (game.showInventory) {
    game.showInventory = false;
    var n = parseInt(key, 10);
    if (!isNaN(n) && n >= 1) {
      useItem(game, n - 1);
      endPlayerTurn(game);
    }
    renderCurrent(game);
    return;
  }
  var dir = KEY_DIRS[key];
  if (dir) {
    movePlayer(game, dir[0], dir[1]);
    return;
  }
  if (key === '.' || key === ' ') {
    game.log('You wait, listening to the mountain.');
    endPlayerTurn(game);
    return;
  }
  if (key === 'g' || key === 'G') {
    pickUp(game);
    endPlayerTurn(game);
    return;
  }
  if (key === 'i' || key === 'I') {
    game.showInventory = true;
    renderCurrent(game);
    return;
  }
  if (key === 'u' || key === 'U') {
    useBestConsumable(game);
    endPlayerTurn(game);
    return;
  }
}

function movePlayer(game, dx, dy) {
  var player = game.player;
  var region = regionById(game.world, player.region);
  var nx = player.x + dx;
  var ny = player.y + dy;
  // Bump an enemy: attack instead of moving.
  for (var i = 0; i < region.enemies.length; i++) {
    var e = region.enemies[i];
    if (e.x === nx && e.y === ny) {
      playerAttack(game, e);
      if (e.hp <= 0) region.enemies.splice(i, 1);
      endPlayerTurn(game);
      return;
    }
  }
  var step = canStep(game, region, nx, ny);
  if (!step.ok) {
    if (step.why) game.log(step.why);
    renderCurrent(game);
    return; // blocked: no turn spent
  }
  if (step.breakIce) {
    region.grid[ny][nx] = '.';
    region.iceWall = null;
    game.log('Your picks bite the blue ice — it shatters. The far gate is open.');
  }
  player.x = nx;
  player.y = ny;
  if (step.gate) {
    var gate = gateForTile(region, nx, ny);
    if (gate) {
      enterRegion(game, gate.to, gate);
      return; // entering a region ends the turn inside enterRegion
    }
  }
  if (step.cursed) game.log('Cursed ground chills you...');
  endPlayerTurn(game);
}

function gateForTile(region, x, y) {
  var sides = Object.keys(region.gates);
  for (var i = 0; i < sides.length; i++) {
    var g = region.gates[sides[i]];
    if (g.x === x && g.y === y) return { to: g.to, side: sides[i], gate: g };
  }
  return null;
}

function enterRegion(game, toId, fromGate) {
  var player = game.player;
  var fromRegion = regionById(game.world, player.region);
  var region = regionById(game.world, toId);
  var wasVisited = region.visited;
  // Arrive at the matching gate in the new region.
  var entrySide = oppositeSide(fromGate.side);
  var gate = region.gates[entrySide];
  if (gate) {
    player.x = gate.x;
    player.y = gate.y;
    // Step one tile inside so the player is not standing on the gate —
    // but only onto open floor, never onto an ice wall or rock.
    var dx = gate.x === 0 ? 1 : gate.x === MAP_W - 1 ? -1 : 0;
    var dy = gate.y === 0 ? 1 : gate.y === MAP_H - 1 ? -1 : 0;
    var inside = region.grid[gate.y + dy] ? region.grid[gate.y + dy][gate.x + dx] : '#';
    if (inside === '.' || inside === '*' || inside === ',') {
      player.x += dx;
      player.y += dy;
    }
  } else {
    player.x = 23;
    player.y = 12;
  }
  player.region = toId;
  if (!region.visited) {
    region.visited = true;
    game.visitedCount++;
    game.log('You enter Region ' + region.id + ' — ' + region.name + '.');
    if (region.danger !== 'none') game.log('Danger here: ' + (DANGER_TEXT[region.danger] || ''));
  } else {
    game.log('You return to Region ' + region.id + ' — ' + region.name + '.');
  }
  // THE PASS CHANGES: a visited region mutates when re-entered after
  // the quest has progressed.
  if (wasVisited && game.quest.progress && !region.mutated) {
    var changes = mutateRegion(game.world, region, entrySide);
    if (changes && changes.length > 0) {
      game.log('THE PASS HAS CHANGED: ' + changes.join('; ') + '!');
    }
  }
  endPlayerTurn(game);
}

function oppositeSide(side) {
  return side === 'n' ? 's' : side === 's' ? 'n' : side === 'e' ? 'w' : 'e';
}

function endPlayerTurn(game) {
  if (game.state !== 'play') { renderCurrent(game); return; }
  game.player.turns++;
  regionHazards(game);
  if (game.state !== 'play') { renderCurrent(game); return; }
  checkShrine(game);
  if (game.state !== 'play') { renderCurrent(game); return; }
  enemiesAct(game);
  renderCurrent(game);
}

// Standing on a shrine completes quests that end there.
function checkShrine(game) {
  var region = regionById(game.world, game.player.region);
  if (!region.shrine) return;
  if (game.player.x !== region.shrine.x || game.player.y !== region.shrine.y) return;
  if (game.quest.type === 'curse' && game.player.region === game.quest.target && hasGear(game.player, 'ward')) {
    game.quest.progress = true;
    game.quest.done = true;
    game.state = 'won';
    game.endReason = 'The Ward Charm flares — the curse on ' + region.name + ' breaks.';
  } else if (game.quest.type === 'relic' && game.player.hasRelic && game.player.region === 1) {
    game.quest.done = true;
    game.state = 'won';
    game.endReason = 'You lay ' + game.quest.relicName + ' on the shrine. The mountain is quiet.';
  }
}
