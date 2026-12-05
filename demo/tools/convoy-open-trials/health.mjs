import { readFile, writeFile } from "node:fs/promises";
import { readFileSync } from "node:fs";
import { createHash } from "node:crypto";
import { pathToFileURL, fileURLToPath } from "node:url";
import { resolve } from "node:path";
import { isDeepStrictEqual } from "node:util";
import {
  DIRS,
  applyStroke,
  simulate,
  validateTracks,
} from "../../../godot/source/starport-convoy/model.js";
import { LEVELS } from "../../../godot/source/starport-convoy/levels.js";

import { visitBudgetLayouts, entrySignature, firstPair } from "./budget-proof.mjs";
import { compareStopCampaign } from "./layout-similarity.mjs";

// Counterexample authoring paths live in the audit fixture, never in the client.
const formalAuditRaw = readFileSync(new URL("../../../godot/tests/fixtures/stage1-convoy.json", import.meta.url), "utf8");
const formalStopTrials = new Map(JSON.parse(formalAuditRaw).levels.map(l => [l.id, l.stopTrials || []]));


export const LIMITS = Object.freeze({
  pathsPerShip: 4000,
  traversalPerShip: 150000,
  combinationNodes: 10000000,
  layouts: 50000,
  wallMilliseconds: 180000,
});
const directions = [
  ["N", 0, -1, "S"],
  ["E", 1, 0, "W"],
  ["S", 0, 1, "N"],
  ["W", -1, 0, "E"],
];
const key = (p) => p.join(",");
const count = (n) => [1, 2, 4, 8].filter((b) => n & b).length;
const signature = (tracks) =>
  Object.keys(tracks)
    .sort()
    .map((k) => `${k}:${tracks[k]}`)
    .join(";");
const fixedKeys = (l) =>
  new Set([...Object.keys(l.fixed || {}), ...Object.keys(l.junctions || {}), ...Object.keys(l.stops || {})]);
const normalize = (l) => ({
  ...l,
  fixed: l.fixed || {},
  initial: l.initial || {},
  blocks: l.blocks || [],
  junctions: l.junctions || {},
  stops: l.stops || {},
});
let deadline = Infinity;
function guard() {
  if (Date.now() > deadline)
    throw Error(
      "Actual runtime guard reached; no completed report written. Increase --seconds explicitly.",
    );
}

// Endpoints cannot be crossed, fixed ports and directed junctions obey model.js.
export function enumerateBounded(
  level,
  ship,
  limits = LIMITS,
  maxEdges = null,
) {
  const l = normalize(level),
    blocked = new Set([
      ...l.blocks.map(key),
      ...l.ships.filter((s) => s.id !== ship.id).map((s) => `${s.x},${s.y}`),
    ]);
  const fixed = { ...l.fixed, ...l.stops };
  for (const [k, j] of Object.entries(l.junctions))
    fixed[k] = [...j.inputs, j.output].reduce((m, d) => m | DIRS[d], 0);
  const goal = key([l.exit.x, l.exit.y]),
    start = [ship.x, ship.y];
  const next = (p, blockedCells = blocked) =>
    key(p) === goal
      ? []
      : directions.flatMap(([d, dx, dy, op]) => {
          const q = [p[0] + dx, p[1] + dy],
            k = key(p),
            nk = key(q);
          if (
            q[0] < 0 ||
            q[1] < 0 ||
            q[0] >= l.w ||
            q[1] >= l.h ||
            blockedCells.has(nk)
          )
            return [];
          if (
            (fixed[k] != null && !(fixed[k] & DIRS[d])) ||
            (fixed[nk] != null && !(fixed[nk] & DIRS[op]))
          )
            return [];
          if (
            (l.junctions[k] && l.junctions[k].output !== d) ||
            (l.junctions[nk] && !l.junctions[nk].inputs.includes(op))
          )
            return [];
          return [q];
        });
  const queue = [start],
    dist = new Map([[key(start), 0]]);
  for (let i = 0; i < queue.length; i++)
    for (const q of next(queue[i]))
      if (!dist.has(key(q))) {
        dist.set(key(q), dist.get(key(queue[i])) + 1);
        queue.push(q);
      }
  const independentMinimum = dist.get(goal) ?? null;
  const requiresJunction = l.ships.length > 1;
  const reachableByAll = Object.keys(l.junctions).filter((junction) =>
    l.ships.every((other) => {
      if (other.id === ship.id) return dist.has(junction);
      const denied = new Set([...l.blocks.map(key), ...l.ships
        .filter((s) => s.id !== other.id).map((s) => `${s.x},${s.y}`)]);
      const pending = [[other.x, other.y]], reached = new Set(pending.map(key));
      for (let i = 0; i < pending.length; i++)
        for (const q of next(pending[i], denied))
          if (!reached.has(key(q))) { reached.add(key(q)); pending.push(q); }
      return reached.has(junction);
    }));
  const routing = {
    rule: requiresJunction ? "common-reachable-directed-junction" : "single-ship-unrestricted",
    alternatives: reachableByAll,
    status: "exact-individual-routed-minimum-joint-topology-unproven",
    meaning: "Minimum over simple routes through a junction reachable by every ship (a necessary condition for the final merge). All such alternative junctions are retained, without author hints. This is a routed lower bound for jointly buildable topologies, not proof of a compatible joint route at that length; degree filtering is performed on combinations.",
  };
  if (independentMinimum == null)
    return { minimum: null, independentMinimum, routing, paths: [], complete: true, visits: 0, cutoff: null };
  let minimum = null, independentPath = null;
  if (requiresJunction && !reachableByAll.length)
    return { minimum, independentMinimum, routing, paths: [], complete: true, visits: 0, cutoff: null };
  const paths = [],
    path = [start],
    seen = new Set([key(start)]);
  let visits = 0,
    cutoff = null;
  // Iterative lengths ensure the deterministic prefix always contains shortest routes first.
  for (
    let length = independentMinimum;
    length <= Math.min(
      l.w * l.h - l.blocks.length - l.ships.length,
      maxEdges ?? (minimum == null ? Infinity : minimum + (limits.maxExtra ?? 4)),
    ) && !cutoff;
    length++
  ) {
    function visit(p) {
      if (cutoff) return;
      if (++visits > limits.traversalPerShip) {
        cutoff = "traversalPerShip";
        return;
      }
      if ((visits & 4095) === 0) guard();
      if (
        path.length -
          1 +
          Math.abs(p[0] - l.exit.x) +
          Math.abs(p[1] - l.exit.y) >
        length
      )
        return;
      if (key(p) === goal) {
        if (path.length - 1 === length) independentPath ??= path.map((q) => [...q]);
        if (path.length - 1 === length &&
            (!requiresJunction || path.some((q) => reachableByAll.includes(key(q))))) {
          minimum ??= length;
          if (limits.exactLengths && !limits.exactLengths.includes(length)) return;
          if (paths.length >= limits.pathsPerShip) {
            cutoff = "pathsPerShip";
            return;
          }
          paths.push(path.map((q) => [...q]));
        }
        return;
      }
      for (const q of next(p))
        if (!seen.has(key(q))) {
          seen.add(key(q));
          path.push(q);
          // Probe compatibility is geometric only; budget is checked independently
          // so a rejected public-budget route can still supply a relaxed control.
          if (!limits.compatibleTracks ||
              !merge({ ...l, budget: null }, limits.compatibleTracks, pathTracks(l, path)).code)
            visit(q);
          path.pop();
          seen.delete(key(q));
          if (cutoff) break;
        }
    }
    visit(start);
  }
  return { minimum, independentMinimum, independentPath, routing: { ...routing,
    status: cutoff && minimum == null ? "uncertain-minimum-search-capped" : routing.status },
    paths, complete: !cutoff, visits, cutoff };
}
function pathTracks(l, path) {
  const fixed = fixedKeys(l),
    tracks = {};
  for (let i = 0; i < path.length; i++) {
    const k = key(path[i]);
    if (fixed.has(k)) continue;
    let m = 0;
    for (const n of [i - 1, i + 1])
      if (n >= 0 && n < path.length) {
        const dx = path[n][0] - path[i][0],
          dy = path[n][1] - path[i][1];
        const d = directions.find(([, x, y]) => x === dx && y === dy);
        if (!d) throw Error("Nonadjacent path");
        m |= DIRS[d[0]];
      }
    if (m) tracks[k] = m;
  }
  return tracks;
}
function merge(l, tracks, candidate) {
  const endpoints = new Set([
      ...l.ships.map((s) => `${s.x},${s.y}`),
      `${l.exit.x},${l.exit.y}`,
    ]),
    merged = { ...tracks };
  for (const [k, m] of Object.entries(candidate)) {
    merged[k] = (merged[k] || 0) | m;
    if (count(merged[k]) > (endpoints.has(k) ? 1 : 2))
      return { code: "degree", cell: k };
  }
  if (l.budget != null && Object.keys(merged).length > l.budget)
    return { code: "budget" };
  return { tracks: merged };
}
export function evaluatePaths(level, paths) {
  const l = normalize(level);
  let tracks = {};
  for (const path of paths) {
    if (!path) return { code: "unreachable", phase: "geometry" };
    const m = merge(l, tracks, pathTracks(l, path));
    if (m.code) return { ...m, phase: "edit" };
    tracks = m.tracks;
  }
  const result = simulate(l, tracks);
  return {
    code: result.error?.code || "success",
    phase: "run",
    tracks,
    result,
  };
}
function brief(e) {
  return {
    code: e.code,
    phase: e.phase,
    tick: e.result?.error?.tick ?? null,
    cells:
      e.result?.error?.cells || (e.cell ? [e.cell.split(",").map(Number)] : []),
    arrivals: e.result?.arrivals || [],
  };
}
function topology(l, path) {
  return path
    .flatMap((p, i) =>
      l.junctions[key(p)]
        ? [`${key(p)}<${i ? key(path[i - 1]) : "start"}`]
        : [],
    )
    .join(";");
}
function conflictShips(l, e) {
  if (!e.result?.error?.attempts) return [];
  const a = e.result.error.attempts;
  if (e.code === "order")
    return a
      .filter((v) => key(v.to) === `${l.exit.x},${l.exit.y}`)
      .map((v) => v.id);
  if (e.code === "collision")
    return a
      .filter((v) =>
        a.some(
          (w) =>
            w.id !== v.id &&
            (key(v.to) === key(w.to) ||
              (key(v.to) === key(w.from) && key(w.to) === key(v.from))),
        ),
      )
      .map((v) => v.id);
  return [];
}
function contradiction(l, e) {
  return JSON.stringify([e.code, conflictShips(l, e).sort()]);
}
// Geometry remains the length-search basis. Ticks include every mandatory wait.
export function routeTiming(level, path) {
  let elapsed = 0;
  const visits = path.map((p, i) => {
    if (i) elapsed += 1 + (Object.hasOwn(level.stops || {}, key(path[i - 1])) ? 1 : 0);
    return {cell: key(p), tick: elapsed};
  });
  return {lengthEdges: path.length - 1, elapsedTicks: elapsed,
    stopCells: visits.filter(v => Object.hasOwn(level.stops || {}, v.cell)).map(v => v.cell), visits};
}

