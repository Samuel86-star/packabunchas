// Every completed simple route points to the same one-port exit. A later
// route can first touch the existing tree only at a directed junction: a new
// branch anywhere else would need a third port (a second port at the exit).
// Beyond that first contact its suffix is forced. In ship order, this gives
// one construction for every connected layout stripped of unused decoration.
import { DIRS } from "../../../godot/source/starport-convoy/model.js";

const steps = [["N",0,-1,"S"], ["E",1,0,"W"], ["S",0,1,"N"], ["W",-1,0,"E"]];

export function visitBudgetLayouts(level, visit, { maxNodes = 8_000_000, maxMilliseconds = 180_000 } = {}) {
  const expires = Date.now() + maxMilliseconds;
  const { w, h, ships } = level;
  const area = w * h;
  const index = (x, y) => y * w + x;
  const coords = Array.from({length: area}, (_, n) => [n % w, Math.floor(n / w)]);
  const readCell = key => index(...key.split(",").map(Number));
  const free = new Uint8Array(area), blocked = new Uint8Array(area);
  const masks = new Uint8Array(area).fill(15), outputs = new Uint8Array(area);
  const starts = ships.map(s => index(s.x, s.y));
  const goal = index(level.exit.x, level.exit.y);
  for (const p of level.blocks || []) blocked[index(...p)] = 1;
  for (const [key, mask] of Object.entries({...level.fixed, ...level.stops})) {
    const n = readCell(key); free[n] = 1; masks[n] = mask;
  }
  for (const [key, junction] of Object.entries(level.junctions)) {
    const n = readCell(key);
    free[n] = 1;
    outputs[n] = DIRS[junction.output];
    masks[n] = junction.inputs.reduce((mask, input) => mask | DIRS[input], outputs[n]);
  }
  const adjacent = coords.map(([x,y], n) => steps.flatMap(([dir,dx,dy,back]) => {
    const nx = x + dx, ny = y + dy, q = index(nx,ny);
    if (nx < 0 || nx >= w || ny < 0 || ny >= h || blocked[q] || starts.includes(q)) return [];
    if (!(masks[n] & DIRS[dir]) || !(masks[q] & DIRS[back])) return [];
    if (outputs[n] && outputs[n] !== DIRS[dir] || outputs[q] === DIRS[back]) return [];
    return [q];
  }));
  const ceiling = level.budget ?? area;
  const suffix = Array(area).fill(null);
  const routes = [];
  let nodes = 0, layouts = 0;
  function addShip(i, cost) {
    if (i === starts.length) {
      layouts++;
      visit(routes.map(route => route.map(n => coords[n])), cost);
      return;
    }
    // Every later ship must pay for its own previously inaccessible start.
    const available = ceiling - starts.slice(i + 1).filter(n => !free[n]).length;
    const seen = new Uint8Array(area), prefix = [];
    function extend(n, running) {
      if (++nodes > maxNodes) throw Error(`${level.localId || "board"}: full-budget proof exceeded ${maxNodes} nodes`);
      if ((nodes & 4095) === 0 && Date.now() > expires)
        throw Error(`${level.localId || "board"}: full-budget proof exceeded ${maxMilliseconds} ms; no complete receipt`);
      if (seen[n]) return;
      const attached = suffix[n] !== null;
      if (attached && !outputs[n]) return;
      const paid = running + (!attached && !free[n] ? 1 : 0);
      if (paid > available) return;
      if (attached || n === goal) {
        // Only the first ship may establish the exit.
        if (n === goal && i > 0) return;
        const extension = attached ? prefix : [...prefix, n];
        const route = attached ? [...prefix, ...suffix[n]] : extension;
        for (let j = 0; j < extension.length; j++) suffix[extension[j]] = route.slice(j);
        routes.push(route);
        addShip(i + 1, paid);
        routes.pop();
        for (const cell of extension) suffix[cell] = null;
        return;
      }
      seen[n] = 1;
      prefix.push(n);
      for (const q of adjacent[n]) extend(q, paid);
      prefix.pop();
      seen[n] = 0;
    }
    extend(starts[i], cost);
  }
  addShip(0, 0);
  return { nodes, layouts, status: "complete-full-budget", scope: "all connected simple-route trees within published budget" };
}

export function entrySignature(level, paths) {
  return paths.map(path => path.flatMap((p,i) =>
    Object.hasOwn(level.junctions, p.join(",")) ? [`${p}<${path[i-1]}`] : []
  ).join(";")).join("|");
}

// A pair is identified by its members alone. Swapping the two inlet sides
// of the same pair cannot satisfy the C24 pair-reversal proof.
export function firstPair(level, paths) {
  if (level.ships.length !== 3) return null;
  for (const key of Object.keys(level.junctions)) {
    const group = level.ships.filter((_, i) => paths[i].some(p => p.join(",") === key));
    if (group.length === 2) return group.map(s => s.id).sort().join("+");
  }
  return null;
}
