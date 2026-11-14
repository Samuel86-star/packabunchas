const START = {id: 'E', x: 0, y: 12, r: 0};
const COPY = {
  first: '把卡拖到这里',
  five: '对齐两对图案，再接一张',
  six: '再对齐两对，接上最后一张',
  seven: '七张齐了，点「译读星讯」',
  turn: '先选一张卡，再点「转向」。',
};

function tutorialNode(game, session, record) {
  const state = session.state;
  const count = Object.keys(state.poses).length;
  if (game.id === 'signal:02' && !record.seen.includes('turn')) return 'turn';
  if (game.id !== 'signal:01') return null;
  const d = state.poses.D;
  if (count === 4 && !state.poses.E && state.turns.E === 0 && d?.x === 0 && d.y === 9 && d.r === 0 &&
      game.rules.fits(state, 'E', START) && !record.seen.includes('first')) return 'first';
  if (count === 7) return 'seven';
  if (count === 5 || count === 6) {
    const report = game.rules.inspect(state);
    if (report.connected && !report.bad.length) return count === 5 ? 'five' : 'six';
  }
  return null;
}

function tutorialCard(node) {
  return node ? {node, copy: COPY[node], ...(node === 'first' ? {id: 'E', preview: START} : {})} : null;
}

function placementFeedback(game, before, after, action) {
  if (game.id !== 'signal:01' || action.type !== 'place') return null;
  const inspect = game.rules.inspect;
  const involved = edge => edge.a === action.id || edge.b === action.id;
  const prior = inspect(before);
  const report = inspect(after);
  const edges = report.edges.filter(involved);
  const wrong = edges.find(edge => edge.contacts.length !== 2) ?? edges.find(edge => !edge.ok);
  if (wrong && wrong.contacts.length !== 2) {
    return {copy: `这里贴了 ${wrong.contacts.length} 格\n只能贴 2 格`, contacts: wrong.contacts.map(pair => ({...pair, match: false}))};
  }
  if (wrong) return {copy: '这一格图案不同', contacts: wrong.contacts.filter(pair => !pair.match)};
  if (!edges.length || !report.connected && Object.keys(after.poses).length === 5 && prior.connected) {
    return {copy: '还没接上\n拖卡贴上去', id: action.id};
  }
  const fresh = edges.filter(edge => !prior.edges.some(old => old.ok &&
    JSON.stringify(old.contacts) === JSON.stringify(edge.contacts)));
  if (!fresh.length) return null;
  return {copy: '', contacts: fresh.flatMap(edge => edge.contacts), advance: report.connected && !report.bad.length && [5, 6].includes(report.count)};
}

function guidePan(game, state, id, grid, contacts) {
  const p = state.poses[id], {camera, cols, rows} = grid;
  const w = 2 + p.r % 2, h = 3 - p.r % 2;
  const cells = new Set(game.rules.cells(state, id).map(cell => `${cell.x},${cell.y}`));
  const directions = contacts.map(({a, b}) => cells.has(`${a.x},${a.y}`) ? [a.x - b.x, a.y - b.y] : [b.x - a.x, b.y - a.y]);
  // Leave space on the side the player just extended. Never move during touch.
  const left = directions.some(([x]) => x > 0);
  const right = directions.some(([x]) => x < 0);
  const above = directions.some(([, y]) => y > 0);
  const below = directions.some(([, y]) => y < 0);
  const x = left && !right ? Math.max(camera.x, Math.ceil(p.x + w + 3 - cols)) : right && !left ? Math.min(camera.x, p.x - 3) : camera.x;
  const y = Object.keys(state.poses).length === 5 ? camera.y : above && !below ? Math.max(camera.y, Math.ceil(p.y + h + 3 - rows)) : below && !above ? Math.min(camera.y, p.y - 3) : camera.y;
  return {type: 'pan', dx: Math.round(x - camera.x), dy: Math.round(y - camera.y)};
}

module.exports = {tutorialNode, tutorialCard, placementFeedback, guidePan};