function windows(l, paths, frames = null) {
  const result = {};
  for (const k of [...Object.keys(l.junctions), ...Object.keys(l.stops), `${l.exit.x},${l.exit.y}`]) {
    const visits = paths
      .map((p, i) => ({
        ship: l.ships[i].id,
        tick: frames
          ? frames.find(f => f.boats.some(b => b.id === l.ships[i].id && `${b.x},${b.y}` === k))?.tick ?? -1
          : routeTiming(l, p).visits.find(v => v.cell === k)?.tick ?? -1,
      }))
      .filter((v) => v.tick >= 0)
      .sort((a, b) => a.tick - b.tick);
    const gaps = visits.slice(1).map((v, i) => v.tick - visits[i].tick);
    result[k] = { visits, minimumGap: gaps.length ? Math.min(...gaps) : null };
  }
  return result;
}
function successInfo(l, paths, tracks) {
  const run = simulate(l, tracks);
  const usage = new Map(),
    editable = fixedKeys(l);
  for (const p of paths)
    for (const q of p) usage.set(key(q), (usage.get(key(q)) || 0) + 1);
  const totalVisits = paths.reduce((n, p) => n + p.length, 0),
    unique = usage.size;
  const sharedEditable = [...usage].filter(
    ([k, n]) => n > 1 && !editable.has(k),
  );
  const editableVisits = [...usage]
    .filter(([k]) => !editable.has(k))
    .reduce((n, [, v]) => n + v, 0);
  return {
    cost: Object.keys(tracks).length,
    paths,
    tracks,
    lengthEdges: paths.map((p) => p.length - 1),
    elapsedTicks: l.ships.map(s => run.frames.find(f => f.arrivals.includes(s.id))?.tick ?? null),
    occupancy: run.frames.flatMap(frame => frame.boats
      .filter(boat => boat.wait === 1)
      .map(boat => ({ship: boat.id, cell: `${boat.x},${boat.y}`, enteredTick: frame.tick,
        heldTick: frame.tick + 1, departureTick: frame.tick + 2}))),
    sharing: {
      unit: "cell visits including source and exit; fixed/junction cells included in total",
      totalCellVisits: totalVisits,
      uniqueUsedCells: unique,
      U_share: (totalVisits - unique) / totalVisits,
      sharedEditableCells: sharedEditable.map(([k]) => k),
      sharedEditableCellCount: sharedEditable.length,
      editableCellVisits: editableVisits,
      editableReuseFraction: editableVisits
        ? (editableVisits - Object.keys(tracks).length) / editableVisits
        : 0,
    },
    windows: windows(l, paths, run.frames),
  };
}
export function connectedStats(level, candidates, limits = LIMITS) {
  const l = normalize(level),
    sets = candidates.map((c) =>
      c.paths.map((path) => ({ path, tracks: pathTracks(l, path) })),
    );
  const tails = sets.map((_, i) =>
    sets.slice(i + 1).reduce((n, s) => n * BigInt(s.length), 1n),
  );
  const raw = sets.reduce((n, s) => n * BigInt(s.length), 1n),
    seen = new Set(),
    outcomes = {},
    selected = [],
    used = new Set(),
    successfulTopologyCounts = {},
    buildableMinimumByShip = l.ships.map((s) => ({ ship: s.id, minimumEdges: null, witnessPaths: null }));
  let nodes = 0,
    cutoff = null,
    degree = 0n,
    budget = 0n,
    compatible = 0n,
    best = null,
    success = 0,
    minWindow = null,
    topologyWinner = null,
    firstCompatible = null,
    shortestCompatible = null;
  const g0 = sets.map((s) => s[0]?.path),
    g0top = g0.map((p) => (p ? topology(l, p) : null));
  function visit(i, tracks) {
    if (!sets[i]) return;
    for (const p of sets[i]) {
      if (nodes >= limits.combinationNodes) {
        cutoff = "combinationNodes";
        return;
      }
      if (seen.size >= limits.layouts) {
        cutoff = "layouts";
        return;
      }
      ++nodes;
      if ((nodes & 1023) === 0) guard();
      const m = merge(l, tracks, p.tracks);
      if (m.code) {
        if (m.code === "degree") degree += tails[i];
        else budget += tails[i];
        continue;
      }
      selected[i] = p.path;
      if (i + 1 < sets.length) {
        visit(i + 1, m.tracks);
        if (cutoff) return;
        continue;
      }
      compatible++;
      for (let j = 0; j < selected.length; j++) {
        const edges = selected[j].length - 1;
        if (buildableMinimumByShip[j].minimumEdges == null || edges < buildableMinimumByShip[j].minimumEdges)
          buildableMinimumByShip[j] = { ship: l.ships[j].id, minimumEdges: edges,
            witnessPaths: selected.map((p) => p.map((q) => [...q])) };
      }
      const sig = signature(m.tracks);
      if (seen.has(sig)) continue;
      seen.add(sig);
      Object.keys(m.tracks).forEach((k) => used.add(k));
      const result = simulate(l, m.tracks),
        code = result.error?.code || "success";
      outcomes[code] = (outcomes[code] || 0) + 1;
      firstCompatible ??= {
        paths: selected.map((p) => p.map((q) => [...q])),
        result: brief({ code, phase: "run", result }),
      };
      const sumEdges = selected.reduce((n, p) => n + p.length - 1, 0);
      if (!shortestCompatible || sumEdges < shortestCompatible.sumEdges)
        shortestCompatible = {
          paths: selected.map((p) => p.map((q) => [...q])),
          sumEdges,
          result: brief({ code, phase: "run", result }),
        };
      if (code === "success") {
        success++;
        const topologyKey = selected.map((p) => topology(l, p)).join("|");
        successfulTopologyCounts[topologyKey] =
          (successfulTopologyCounts[topologyKey] || 0) + 1;
        const info = successInfo(
          l,
          selected.map((p) => p.map((q) => [...q])),
          m.tracks,
        );
        if (!best || info.cost < best.cost) best = info;
        if (
          !topologyWinner &&
          selected.some((p, j) => topology(l, p) !== g0top[j])
        )
          topologyWinner = info;
        const gaps = Object.values(info.windows)
          .map((w) => w.minimumGap)
          .filter((v) => v != null);
        if (gaps.length) minWindow = Math.min(minWindow ?? Infinity, ...gaps);
      }
    }
  }
  visit(0, {});
  const accounted = degree + budget + compatible;
  return {
    scope:
      "supplied directed simple-path banks; default Lmin_routed..Lmin_routed+4, all alternative junctions eligible; final layouts after initial repair, no extraneous tracks",
    status:
      !cutoff && candidates.every((c) => c.complete)
        ? "exact-in-bounded-model"
        : "deterministic-prefix-sample",
    cutoff,
    pathCounts: candidates.map((c) => c.paths.length),
    pathEnumerationComplete: candidates.every((c) => c.complete),
    rawPathProduct: raw.toString(),
    visitedCombinationNodes: nodes,
    degreeRejectedCombinations: degree.toString(),
    budgetRejectedCombinations: budget.toString(),
    compatiblePathCombinations: compatible.toString(),
    unvisitedPathCombinations: (raw - accounted).toString(),
    denominator: seen.size,
    denominatorUnit:
      "unique compatible budget-admissible connected editable track masks",
    success,
    passRate: seen.size ? success / seen.size : null,
    samplingBias:
      cutoff || candidates.some((c) => !c.complete)
        ? "Fixed N,E,S,W and length-ascending prefix; not uniform, no population confidence interval"
        : null,
    outcomes,
    editableCellsUsedByAtLeastOneLayout: used.size,
    minimumWindow: minWindow,
    best,
    topologyWinner,
    firstCompatible,
    shortestCompatible,
    successfulTopologyCounts,
    buildableMinimumByShip,
  };
}
function trap(l, candidates, stats, shortest) {
  const independentPaths = candidates.map((c) => c.independentPath || c.paths[0]),
    independent = evaluatePaths(l, independentPaths);
  const g0paths =
      shortest.firstCompatible?.paths ||
      stats.shortestCompatible?.paths ||
      candidates.map((c) => c.paths[0]),
    g0 = evaluatePaths(l, g0paths),
    conflicts = conflictShips(l, g0),
    repairs = [],
    single = [],
    g0top = g0paths.map((p) => (p ? topology(l, p) : null));
  for (let i = 0; i < candidates.length; i++)
    for (const p of candidates[i].paths) {
      if (!g0paths[i] || topology(l, p) !== g0top[i] || p === g0paths[i])
        continue;
      const paths = g0paths.map((v, j) => (i === j ? p : v)),
        e = evaluatePaths(l, paths);
      const item = {
        ship: l.ships[i].id,
        extraEdges: p.length - g0paths[i].length,
        result: brief(e),
        paths,
      };
      if (e.code === "success") single.push(item);
      if (item.extraEdges === 2 && conflicts.includes(item.ship)) {
        const relaxed =
          e.code === "budget"
            ? evaluatePaths({ ...l, budget: null }, paths)
            : null;
        repairs.push({
          ...item,
          budgetRelaxedResult: relaxed ? brief(relaxed) : null,
          newContradiction:
            e.code !== "success" &&
            ((e.phase === "run" &&
              contradiction(l, e) !== contradiction(l, g0)) ||
              (e.code === "budget" && relaxed?.code === "success")),
        });
      }
    }
  const topologyChanged =
    stats.topologyWinner &&
    stats.topologyWinner.paths.some((p, i) => topology(l, p) !== g0top[i])
      ? stats.topologyWinner
      : stats.best &&
          stats.best.paths.some((p, i) => topology(l, p) !== g0top[i])
        ? stats.best
        : null;
  const g1 =
      repairs.find((repair) => repair.result.phase === "run") ||
      repairs[0] ||
      null,
    plus2 = repairs.find((r) => r.result.code === "success"),
    newContradiction = repairs.find((r) => r.newContradiction),
    complete = candidates.every((c) => c.complete);
  let tier = null,
    status = "uncertain";
  if (g0.code === "success") {
    tier = 0;
    status = "observed-exact-witness";
  } else if (plus2) {
    tier = 1;
    status = "observed-exact-witness";
  } else if (newContradiction) {
    tier = 2;
    status = "observed-coupled-failure-not-minimum-tier-proof";
  } else if (
    complete &&
    !single.length &&
    topologyChanged &&
    conflicts.length &&
    stats.status === "exact-in-bounded-model" &&
    !stats.successfulTopologyCounts[g0top.join("|")]
  ) {
    tier = 3;
    status = "bounded-only-topology-required-relative-to-G0-single-car-family";
  }
  let coupledRepair = null;
  if (
    tier == null &&
    complete &&
    !single.length &&
    stats.best &&
    g0.phase === "run" &&
    g0.code !== "success"
  ) {
    const changed = stats.best.paths
      .map((p, i) => ({
        ship: l.ships[i].id,
        index: i,
        changed: JSON.stringify(p) !== JSON.stringify(g0paths[i]),
        sameEntry: topology(l, p) === g0top[i],
      }))
      .filter((v) => v.changed);
    if (changed.length >= 2 && changed.every((v) => v.sameEntry)) {
      const isolated = changed.map((v) => ({
        ship: v.ship,
        result: brief(
          evaluatePaths(
            l,
            g0paths.map((p, i) => (i === v.index ? stats.best.paths[i] : p)),
          ),
        ),
      }));
      if (isolated.every((v) => v.result.code !== "success")) {
        tier = 2;
        status = "bounded-coupled-repair-observed-not-human-tier-proof";
        coupledRepair = {
          changedShips: changed.map((v) => v.ship),
          isolatedRepairs: isolated,
          combinedPaths: stats.best.paths,
          combinedResult: brief(evaluatePaths(l, stats.best.paths)),
          meaning:
            "A shared-segment repair changes multiple vehicle routes together. Holding the other routes fixed causes degree or runtime failure; entry topology is unchanged.",
        };
      }
    }
  }
  return {
    tier,
    status,
    coupledRepair,
    independentShortestAttempt: {
      paths: independentPaths,
      result: brief(independent),
    },
    G0: {
      selection: shortest.firstCompatible
        ? "first-compatible-all-shortest-layout"
        : stats.shortestCompatible
          ? "no-compatible-all-shortest-layout; minimum-total-length-compatible-surrogate"
          : "no-compatible-connected-layout; invalid-independent-fallback",
      paths: g0paths,
      result: brief(g0),
      conflictShips: conflicts,
    },
    G1: g1,
    plus2SuccessfulRepair: plus2 || null,
    newContradictionEvidence: newContradiction || null,
    sameTopologySuccessfulLayouts:
      stats.successfulTopologyCounts[g0top.join("|")] || 0,
    oneCarSameTopology: {
      completeWithinPlus4: complete,
      successfulRepairs: single.length,
      firstSuccess: single[0] || null,
    },
    topologyChangedWinner: topologyChanged?.paths || null,
    globalTier: "unproven",
    limitations:
      "Tier 2 is witnessed new contradiction, not proof every repair needs two stages. Tier 3 excludes all same-junction-entry successful layouts in the reported complete candidate family, including jointly changing lengths; outside this family remains unproven. Incompatible G0 or no +2 option is not automatically tier 3.",
  };
}
// A witness search, not an all-topology impossibility claim. Other ships stay
// on an actual successful layout; last-ship routes may choose any legal entry.
export function probeLongSnake(level, baseline, limits = LIMITS, candidates = null) {
  const l = normalize(level), last = l.ships.findIndex((s) => s.id === l.order.at(-1));
  if (l.ships.length < 2) return { status: "not-applicable-single-vehicle", probes: [] };
  const bank = candidates?.[last] || enumerateBounded(l, l.ships[last], limits);
  if (bank.minimum == null) return { status: "uncertain-routed-minimum-unavailable", probes: [] };
  const deltaB = l.budget == null ? null : l.budget - baseline.cost;
  const terminalGaps = (paths) => Object.fromEntries(Object.entries(windows(l, paths))
    .flatMap(([cell, value]) => {
      const at = value.visits.findIndex((v) => v.ship === l.order.at(-1));
      if (at < 1) return [];
      return [[cell, value.visits[at].tick - value.visits[at - 1].tick]];
    }));
  const baselineGaps = terminalGaps(baseline.paths);
  let held = {};
  for (let i = 0; i < l.ships.length; i++) if (i !== last)
    held = merge({ ...l, budget: null }, held, pathTracks(l, baseline.paths[i])).tracks;
  const observations = [2, 4, 6, 8].map((extraEdges) => {
    const target = bank.minimum + extraEdges;
    const expanded = enumerateBounded(l, l.ships[last], {
      ...limits, exactLengths: [target], compatibleTracks: held,
    }, target);
    const outcomes = {}, relaxedOutcomes = {};
    let wideningWitness = null, budgetBlockedWitness = null, firstSuccess = null;
    let widestTerminalGap = null;
    for (const path of expanded.paths) {
      const paths = baseline.paths.map((p, i) => i === last ? path : p);
      const actual = evaluatePaths(l, paths), relaxed = l.budget == null ? actual
        : evaluatePaths({ ...l, budget: null }, paths);
      outcomes[actual.code] = (outcomes[actual.code] || 0) + 1;
      relaxedOutcomes[relaxed.code] = (relaxedOutcomes[relaxed.code] || 0) + 1;
      if (relaxed.code !== "success") continue;
      const gaps = terminalGaps(paths);
      const widened = Object.keys(gaps).filter((cell) =>
        baselineGaps[cell] != null && baselineGaps[cell] <= 2 && gaps[cell] >= 3);
      const evidence = { paths, result: brief(actual), relaxedResult: brief(relaxed),
        cost: Object.keys(relaxed.tracks).length, terminalGaps: gaps, widenedCells: widened };
      if (actual.code === "success") {
        firstSuccess ??= evidence;
        widestTerminalGap = Math.max(widestTerminalGap ?? 0, ...Object.values(gaps));
        if (widened.length) wideningWitness ??= evidence;
      } else if (actual.code === "budget" && widened.length) budgetBlockedWitness ??= evidence;
    }
    return { extraEdges, targetEdges: target, relativeTo: "Lmin_routed",
      pathCount: expanded.paths.length, visits: expanded.visits,
      complete: expanded.complete, cutoff: expanded.cutoff,
      status: expanded.complete ? "exact-held-other-ships-family" : "deterministic-prefix-sample",
      outcomes, relaxedOutcomes, widestTerminalGap, firstSuccess,
      wideningWitness, budgetBlockedWitness };
  });
  const rows = observations.slice(2), shortDetourControls = observations.slice(0, 2);
  return { status: rows.every((r) => r.complete) ? "completed-held-other-ships-probe" : "uncertain-capped-probe",
    required: l.budget == null || deltaB >= 3,
    trigger: l.budget == null ? "no-budget" : deltaB >= 3 ? "deltaB-at-least-3" : "tight-budget-control",
    ship: l.ships[last].id, routedMinimumEdges: bank.minimum, baselineTerminalGaps: baselineGaps,
    baselinePaths: baseline.paths, probes: rows,
    shortDetourControls,
    shortDetourWidened: shortDetourControls.some((r) => r.wideningWitness),
    shortDetourMeaning: "Separate +2/+4 timing observations, already represented in the main bounded family. These are normal short-detour controls, not the +6/+8 long-snake rejection gate.",
    widened: rows.some((r) => r.wideningWitness),
    budgetBlockedWidening: rows.some((r) => r.budgetBlockedWitness),
    limitations: "Only the last ship changes; other ships are held at the supplied successful baseline. Complete means exact in this held-route +6/+8 family, not all joint topologies. A negative sampled result proves nothing. Gap is last ship minus preceding visitor at each shared junction/exit, not the global minimum gap. All budgets are tested, including tight-budget relaxed controls." };
}
function initialRepair(l, tracks, paths) {
  let current = { ...l.initial };
  const erase = [];
  for (const k of Object.keys(current)) {
    const p = k.split(",").map(Number),
      r = applyStroke(l, current, [p], { erase: true });
    if (!r.ok) return { status: "unverified", code: r.code };
    current = r.tracks;
    erase.push(p);
  }
  for (const path of paths) {
    const r = applyStroke(l, current, path);
    if (!r.ok) return { status: "unverified", code: r.code };
    current = r.tracks;
  }
  const run = simulate(l, current);
  if (run.status !== "success")
    return { status: "unverified", code: run.error.code };
  return {
    status: "erase-and-rebuild-replayed-successfully",
    rebuiltTrackCells: Object.keys(current).length,
    targetMaskReproduced: signature(current) === signature(tracks),
    initialCells: Object.keys(l.initial).length,
    changedOrRemovedInitialCells: Object.keys(l.initial).filter(
      (k) => tracks[k] !== l.initial[k],
    ),
    clearCellOperations: erase.length,
    meaning:
      "Metrics count final track-cell cost, not edit gestures. Initial is editable, not a fixed obstacle.",
  };
}
function witness(l) {
  if (l.hintTracks) {
    const result = simulate(l, l.hintTracks);
    if (result.status !== "success")
      throw Error(`${l.localId}: invalid hintTracks`);
    const paths = l.ships.map((s) =>
      result.frames
        .flatMap((f) => {
          const b = f.boats.find((b) => b.id === s.id);
          return b ? [[b.x, b.y]] : [];
        })
        .filter((p, i, a) => i === 0 || key(p) !== key(a[i - 1])),
    );
    return { ...successInfo(l, paths, l.hintTracks), source: "hintTracks" };
  }
  const result = evaluatePaths(l, l.solution || []);
  if (result.code !== "success")
    throw Error(`${l.trialId}: invalid solution ${result.code}`);
  return { ...successInfo(l, l.solution, result.tracks), source: "solution" };
}
function compactStats(s) {
  const { best, topologyWinner, firstCompatible, shortestCompatible, ...rest } =
    s;
  return rest;
}
function baseAnalysis(l, limits) {
  // In a three-mouth network a reachable mouth can be a single-car
  // pass-through. Certify the per-car minima on mutually buildable trees
  // before applying +4; otherwise the apparent shortcut clips valid routes.
  let jointMinima = null;
  if ((l.chapterId >= 6 || Object.keys(l.stops).length) && l.budget != null) {
    const minima = l.ships.map(() => Infinity);
    const search = visitBudgetLayouts(l, paths => paths.forEach((p,i) => {
      minima[i] = Math.min(minima[i], p.length - 1);
    }));
    if (search.layouts) jointMinima = minima;
  }
  const candidates = l.ships.map((s,i) => {
    if (!jointMinima) return enumerateBounded(l, s, limits);
    const minimum = jointMinima[i];
    const bank = enumerateBounded(l, s, limits, minimum + (limits.maxExtra ?? 4));
    return {...bank, minimum, paths: bank.paths.filter(p => p.length - 1 >= minimum),
      routing: {...bank.routing, independentRoutedLowerBound: bank.minimum,
        status: "certified-by-all-public-budget-layouts",
        meaning: "Minimum for this car over all jointly buildable public-budget trees, including timing failures."}};
  }), stats = connectedStats(l, candidates, limits),
    shortest = connectedStats(
      l,
      candidates.map((c) => ({
        ...c,
        paths: c.paths.filter((p) => p.length - 1 === c.minimum),
      })),
      limits,
    ),
    tier = trap(l, candidates, stats, shortest);
  return { candidates, stats, tier, shortest };
}
// Entering an unused inlet differs from two branches actually joining there.
// The first genuine confluence has the longest remaining suffix to the exit.
function confluences(level, paths) {
  const mouths = [];
  for (const cell of Object.keys(level.junctions)) {
    const entries = new Set();
    let remaining = 0;
    for (const path of paths) {
      const i = path.findIndex(p => key(p) === cell);
      if (i <= 0) continue;
      entries.add(key(path[i - 1]));
      remaining = path.length - i;
    }
    if (entries.size > 1) mouths.push({cell, remaining});
  }
  return mouths.sort((a,b) => b.remaining - a.remaining).map(m => m.cell);
}

