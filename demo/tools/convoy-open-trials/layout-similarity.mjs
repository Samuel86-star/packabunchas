// Compare geometry alone: title, budget, car labels, board margins and unused rails
// do not distinguish two authored puzzles. Rotations and reflections are isometries.
import {pathToFileURL} from "node:url";
import {resolve} from "node:path";
import {simulate} from "../../../godot/source/starport-convoy/model.js";

const vectors = {N:[0,-1], E:[1,0], S:[0,1], W:[-1,0]};
function transform(x, y, orientation) {
  if (orientation & 4) x = -x;
  for (let i = 0; i < (orientation & 3); i++) [x,y] = [-y,x];
  return [x,y];
}
const orientations = Array.from({length:8}, (_, i) => i);

export function mouthKey(level) {
  return orientations.map(orientation => {
    const rows = Object.entries(level.junctions).map(([cell, mouth]) => {
      const [x,y] = transform(...cell.split(",").map(Number), orientation);
      const port = name => transform(...vectors[name], orientation).join(",");
      return {x,y, ports:mouth.inputs.map(port).sort().join("/") + ">" + port(mouth.output)};
    });
    const left = Math.min(...rows.map(j => j.x)), top = Math.min(...rows.map(j => j.y));
    return rows.map(j => [j.x-left, j.y-top, j.ports].join(":")).sort().join("|");
  }).sort()[0];
}

// Double the coordinates so each unit edge is represented by its integer midpoint.
// Odd/even coordinates retain the horizontal/vertical distinction under translation.
export function routeEdges(level) {
  const run = simulate(level, level.hintTracks);
  if (run.status !== "success") throw new Error("Missing successful witness in " + level.localId);
  const edges = new Map();
  for (let tick = 1; tick < run.frames.length; tick++) {
    const before = run.frames[tick-1].boats;
    for (const [i, boat] of run.frames[tick].boats.entries()) {
      const prev = before[i];
      if (prev.x === boat.x && prev.y === boat.y) continue;
      const midpoint = [prev.x + boat.x, prev.y + boat.y];
      edges.set(midpoint.join(","), midpoint);
    }
  }
  return [...edges.values()];
}

export function overlap(a, b) {
  let best = 0;
  for (const orientation of orientations) {
    const offsets = new Map();
    for (const [x,y] of a) {
      const [px,py] = transform(x,y,orientation);
      for (const [qx,qy] of b) {
        const dx = qx - px, dy = qy - py;
        if ((dx & 1) || (dy & 1)) continue;
        const key = dx + "," + dy, same = (offsets.get(key) ?? 0) + 1;
        offsets.set(key,same);
        best = Math.max(best,same);
      }
    }
  }
  return {intersection:best, union:a.length+b.length-best, ratio:best/(a.length+b.length-best)};
}

export function compareCampaign(levels, retired) {
  const additions = new Set([33,37,38,39,40,41,42]);
  // This regression checks the original C33/C37–C42 release against its
  // contemporary prior boards. Later stop chapters have their own joint-
  // facility comparison and must not become retroactive mouth-only inputs.
  const reference = [...levels.filter(l => l.id <= 42 && !additions.has(l.id)), retired];
  const describe = l => ({level:l, edges:routeEdges(l), mouths:mouthKey(l)});
  const prior = reference.map(describe), result = [];
  for (const level of levels.filter(l => additions.has(l.id))) {
    const candidate = describe(level);
    const matches = prior.map(old => ({
      level:old.level.localId + (old.level === retired ? " (r2)" : ""),
      sameMouths:old.mouths === candidate.mouths, ...overlap(old.edges,candidate.edges),
    })).sort((a,b) => b.ratio - a.ratio);
    result.push({level:level.localId, sameMouths:matches.filter(m => m.sameMouths).map(m => m.level), closest:matches[0]});
    prior.push(candidate);
  }
  return result;
}

// Keep the stop's orientation and position relative to every directed merge.
// Cars, titles, margins and the witness route do not affect this skeleton.
export function facilityKey(level) {
  return orientations.map(orientation => {
    const port = name => transform(...vectors[name], orientation).join(",");
    const rows = Object.entries(level.junctions || {}).map(([cell, mouth]) => {
      const [x,y] = transform(...cell.split(",").map(Number), orientation);
      return {x,y, type:"junction", ports:mouth.inputs.map(port).sort().join("/") + ">" + port(mouth.output)};
    });
    for (const [cell, mask] of Object.entries(level.stops || {})) {
      const [x,y] = transform(...cell.split(",").map(Number), orientation);
      const ports = Object.keys(vectors).filter((_,i) => mask & (1 << i)).map(port).sort().join("/");
      rows.push({x,y,type:"stop",ports});
    }
    if (!rows.length) return "";
    const left = Math.min(...rows.map(j => j.x)), top = Math.min(...rows.map(j => j.y));
    return rows.map(j => [j.type,j.x-left,j.y-top,j.ports].join(":")).sort().join("|");
  }).sort()[0];
}

export function compareStopCampaign(levels) {
  const prior = levels.filter(l => l.id < 43).map(level => ({level, skeleton:facilityKey(level)}));
  return levels.filter(l => l.id >= 43 && l.id <= 60).map(level => {
    const skeleton = facilityKey(level);
    const matches = prior.filter(p => p.skeleton === skeleton).map(p => p.level.localId);
    prior.push({level, skeleton});
    return {level:level.localId, skeleton, sameFacilities:matches};
  });
}


if (process.argv[1] && pathToFileURL(resolve(process.argv[1])).href === import.meta.url) {
  const {LEVELS} = await import("../../../godot/source/starport-convoy/levels.js");
  const result=compareStopCampaign(LEVELS);
  console.log(JSON.stringify({scope:"C43–C60 versus C01–C42 and preceding additions; directed junctions plus stops, D4 and translation invariant", comparisons:result},null,2));
  if(result.length!==18 || result.some(r=>r.sameFacilities.length)) process.exitCode=1;
}