function relaxedControl(level, accepts) {
  const relaxed = {...level, budget: level.budget + 2};
  const winsByCost = {};
  let witness = null;
  const search = visitBudgetLayouts(relaxed, (paths, cost) => {
    if (cost <= level.budget || !accepts(paths)) return;
    const lengths = level.order.map(id => routeTiming(level, paths[level.ships.findIndex(s => s.id === id)]).elapsedTicks);
    if (lengths.some((n,i) => i > 0 && n <= lengths[i - 1])) return;
    const outcome = evaluatePaths(relaxed, paths);
    if (outcome.code !== "success") return;
    winsByCost[cost] = (winsByCost[cost] ?? 0) + 1;
    if (!witness || cost < witness.budget) witness = {budget: cost, paths, arrivalOrder: outcome.result.arrivals};
  });
  return {...search, throughBudget: relaxed.budget, winsByCost, witness};
}

// Cross-check the main +4 meter against an independent enumeration with no
// per-ship length window. Timing and outcomes always use the shipped simulator.
function fullBudgetProof(level, result) {
  const ref = result.trap.G0;
  const entry = entrySignature(level, ref.paths);
  const pair = firstPair(level, ref.paths);
  const last = level.ships.findIndex(ship => ship.id === level.order.at(-1));
  const minima = result.paths.map(p => p.minimumEdges);
  const receipt = {
    scope: "all budget-admissible connected simple routes, no unused decorations",
    wins: 0, inWindowLayouts: 0, inWindowWins: 0, minimumPaid: null,
    greedyEntries: entry, winsWithGreedyEntries: 0, winsWithOneLongerBranch: 0, greedyPair: pair,
    winningPairs: {}, longLast: {6: {layouts: 0, wins: 0}, 8: {layouts: 0, wins: 0}},
  };
  const advanced = level.chapterId >= 6;
  if (advanced) {
    receipt.greedyConfluences = confluences(level, ref.paths);
    receipt.winningConfluences = {};
    if (Object.keys(level.initial).length) receipt.winsKeepingInitial = 0;
  }
  const counts = visitBudgetLayouts(level, (paths, cost) => {
    const trial = evaluatePaths(level, paths);
    if (trial.phase !== "run" || cost !== Object.keys(trial.tracks).length)
      throw Error(level.localId + " full-budget traversal produced an unbuildable tree");
    const win = trial.code === "success";
    const lengths = paths.map(path => path.length - 1);
    if (lengths.every((n, i) => n >= minima[i] && n <= minima[i] + 4)) {
      receipt.inWindowLayouts++;
      if (win) receipt.inWindowWins++;
    }
    const long = receipt.longLast[lengths[last] - minima[last]];
    if (long) {
      long.layouts++;
      if (win) long.wins++;
    }
    if (!win) return;
    receipt.wins++;
    if (advanced) {
      const sequence = confluences(level, paths).join(" → ");
      receipt.winningConfluences[sequence] = (receipt.winningConfluences[sequence] ?? 0) + 1;
      if (receipt.winsKeepingInitial != null) {
        const union = {...trial.tracks};
        for (const [k,mask] of Object.entries(level.initial)) union[k] = (union[k] ?? 0) | mask;
        if (validateTracks(level, union).ok && simulate(level, union).status === "success") receipt.winsKeepingInitial++;
      }
    }
    receipt.minimumPaid = Math.min(receipt.minimumPaid ?? cost, cost);
    if (entrySignature(level, paths) === entry) {
      receipt.winsWithGreedyEntries++;
      // Compare actual paths so a simultaneous reroute at unchanged length
      // cannot masquerade as a one-boat fix. Include every boat, even one
      // not named in the first failure frame.
      const changed = paths.filter((path, i) => !isDeepStrictEqual(path, ref.paths[i]));
      if (changed.length === 1 && lengths.some((n, i) => n > ref.paths[i].length - 1))
        receipt.winsWithOneLongerBranch++;
    }
    const members = firstPair(level, paths);
    if (members) receipt.winningPairs[members] = (receipt.winningPairs[members] ?? 0) + 1;
  });
  if (advanced && pair && !receipt.winningPairs[pair]) receipt.relaxedPair = relaxedControl(level, paths => firstPair(level, paths) === pair);
  if (level.chapterId >= 8 && !receipt.winsWithGreedyEntries)
    receipt.relaxedEntries = relaxedControl(level, paths => entrySignature(level, paths) === entry);
  return {...counts, ...receipt};
}

export function analyzeLevel(
  level,
  { limits = LIMITS, ablations = true, fullBudget = false } = {},
) {
  guard();
  const l = normalize(level);
  if (!l.counterexamples && l.id >= 43) l.counterexamples = formalStopTrials.get(l.id) || [];
  const a = baseAnalysis(l, limits),
    known = witness(l),
    best =
      !a.stats.best || known.cost < a.stats.best.cost ? known : a.stats.best;
  let extraSearch = null;
  if (
    (a.tier.tier == null || !a.stats.success) &&
    a.candidates.every((c) => c.complete && c.paths.length < 100)
  ) {
    const maxEdges = l.w * l.h - l.blocks.length - l.ships.length;
    const all = l.ships.map((ship) =>
        enumerateBounded(l, ship, limits, maxEdges),
      ),
      allStats = connectedStats(l, all, limits),
      allTier = trap(l, all, allStats, a.shortest);
    extraSearch = {
      scope:
        "全部有向简单路径；每车长度上限为可用格数减其他起点再减1，仍有确定性遍历/组合上限",
      maximumEdges: maxEdges,
      paths: all.map((c, i) => ({
        ship: l.ships[i].id,
        count: c.paths.length,
        complete: c.complete,
        cutoff: c.cutoff,
      })),
      connected: {
        ...compactStats(allStats),
        scope:
          "all directed simple source-to-exit paths, no extraneous editable tracks",
      },
      trap: allTier,
    };
    if (allStats.status === "exact-in-bounded-model") {
      extraSearch.status = "exact-all-simple-path-model";
      if (a.tier.tier == null && allTier.tier != null) {
        a.tier = allTier;
        a.tier.evidenceScope =
          "全部简单路径（额外穷举），不代表人类必然采用同一推理顺序";
      }
    } else extraSearch.status = "uncertain-capped-all-path-search";
  }
  const fixed = fixedKeys(l),
    E = l.w * l.h - l.blocks.length - fixed.size;
  const shortest = a.shortest;
  const result = {
    extraSearch,
    shortestTies: compactStats(shortest),
    id: l.localId || l.trialId || String(l.id),
    title: l.title,
    qualityTargets: l.chapterId >= 6 ? {
      chapter: l.chapterId, minimumConnectedLayouts: 100,
      maximumPassRate: [36,39,42,45,48,51,54,57,59,60].includes(l.id) ? .02 : .035,
      minimumOpen: .85, minimumSlack: 8, maximumBudgetSlack: 1,
      meaning: "Authored campaign targets; mechanical checks do not certify player difficulty.",
    } : null,
    geometry: {
      width: l.w,
      height: l.h,
      area: l.w * l.h,
      crates: l.blocks.length,
      ordinaryFixed: Object.keys(l.fixed).filter((k) => !l.junctions[k] && !l.stops[k]).length,
      stops: Object.keys(l.stops).length,
      junctions: Object.keys(l.junctions).length,
      editableCells: E,
      R_open: E / (l.w * l.h),
    },
    paths: a.candidates.map((c, i) => ({
      ship: l.ships[i].id,
      minimumEdges: c.minimum,
      independentMinimumEdges: c.independentMinimum,
      routing: c.routing,
      count: c.paths.length,
      complete: c.complete,
      visits: c.visits,
      cutoff: c.cutoff,
    })),
    connected: compactStats(a.stats),
    routingJointEvidence: {
      scope: "Each individual routed minimum is compared to an actual jointly buildable within-budget layout. These layouts may differ per ship and may fail timing; they prove geometric attainability, not all-shortest coexistence or success.",
      ships: a.stats.buildableMinimumByShip.map((entry, i) => ({
        ...entry, routedMinimumEdges: a.candidates[i].minimum,
        certifiedIndividualMinimum: entry.minimumEdges != null && entry.minimumEdges === a.candidates[i].minimum,
      })),
    },
    trap: a.tier,
    cost: {
      knownBestEditableCells: best.cost,
      status:
        a.stats.status === "exact-in-bounded-model" &&
        a.stats.best?.cost === best.cost
          ? "minimum-in-bounded-model-global-unproven"
          : "known-upper-bound-global-unproven",
      S_slack: E - best.cost,
      budget: l.budget ?? null,
      deltaB: l.budget == null ? null : l.budget - best.cost,
      deltaL: best.lengthEdges.reduce(
        (n, v, i) => n + v - (a.candidates[i].minimum ?? v),
        0,
      ),
    },
    knownWitness: known,
    bestWitness: best,
    initialRepair: {
      ...initialRepair(l, best.tracks, best.paths),
      initialSimulation: brief({
        code: simulate(l, l.initial).error?.code || "success",
        phase: "run",
        result: simulate(l, l.initial),
      }),
    },
    sharing: best.sharing,
    timing: {
      minimumWindowAcrossEnumeratedWins: a.stats.minimumWindow,
      minimumWindow:
        a.stats.minimumWindow ??
        (Object.values(known.windows).some((w) => w.minimumGap != null)
          ? Math.min(
              ...Object.values(known.windows)
                .map((w) => w.minimumGap)
                .filter((v) => v != null),
            )
          : null),
      minimumWindowSource:
        a.stats.minimumWindow != null
          ? "bounded-enumerated-wins"
          : Object.values(known.windows).some((w) => w.minimumGap != null)
            ? "verified-hintTracks-or-solution-witness"
            : "not-applicable-single-vehicle",
      bestWitnessWindows: best.windows,
      upstreamPlus2Effects: [],
    },
    ablations: [],
    exclusions: {
      junctions: Object.keys(l.junctions).map((k) => ({
        cell: k,
        reason:
          "Directed junction is a rule element; ordinary-fixed deletion gate does not remove it",
      })),
      fixedAliasesOfJunctions: Object.keys(l.fixed).filter(
        (k) => l.junctions[k],
      ),
      initialCells: Object.keys(l.initial),
      reason:
        "Initial editable tracks are repairable, so not removed as ordinary fixed rails. Their repair is reported separately.",
    },
  };
  result.timing.longSnakeProbe = probeLongSnake(l, best, limits, a.candidates);
  // Upstream +2 changes of the best successful solution, including third-car order effects.
  if (l.ships.length >= 2)
    for (let i = 0; i < a.candidates.length; i++) {
      let tested = 0;
      const outcomes = {};
      let firstFailure = null,
        firstSuccess = null;
      for (const p of a.candidates[i].paths) {
        if (
          p.length !== best.paths[i].length + 2 ||
          topology(l, p) !== topology(l, best.paths[i])
        )
          continue;
        tested++;
        const paths = best.paths.map((v, j) => (i === j ? p : v)),
          e = evaluatePaths(l, paths);
        outcomes[e.code] = (outcomes[e.code] || 0) + 1;
        const evidence = {
          paths,
          result: brief(e),
          nominalArrivalTicks: Object.fromEntries(
            paths.map((p, j) => [l.ships[j].id, routeTiming(l, p).elapsedTicks]),
          ),
        };
        if (e.code === "success") firstSuccess ??= evidence;
        else firstFailure ??= evidence;
      }
      result.timing.upstreamPlus2Effects.push({
        ship: l.ships[i].id,
        tested,
        completeWithinPlus4: a.candidates[i].complete,
        outcomes,
        firstFailure,
        firstSuccess,
        note: tested
          ? "Other selected paths held fixed; degree/budget rejection is edit-phase, not a runtime contradiction."
          : "No same-topology +2 route inside bounded candidate family.",
      });
    }
  if (ablations) {
    const variants = [
      ...l.blocks.map((p, i) => ({
        kind: "crate",
        cell: key(p),
        level: { ...l, blocks: l.blocks.filter((_, j) => i !== j) },
      })),
      ...Object.keys(l.fixed)
        .filter((k) => !l.junctions[k] && !l.stops[k])
        .sort()
        .map((k) => {
          const f = { ...l.fixed };
          delete f[k];
          return { kind: "ordinary-fixed", cell: k, level: { ...l, fixed: f } };
        }),
    ];
    for (const v of variants) {
      guard();
      const b = baseAnalysis(v.level, limits),
        exact =
          a.stats.status === "exact-in-bounded-model" &&
          b.stats.status === "exact-in-bounded-model";
      const delta =
        a.stats.passRate == null || b.stats.passRate == null
          ? null
          : b.stats.passRate - a.stats.passRate;
      const changed =
        delta !== 0 ||
        a.tier.tier !== b.tier.tier ||
        a.tier.G0.result.code !== b.tier.G0.result.code ||
        a.stats.denominator !== b.stats.denominator;
      result.ablations.push({
        kind: v.kind,
        cell: v.cell,
        assessment: !exact
          ? "uncertain-sampled"
          : changed
            ? "changes-bounded-behavior"
            : "redundancy-candidate-bounded-metrics-unchanged",
        passRateDelta: delta,
        trapTierDelta:
          a.tier.tier == null || b.tier.tier == null
            ? null
            : b.tier.tier - a.tier.tier,
        greedyNewlyPasses:
          a.tier.G0.result.code !== "success" &&
          b.tier.G0.result.code === "success",
        paths: b.candidates.map((c) => ({
          minimum: c.minimum,
          count: c.paths.length,
          complete: c.complete,
          cutoff: c.cutoff,
        })),
        connected: compactStats(b.stats),
        trap: {
          tier: b.tier.tier,
          status: b.tier.status,
          G0: b.tier.G0,
          G1: b.tier.G1,
        },
        limitations:
          "Length bands are recomputed after deletion; changed denominator can reflect a changed route family. Unchanged bounded metrics flag review, not a global redundancy theorem.",
      });
    }
  }
  result.reviewFlags = [];
  if (result.connected.status !== "exact-in-bounded-model") result.reviewFlags.push("sampled-connected-family");
  if (!result.connected.success) result.reviewFlags.push("no-win-in-main-bounded-family");
  if (result.routingJointEvidence.ships.some((s) => !s.certifiedIndividualMinimum))
    result.reviewFlags.push("routed-lower-bound-without-joint-witness-for-every-ship");
  if (result.timing.longSnakeProbe.widened) result.reviewFlags.push("long-snake-widens-narrow-window");
  if (result.timing.longSnakeProbe.status.startsWith("uncertain")) result.reviewFlags.push("long-snake-probe-incomplete");
  if (fullBudget) {
    const proof = fullBudgetProof(l, result);
    result.fullBudget = proof;
    if (proof.inWindowLayouts !== result.connected.denominator || proof.inWindowWins !== result.connected.success)
      result.reviewFlags.push("full-enumeration-disagrees-with-main-window");
    if (proof.minimumPaid !== result.cost.knownBestEditableCells)
      result.reviewFlags.push("cheaper-win-outside-main-window");
    else result.cost.status = "minimum-paid-cells-in-complete-constructive-layouts";
    if (Object.values(proof.longLast).some(row => row.wins))
      result.reviewFlags.push("full-board-long-last-winner");
    // A failed +2 repair is valid tier-two evidence. A complete exclusion of
    // *all* repairs retaining those entries establishes the stronger tier.
    if (proof.wins && !proof.winsWithGreedyEntries && result.trap.G0.result.phase === "run"
        && result.trap.G0.result.code !== "success") {
      result.trap.shortWindowTier = result.trap.tier;
      result.trap.tier = 3;
      result.trap.status = "full-budget-forced-entry-change";
      result.trap.globalTier = "proved-relative-to-reported-G0-entries";
      result.trap.limitations = "Every clean connected layout allowed by the published budget was checked. The forced change is relative to this G0 entry signature; this does not predict human reasoning.";
    }
  }
  if (Object.keys(l.stops).length) {
    result.stopEvidence = measureStopEvidence(l, known);
    if (l.chapterId >= 8 && result.fullBudget) {
      result.budgetPreference = measureSpareBudget(l, result);
      if (result.budgetPreference.preferredBudget !== l.budget) result.reviewFlags.push("one-spare-rail-preferred-by-measured-control");
    }
    if (!result.stopEvidence.materiallyChangesChallenge)
      result.reviewFlags.push("stop-ablation-does-not-demonstrate-material-change");
  }
  return result;
}

// Test the user's spare-rail preference independently of the author's chosen
// budget. The short-window minima are recomputed over the wider whole board.
export function measureSpareBudget(level, result) {
  if (result.cost.deltaB === 1) return {status:"one-spare-rail-already-retained", preferredBudget:level.budget};
  const variant = {...level, budget:level.budget+1}, minima=level.ships.map(()=>Infinity), rows=[];
  const proof=result.fullBudget, requirePair=proof.greedyPair && !proof.winningPairs[proof.greedyPair];
  let originalIdeaWins=0;
  const search=visitBudgetLayouts(variant,paths=>{
    guard();
    const win=evaluatePaths(variant,paths).code === "success", lengths=paths.map(p=>p.length-1);
    lengths.forEach((n,i)=>minima[i]=Math.min(minima[i],n));
    rows.push({win,lengths});
    if(win && (requirePair ? firstPair(level,paths)===proof.greedyPair : entrySignature(level,paths)===proof.greedyEntries)) originalIdeaWins++;
  });
  const window=rows.filter(r=>r.lengths.every((n,i)=>n<=minima[i]+4));
  const wins=window.filter(r=>r.win).length, passRate=window.length?wins/window.length:null;
  const last=level.ships.findIndex(s=>s.id===level.order.at(-1));
  const longWins=rows.filter(r=>r.win&&[6,8].includes(r.lengths[last]-minima[last])).length;
  const stopControl=measureStopEvidence(variant,result.knownWitness);
  const preservesStopLesson = level.id === 43 ? stopControl.ordinaryFixedControl.wins === 0
    : level.id === 55 ? Object.keys(stopControl.actualControl.winningStopVisitors).every(k => k.split(";").every(v => v.endsWith(":")))
    : level.chapterId === 9 ? stopControl.causalComparison.rearEndFailuresRemoved > 0 : true;
  const meetsPreference=originalIdeaWins===0 && window.length>=100 && wins>0 &&
    passRate<=result.qualityTargets.maximumPassRate && longWins===0 && stopControl.materiallyChangesChallenge && preservesStopLesson;
  return {...search,status:"measured-one-extra-rail", testedBudget:variant.budget,
    originalIdea:requirePair?"first-pair":"directed-entries",originalIdeaWins,
    shortWindow:{minima,layouts:window.length,wins,passRate},longSnakeWins:longWins,
    stopNecessity:{materiallyChangesChallenge:stopControl.materiallyChangesChallenge, preservesStopLesson,
      materialChangeReasons:stopControl.materialChangeReasons,
      ordinaryWins:stopControl.ordinaryFixedControl.wins,
      actualWins:stopControl.actualControl.wins},
    meetsPreference,preferredBudget:meetsPreference?variant.budget:level.budget};
}

export function isStopRearEnd(error) {
  if(error?.code !== "collision") return false;
  const attempts=error.attempts || [], cells=error.cells || [];
  return attempts.some(held=>held.wait === true &&
    cells.some(p=>key(p) === key(held.to)) &&
    attempts.some(moving=>moving.id !== held.id && !moving.wait &&
      key(moving.from) !== key(moving.to) && key(moving.to) === key(held.to)));
}

// The control preserves free cells and straight ports; only the one-tick hold
// is removed. Both simulations run on precisely the same complete layout family.
export function measureStopEvidence(level, known = witness(normalize(level))) {
  const l = normalize(level), ordinary = {...l, stops: {}, fixed: {...l.fixed, ...l.stops}};
  const outcomes = {}, actualOutcomes = {}, winningStopVisitors = {};
  let wins = 0, actualWins = 0, winnersDisabled = 0, rearEndFailuresRemoved = 0;
  let rearEndWitness = null;
  const counts = visitBudgetLayouts(ordinary, paths => {
    guard();
    const stopped = evaluatePaths(l, paths), plain = evaluatePaths(ordinary, paths);
    outcomes[plain.code] = (outcomes[plain.code] ?? 0) + 1;
    actualOutcomes[stopped.code] = (actualOutcomes[stopped.code] ?? 0) + 1;
    if (plain.code === "success") wins++;
    if (stopped.code === "success") {
      actualWins++;
      if (plain.code !== "success") winnersDisabled++;
      const visitors = Object.keys(l.stops).sort().map(cell => cell + ":" +
        l.ships.filter((_,i) => paths[i].some(p => key(p) === cell)).map(s => s.id).join("+")).join(";");
      winningStopVisitors[visitors] = (winningStopVisitors[visitors] ?? 0) + 1;
    }
    const stoppedHold = isStopRearEnd(stopped.result?.error);
    if (stopped.code === "collision" && stoppedHold && plain.code === "success") {
      rearEndFailuresRemoved++;
      rearEndWitness ??= {paths, stopped: brief(stopped), ordinary: brief(plain),
        attempts: stopped.result.error.attempts};
    }
  });
  const passRateDelta = counts.layouts ? (wins - actualWins) / counts.layouts : null;
  const reasons = [];
  if (actualWins > 0 && wins === 0) reasons.push("ordinary-control-has-no-win");
  if (actualWins > 0 && winnersDisabled === actualWins) reasons.push("every-stopped-winner-loses-without-hold");
  if (rearEndFailuresRemoved) reasons.push("ordinary-following-wins-but-stop-causes-occupied-cell-collision");
  if (passRateDelta >= .04) reasons.push("ordinary-control-pass-rate-increases-at-least-four-percentage-points");
  return {
    geometryUnit: "edges; waiting is never counted as a duplicate route cell",
    timingUnit: "official simulator frames, including one occupied-cell wait after every arrival at a stop",
    witness: {lengthEdges: known.lengthEdges, elapsedTicks: known.elapsedTicks, occupancy: known.occupancy},
    actualControl: {...counts, wins: actualWins, outcomes: actualOutcomes, winningStopVisitors},
    ordinaryFixedControl: {...counts, wins, outcomes, passRate: counts.layouts ? wins/counts.layouts : null},
    causalComparison: {winnersDisabled, rearEndFailuresRemoved, rearEndWitness, passRateDelta},
    materiallyChangesChallenge: reasons.length > 0, materialChangeReasons: reasons,
    counterexamples: (l.counterexamples || []).map(sample => {
      const stopped = evaluatePaths(l, sample.paths), plain = evaluatePaths(ordinary, sample.paths);
      const recovery = sample.recoveryPaths ? evaluatePaths(l, sample.recoveryPaths) : null;
      return {id: sample.id, name: sample.name, expectedCode: sample.expect ?? null, expectedTick: sample.expectTick ?? null, cost: Object.keys(stopped.tracks || {}).length,
        actual: brief(stopped), attempts: stopped.result?.error?.attempts || [],
        explanation: sample.explanation || null, ordinaryFixed: brief(plain),
        recovery: recovery ? {...brief(recovery), cost: Object.keys(recovery.tracks || {}).length,
          explanation: sample.recoveryExplanation || null} : null};
    }),
  };
}

async function main() {
  const args = process.argv.slice(2),
    value = (name) => {
      const i = args.indexOf(name);
      return i < 0 ? null : args[i + 1];
    };
  const seconds = Number(value("--seconds") || 180);
  if (!Number.isFinite(seconds) || seconds <= 0) throw Error("Invalid seconds");
  deadline = Date.now() + seconds * 1000;
  const fixture = value("--fixture"),
    selection = value("--level"),
    output =
      value("--output") ||
      fileURLToPath(new URL("./health-report.json", import.meta.url));
  const trialsRaw = await readFile(
    fixture ? resolve(fixture) : new URL("./levels.json", import.meta.url),
    "utf8",
  );
  const parsed = JSON.parse(trialsRaw),
    trials = Array.isArray(parsed) ? parsed : [parsed];
  const stopTrialsRaw = fixture ? null : await readFile(new URL("./stop-levels.json", import.meta.url), "utf8");
  const groups = fixture
    ? [{ name: "fixture", levels: trials }]
    : [
        { name: "formal", levels: LEVELS },
        { name: "benchmarks", levels: trials },
        { name: "stop-benchmarks", levels: JSON.parse(stopTrialsRaw) },
      ];
  const report = {
    schema: 3,
    stopGeometryComparisons: fixture ? [] : compareStopCampaign(LEVELS),
    method: {
      model: "godot/source/starport-convoy/model.js",
      formalStopTrialsFixture: "godot/tests/fixtures/stage1-convoy.json#levels[].stopTrials",
      formalStopTrialsFixtureSha256: createHash("sha256").update(formalAuditRaw).digest("hex"),
      modelSha256: createHash("sha256")
        .update(
          await readFile(
            new URL(
              "../../../godot/source/starport-convoy/model.js",
              import.meta.url,
            ),
          ),
        )
        .digest("hex"),
      formalSourceSha256: createHash("sha256")
        .update(
          await readFile(
            new URL(
              "../../../godot/source/starport-convoy/levels.js",
              import.meta.url,
            ),
          ),
        )
        .digest("hex"),
      stopFixtureSha256: stopTrialsRaw ? createHash("sha256").update(stopTrialsRaw).digest("hex") : null,
      fixtureSha256: createHash("sha256").update(trialsRaw).digest("hex"),
      limits: LIMITS,
      wallGuardSeconds: seconds,
      tieOrder: "N,E,S,W; shortest length first",
      G0: "First compatible all-shortest layout in N,E,S,W path order, else a minimum-total-length compatible layout, else an explicitly invalid independent attempt. Record the independent attempt separately. Endpoints cannot be crossed; editable initial may be erased",
      denominator:
        "Unique compatible, within-budget connected final layouts, no extraneous rails; deterministic prefix is explicitly nonuniform when capped",
      routedMinimum: "Per-ship simple-route minimum through a common-reachable directed junction; alternatives retained. routingJointEvidence separately certifies each lower bound only when matched by an actual compatible layout; absent witnesses are review flags, not inferred impossibility.",
      optimality:
        "Formal revision 2: minimum paid cells checked across all connected buildable layouts; benchmarks: routed +4 and supplied known witnesses only. No certification of fewest editing gestures.",
      timing: "Geometry counts edges; elapsed ticks add mandatory stop holds. Stop occupancy is read from official simulator frames. Length windows and long-snake buckets remain geometric.",
      sharing:
        "Cell-visit convention includes source/exit and fixed cells in both numerator components; actual shared editable cell counts reported separately",
      junctionAblation: "Excluded, separately listed",
      initial:
        "Repairable through erase/rebuild; cost is final editable cells, not edit actions",
      humanValidation: "not-run-by-this-node-checker",
      godotRuntimeValidation: "not-run-by-this-node-checker",
    },
    groups: [],
  };
  for (const group of groups) {
    const rows = [];
    for (const l of group.levels) {
      if (
        selection &&
        (l.localId || l.trialId || String(l.id)).toUpperCase() !==
          selection.toUpperCase()
      )
        continue;
      const row = analyzeLevel(l, {
        ablations: !args.includes("--no-ablations"),
        fullBudget: group.name === "formal" || args.includes("--full-budget") || Object.keys(l.stops || {}).length > 0,
      });
      rows.push(row);
      console.log(
        `${group.name}/${row.id}: ${row.connected.success}/${row.connected.denominator} ${row.connected.status}; G=${row.trap.tier ?? "?"}; deletions=${row.ablations.length}`,
      );
    }
    report.groups.push({ name: group.name, levels: rows });
  }
  if (!report.groups.some((g) => g.levels.length))
    throw Error("No selected levels");
  report.method.reportLanguage = "中文；字段名与枚举保留稳定机器接口";
  report.method.scopeNotes = [
    "主表统一采用每车过所有艇均可达的候选最终汇口的最短路至该最短路+4；多汇口取可替代路线联合，不指定作者入口；单艇无需汇口。先过滤端口和预算，再按最终轨道掩码去重；分母不是路径组合数。",
    "G0优先取全部routed最短路径中首个可同铺盘面。若不存在，显式使用候选集合内总路程最小的可同铺参考；独立最短的编辑失败仍单列。",
    "0/1为真实成功观察；2记录新矛盾或共享段联动对照，不等于人类最低推理阶数；3必须在完整候选族中排除所有同入口拓扑胜解。",
    "少数稀疏关另做全部简单路径穷举并保留范围；主表命中率仍使用+4，不混用扩大后的分母。",
    "必经口径采用全部艇可达的候选最终汇口，不读作者路线；这是联合铺轨前的必要条件下界。routingJointEvidence逐艇给出共同可铺见证，只有吻合时才证明该艇最短值确实可达；缺见证进入reviewFlags。",
    "全部关卡追加末位艇相对routed最短+6/+8探针，固定其它艇在真实成功参考；二艇也检查，紧预算也做放宽对照。负结果只覆盖该参考族；采样或发现窄窗变宽均进入reviewFlags，不自动判通过。",
    "正式新版另用汇口合流树遍历全盘，所有艇可同时重画。fullBudget 列出总数、最省用轨、保持贪心入口的胜解、上游配对分布及末艇 +6/+8 全盘胜解。只在完整有解且原入口零胜解时以此证明三阶。",
    "第六章起先穷举公开预算内全盘连通树，用每艇在真实可铺盘面上的最短长度开 +4 窗及 +6/+8 探针，同时保留独立过口下界。另记实际双入口合流的位置与次序；原配对零胜时，另遍历公开预算加二的所有可铺树，逐价记录原配对胜解。保留初轨检查取成功路线与所有初轨端口的并集，再核用料、连接和试跑。",
    "窗口优先取枚举胜解；+4无胜解时回退到真实hintTracks/solution见证并注明来源。单车窗口不适用。",
    "共享率统一用格访问次数：起点、出口、固定轨和汇口同时进入总访问与去重使用格；另列实际自铺共用格及自铺访问节省率。单艇借免费轨不会虚增共享。",
    "逐删木箱与普通固定轨均真实重算；汇口另列排除。小幅变化不证明元素必要，无变化仅提示有界冗余候选。",
    "默认省略大段路线坐标；--details输出全轨迹。相同输入与参数可逐字节复现；无真人、当前Godot运行或最优步数认证声明。",
  ];
  const statusCN = {
    "exact-in-bounded-model": "有界精确",
    "deterministic-prefix-sample": "确定性前缀样本",
    "observed-exact-witness": "真实观察",
    "observed-coupled-failure-not-minimum-tier-proof": "新矛盾观察",
    "bounded-coupled-repair-observed-not-human-tier-proof": "共享段联动对照",
    "bounded-only-topology-required-relative-to-G0-single-car-family":
      "同入口拓扑穷举排除",
    "full-budget-forced-entry-change": "全预算同入口零胜解",
    uncertain: "无法唯一判定",
  };
  for (const group of report.groups)
    for (const r of group.levels) {
      r.trap.assessmentZh = statusCN[r.trap.status] || r.trap.status;
      r.connected.assessmentZh = statusCN[r.connected.status];
    }
  function compact(value, property = "") {
    if (property === "ablations")
      return value.map((a) => ({
        kind: a.kind,
        cell: a.cell,
        assessment: a.assessment,
        passRateDelta: a.passRateDelta,
        trapTierDelta: a.trapTierDelta,
        greedyNewlyPasses: a.greedyNewlyPasses,
        connected: {
          status: a.connected.status,
          cutoff: a.connected.cutoff,
          pathCounts: a.connected.pathCounts,
          pathEnumerationComplete: a.connected.pathEnumerationComplete,
          rawPathProduct: a.connected.rawPathProduct,
          denominator: a.connected.denominator,
          success: a.connected.success,
          passRate: a.connected.passRate,
          outcomes: a.connected.outcomes,
          unvisitedPathCombinations: a.connected.unvisitedPathCombinations,
        },
        trap: {
          tier: a.trap.tier,
          status: a.trap.status,
          G0: a.trap.G0.result,
          G1: a.trap.G1?.result ?? null,
        },
      }));
    if (property === "tracks" && value && typeof value === "object")
      return {
        cellCount: Object.keys(value).length,
        maskSha256: createHash("sha256").update(signature(value)).digest("hex"),
        detail: "完整轨道请加 --details",
      };
    if (Array.isArray(value)) {
      if (value.length && Array.isArray(value[0]) && Array.isArray(value[0][0]))
        return {
          pathEdges: value.map((p) => p.length - 1),
          pathSha256: createHash("sha256")
            .update(JSON.stringify(value))
            .digest("hex"),
          detail: "完整路线请加 --details",
        };
      return value.map((v) => compact(v));
    }
    if (value && typeof value === "object")
      return Object.fromEntries(
        Object.entries(value).map(([k, v]) => [k, compact(v, k)]),
      );
    return value;
  }
  await writeFile(
    output,
    JSON.stringify(
      args.includes("--details") ? report : compact(report),
      null,
      2,
    ) + "\n",
  );
  const table = [
    "# 星港编队：确定性关卡健康检查",
    "",
    "每艇从经过共同可达汇口的最短路数到该长度加四步。第六章起先在公开预算全盘上证明每艇可共同铺成的最短路，再开此窗。表中分母为可同铺且符合公开额度的完整盘面数。🔴 表示已有实际通关的长蛇扩窗反例。删减结果、获胜路线与窗口证据见同名 JSON。",
    "",
    "| 题库 | 关卡 | 开放度 | 命中率（胜解/完整盘面） | 范围 | 阶数及证据 | 已知用轨 | 余量 | 预算余量 | 物理共享率 | 自铺共用格 | 最小窗口 | 删减项 | 全盘胜解/盘面 | 末艇 +6/+8 胜解 | 复核标记 |",
    "|---|---|---:|---|---|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---|",
  ];
  for (const g of report.groups)
    for (const r of g.levels) {
      const snake = r.timing.longSnakeProbe;
      const warnings = r.reviewFlags.map(flag => {
        if (flag !== "long-snake-widens-narrow-window") return flag;
        const widened = snake.probes.filter(p => p.wideningWitness).map(p => {
          const witness = p.wideningWitness;
          const cell = witness.widenedCells.reduce((narrowest, next) =>
            snake.baselineTerminalGaps[next] < snake.baselineTerminalGaps[narrowest] ? next : narrowest);
          return `+${p.extraEdges} 步，${snake.baselineTerminalGaps[cell]}→${witness.terminalGaps[cell]} 拍`;
        });
        return `🔴 **长蛇可绕过窄窗**（${widened.join("／")}）`;
      });
      table.push(
        `| ${g.name === "formal" ? `正式${LEVELS.length}关` : g.name === "benchmarks" ? `${g.levels.length}个原型` : g.name === "stop-benchmarks" ? "停靠台标杆" : "指定题目"} | ${r.id} | ${(100 * r.geometry.R_open).toFixed(1)}% | ${r.connected.passRate == null ? "不适用" : (100 * r.connected.passRate).toFixed(2) + "%"} (${r.connected.success}/${r.connected.denominator}) | ${statusCN[r.connected.status]} | ${r.trap.tier ?? "未判定"} · ${r.trap.assessmentZh}${r.extraSearch?.status === "exact-all-simple-path-model" ? "（另有全路径穷举）" : ""} | ${r.cost.knownBestEditableCells} | ${r.cost.S_slack} | ${r.cost.deltaB ?? "—"} | ${(100 * r.sharing.U_share).toFixed(1)}% | ${r.sharing.sharedEditableCellCount} | ${r.timing.minimumWindow ?? "—"}${r.timing.minimumWindowSource === "verified-hintTracks-or-solution-witness" ? "¹" : ""} | ${r.ablations.length} | ${r.fullBudget ? r.fullBudget.wins + "/" + r.fullBudget.layouts : "—"} | ${r.fullBudget ? r.fullBudget.longLast[6].wins + "/" + r.fullBudget.longLast[8].wins : "仅固定其他艇"} | ${warnings.join("；") || "未触发程序标记（非体验通过）"} |`,
      );
    }
  const formalRows=report.groups.find(g=>g.name === "formal")?.levels || [];
  if(formalRows.some(r=>r.stopEvidence)) {
    table.push("", "## C43–C60 完整实测表", "",
      "阶数指所报告原思路的全预算反证与正对照，不是未经试玩的人类推理难度。消融与长蛇均可由同名 JSON 的真实枚举和路径复跑。",
      "", "| 关卡与关名 | 棋盘 / 汇口 / 固定 / 停靠 | 开放度 / 余格 | 预算 / ΔB | 短窗胜/盘 · 命中率 | 全盘胜/盘 · 命中率 | 阶数 / 最紧拍差 | 原思路→胜解配对 · 恢复预算 | 普通轨消融 | 长蛇 +6/+8 胜/盘 | 备用轨对照 |",
      "|---|---|---|---|---|---|---|---|---|---|---|");
    for(const r of formalRows.filter(r=>r.stopEvidence)) {
      const f=r.fullBudget,e=r.stopEvidence,g=r.geometry;
      const recovery=f.relaxedPair?.witness?.budget ?? f.relaxedEntries?.witness?.budget ?? "原预算可赢";
      const originalIdea=f.greedyPair && !f.winningPairs[f.greedyPair] ? "配对"+f.greedyPair
        : f.winsWithGreedyEntries===0 ? "原入口（配对"+f.greedyPair+"）" : "配对"+f.greedyPair;
      const rate=(n,d)=>d?(100*n/d).toFixed(2)+"%":"无分母";
      const snake=n=>f.longLast[n].wins+"/"+f.longLast[n].layouts;
      const preference=r.budgetPreference;
      table.push(`| ${r.id} ${r.title} | ${g.width}×${g.height} / ${g.junctions} / ${g.ordinaryFixed} / ${g.stops} | ${(g.R_open*100).toFixed(1)}% / ${r.cost.S_slack} | ${r.cost.budget} / ${r.cost.deltaB} | ${r.connected.success}/${r.connected.denominator} · ${rate(r.connected.success,r.connected.denominator)} | ${f.wins}/${f.layouts} · ${rate(f.wins,f.layouts)} | ${r.trap.tier} / ${r.timing.minimumWindow} | ${originalIdea}→${Object.keys(f.winningPairs).join("、")} · ${recovery} | ${e.ordinaryFixedControl.wins}/${e.ordinaryFixedControl.layouts}；原胜解失效${e.causalComparison.winnersDisabled}；追尾消失${e.causalComparison.rearEndFailuresRemoved} | ${snake(6)} / ${snake(8)} | ${preference?.status === "one-spare-rail-already-retained" ? "已留1条" : `+1原思路胜${preference?.originalIdeaWins}；建议预算${preference?.preferredBudget}`} |`);
    }
    table.push("", "## 十章曲线（正式关实测）", "", "| 章 | 关数 | 短窗命中率范围 | 2阶 / 3阶 | 预算余量0 / 1 |", "|---|---:|---|---|---|");
    for(let chapter=1;chapter<=10;chapter++) {
      const rows=formalRows.filter(r=>Number(r.id.slice(1))>=(chapter-1)*6+1 && Number(r.id.slice(1))<=chapter*6);
      if(!rows.length)continue;
      const rates=rows.map(r=>r.connected.passRate).filter(v=>v!==null);
      table.push(`| ${chapter} | ${rows.length} | ${(100*Math.min(...rates)).toFixed(2)}%–${(100*Math.max(...rates)).toFixed(2)}% | ${rows.filter(r=>r.trap.tier===2).length} / ${rows.filter(r=>r.trap.tier===3).length} | ${rows.filter(r=>r.cost.deltaB===0).length} / ${rows.filter(r=>r.cost.deltaB===1).length} |`);
    }
    table.push("", "## 停靠台骨架去重", "", ...report.stopGeometryComparisons.map(r=>`- ${r.level}：${r.sameFacilities.length?"重复 "+r.sameFacilities.join("、"):"无重复"}（汇口方向与停靠相对位置、方向联合比较；忽略车号、平移、旋转和镜像）。`));
  }
  const advancedRows = report.groups.flatMap(g => g.levels).filter(r => r.fullBudget?.greedyConfluences);
  if (advancedRows.length) {
    table.push("", "## 高阶章全预算配对对照", "",
      "| 关卡 | 贪心配对 | 保留原配对胜解 | 胜解配对 | 原配对首次可赢的预算 | 原入口胜解 / 恢复预算 | 末艇 +6 胜／连通 | +8 胜／连通 |",
      "|---|---|---:|---|---:|---|---:|---:|");
    for (const r of advancedRows) {
      const f = r.fullBudget;
      const long = extra => f.longLast[extra].wins + "/" + f.longLast[extra].layouts;
      table.push(`| ${r.id} | ${f.greedyPair} | ${f.winningPairs[f.greedyPair] ?? 0} | ${Object.keys(f.winningPairs).join("、")} | ${f.relaxedPair?.witness?.budget ?? "原预算可赢"} | ${f.winsWithGreedyEntries} / ${f.relaxedEntries?.witness?.budget ?? (f.winsWithGreedyEntries ? "原预算可赢" : "未另测入口恢复")} | ${long(6)} | ${long(8)} |`);
    }
  }
  const stopRows = report.groups.flatMap(g => g.levels).filter(r => r.stopEvidence);
  if (stopRows.length) {
    table.push("", "## 一拍停靠台全预算因果对照", "",
      "正式停靠关与 S01/S02 隔离标杆共用官方模型逐盘模拟。普通直轨对照保留免费格与方向，只移除停一拍；报告失去的胜解、被移除的追尾及命中率变化。S01/S02 不采用正式章低命中率门槛。几何路径长度与经过拍数分开报告。",
      "", "| 关卡 | 几何边数 / 实际拍数（车辆数组顺序） | 普通固定直轨全盘胜/连通 | 消融因果 | 预算内反例与恢复 |", "|---|---|---|---|---|");
    for (const r of stopRows) {
      const e = r.stopEvidence;
      const cases = e.counterexamples.map(c => `${c.id}: ${c.actual.code}@${c.actual.tick}（${c.cost}条；停留者 ${c.attempts.filter(a => a.wait).map(a => a.id).join("、") || "无"}）→恢复 ${c.recovery?.code ?? "未验证"}`).join("；");
      table.push(`| ${r.id} | ${e.witness.lengthEdges.join("/")} / ${e.witness.elapsedTicks.join("/")} | ${e.ordinaryFixedControl.wins}/${e.ordinaryFixedControl.layouts} | 胜解失效 ${e.causalComparison.winnersDisabled}；追尾消失 ${e.causalComparison.rearEndFailuresRemoved}；实质变化 ${e.materiallyChangesChallenge} | ${cases} |`);
    }
  }
  const targetRows = report.groups.flatMap(g => g.levels).filter(r => r.qualityTargets);
  if (targetRows.length) table.push("", "## 高阶席位目标", "",
    ...targetRows.map(r => `- ${r.id}：至少 ${r.qualityTargets.minimumConnectedLayouts} 个短窗连通盘面，命中率上限 ${(r.qualityTargets.maximumPassRate*100).toFixed(1)}%；此为制作目标，不等于真人难度验收。`));
  table.push(
    "",
    ...report.method.scopeNotes.map((s) => "- " + s),
    "",
    "¹ +4范围内没有胜解，窗口来自已由官方模型验证的见证，不是假定存在范围内胜解。",
  );
  await writeFile(
    output.replace(/\.json$/, "") + ".md",
    table.join("\n") + "\n",
  );
  console.log(`报告：${output}`);
}
if (
  process.argv[1] &&
  pathToFileURL(resolve(process.argv[1])).href === import.meta.url
)
  await main();
