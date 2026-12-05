import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import {
  analyzeLevel,
  enumerateBounded,
  connectedStats,
  evaluatePaths,
  LIMITS,
} from "./health.mjs";
import { applyStroke } from "../../../godot/source/starport-convoy/model.js";
import { entrySignature, firstPair, visitBudgetLayouts } from "./budget-proof.mjs";
import { compareCampaign, mouthKey, facilityKey, compareStopCampaign, routeEdges, overlap } from "./layout-similarity.mjs";
import { LEVELS } from "../../../godot/source/starport-convoy/levels.js";

const originalChapter = JSON.parse(await readFile(
  new URL("../../../godot/tests/fixtures/legacy/convoy-ch1-levels.json", import.meta.url), "utf8",
));

const tiny = {
  trialId: "test",
  title: "test",
  w: 3,
  h: 2,
  ships: [{ id: "a", x: 0, y: 0 }],
  order: ["a"],
  exit: { x: 2, y: 0 },
  blocks: [],
  fixed: {},
  junctions: {},
  initial: { "0,0": 4, "0,1": 1 },
  budget: null,
  solution: [
    [
      [0, 0],
      [1, 0],
      [2, 0],
    ],
  ],
};

test("initial rails are repairable; actual erase and rebuilding are replayed", () => {
  const r = analyzeLevel(tiny, { ablations: false });
  assert.equal(
    r.initialRepair.status,
    "erase-and-rebuild-replayed-successfully",
  );
  assert.equal(r.initialRepair.initialCells, 2);
  assert.ok(r.initialRepair.changedOrRemovedInitialCells.includes("0,0"));
  assert.equal(r.sharing.U_share, 0);
  assert.equal(r.sharing.sharedEditableCellCount, 0);
  assert.equal(r.trap.tier, 0);
});

test("budget rejection is edit-phase and excluded from connected denominator", () => {
  const l = { ...tiny, budget: 3 };
  const paths = enumerateBounded(l, l.ships[0]),
    s = connectedStats(l, [paths]);
  assert.ok(BigInt(s.budgetRejectedCombinations) > 0n);
  assert.equal(s.denominator, 1);
  assert.equal(s.success, 1);
  assert.equal(
    evaluatePaths(l, [
      [
        [0, 0],
        [0, 1],
        [1, 1],
        [2, 1],
        [2, 0],
      ],
    ]).phase,
    "edit",
  );
  assert.equal(
    s.rawPathProduct,
    (
      BigInt(s.degreeRejectedCombinations) +
      BigInt(s.budgetRejectedCombinations) +
      BigInt(s.compatiblePathCombinations) +
      BigInt(s.unvisitedPathCombinations)
    ).toString(),
  );
});

test("deterministic caps report samples, exact denominator and unvisited combinations", () => {
  const p = enumerateBounded(tiny, tiny.ships[0]);
  assert.ok(p.complete);
  const limits = { ...LIMITS, combinationNodes: 1 };
  const a = connectedStats(tiny, [p], limits),
    b = connectedStats(tiny, [p], limits);
  assert.deepEqual(a, b);
  assert.equal(a.status, "deterministic-prefix-sample");
  assert.equal(a.denominator, 1);
  assert.ok(BigInt(a.unvisitedPathCombinations) > 0n);
  const truncated = enumerateBounded(tiny, tiny.ships[0], {
    ...LIMITS,
    pathsPerShip: 1,
  });
  assert.equal(truncated.complete, false);
  assert.equal(truncated.cutoff, "pathsPerShip");
});

test("bounded failure does not erase valid supplied witness or claim global impossibility", () => {
  const l = originalChapter.find((l) => l.localId === "C05"),
    r = analyzeLevel(l, { ablations: false });
  assert.equal(r.connected.success, 0);
  assert.equal(r.knownWitness.source, "hintTracks");
  assert.ok(r.cost.knownBestEditableCells > 0);
  assert.match(r.cost.status, /global-unproven/);
  assert.equal(
    r.initialRepair.status,
    "erase-and-rebuild-replayed-successfully",
  );
  assert.equal(r.trap.tier, 3);
  assert.equal(r.extraSearch.status, "exact-all-simple-path-model");
  assert.equal(r.trap.sameTopologySuccessfulLayouts, 0);
  assert.ok(r.timing.minimumWindow > 0);
  assert.equal(
    r.timing.minimumWindowSource,
    "verified-hintTracks-or-solution-witness",
  );
});

test("every crate and ordinary fixed rail receives an ablation; junction aliases stay separate", () => {
  const l = originalChapter.find((l) => l.localId === "C02"),
    r = analyzeLevel(l);
  const ordinary = Object.keys(l.fixed).filter((k) => !l.junctions[k]);
  assert.equal(r.ablations.length, l.blocks.length + ordinary.length);
  assert.deepEqual(
    r.ablations.filter((a) => a.kind === "ordinary-fixed").map((a) => a.cell),
    ordinary.sort(),
  );
  assert.deepEqual(
    r.exclusions.junctions.map((j) => j.cell),
    Object.keys(l.junctions),
  );
  assert.ok(r.ablations.every((a) => a.connected.denominator >= 0));
});

test("known three benchmarks validate with exact official simulation", async () => {
  const trials = JSON.parse(
    await readFile(new URL("./levels.json", import.meta.url)),
  );
  for (const l of trials)
    assert.equal(evaluatePaths(l, l.solution).code, "success", l.trialId);
});

test("explicit maxEdges and maxExtra enumerate beyond the common +4 band", () => {
  const l = LEVELS.find((l) => l.localId === "C05"),
    ship = l.ships[1];
  const bounded = enumerateBounded(l, ship);
  const full = enumerateBounded(
    l,
    ship,
    LIMITS,
    l.w * l.h - l.blocks.length - l.ships.length,
  );
  const extra = enumerateBounded(l, ship, { ...LIMITS, maxExtra: 20 });
  assert.ok(full.complete);
  assert.ok(full.paths.length > bounded.paths.length);
  assert.deepEqual(full.paths, extra.paths);
});
test("shared segment repair is replayed, not misclassified as topology reversal", async () => {
  const original = JSON.parse(await readFile(new URL(
    "../../../docs/review/level-design-staging/starport-convoy/levels/ch3-c14.json", import.meta.url)));
  let tracks = original.initial;
  for (const op of original.routes) {
    const edit = applyStroke(original, tracks, op.cells, {erase: !!op.erase});
    assert.ok(edit.ok);
    tracks = edit.tracks;
  }
  const r = analyzeLevel({...original, hintTracks: tracks}, {ablations: false});
  assert.equal(r.trap.tier, 2);
  assert.deepEqual(r.trap.coupledRepair.changedShips, ["a", "b"]);
  assert.ok(
    r.trap.coupledRepair.isolatedRepairs.every(
      (e) => e.result.code !== "success",
    ),
  );
  assert.equal(r.trap.coupledRepair.combinedResult.code, "success");
});

test("routed baseline excludes the C30 bypass and retains alternative merge choices", async () => {
  const trials = JSON.parse(await readFile(new URL("./levels.json", import.meta.url)));
  const c = trials.find((l) => l.trialId === "C30");
  const bank = enumerateBounded(c, c.ships[0]);
  assert.equal(bank.independentMinimum, 6);
  assert.equal(bank.minimum, 8);
  assert.ok(bank.paths.every((p) => p.some((q) => c.junctions[q.join(",")])));
  assert.ok(bank.paths.some((p) => p.length - 1 === 12));
  const b = trials.find((l) => l.trialId === "C21");
  const alternatives = enumerateBounded(b, b.ships[1]);
  assert.ok(alternatives.paths.some((p) => p.some((q) => q.join(",") === "1,2")));
  assert.ok(alternatives.paths.some((p) => p.every((q) => q.join(",") !== "1,2")));
  assert.match(alternatives.routing.status, /joint-topology-unproven/);
  const single = enumerateBounded(tiny, tiny.ships[0]);
  assert.equal(single.minimum, single.independentMinimum);
  assert.equal(single.routing.rule, "single-ship-unrestricted");
});

test("a junction inaccessible to another ship cannot supply the routed baseline", () => {
  const l = { ...tiny, w: 5, h: 3, blocks: [[1, 1]], fixed: {}, initial: {},
    ships: [{ id: "a", x: 0, y: 0 }, { id: "b", x: 0, y: 2 }],
    order: ["a", "b"], exit: { x: 4, y: 1 },
    junctions: { "1,0": { inputs: ["W", "S"], output: "E" },
      "3,1": { inputs: ["N", "W"], output: "E" } } };
  const bank = enumerateBounded(l, l.ships[0]);
  assert.ok(!bank.routing.alternatives.includes("1,0"));
  assert.ok(bank.routing.alternatives.includes("3,1"));
  assert.ok(bank.paths.every((p) => p.some((q) => q.join(",") === "3,1")));
});

test("C30 long snakes widen the last interval, while budget 18 rejects the same controls", async () => {
  const trials = JSON.parse(await readFile(new URL("./levels.json", import.meta.url)));
  const l = trials.find((l) => l.trialId === "C30");
  const open = analyzeLevel(l, { ablations: false });
  assert.equal(open.connected.status, "exact-in-bounded-model");
  assert.equal(open.connected.success, 252);
  assert.equal(open.connected.denominator, 3055);
  assert.ok(open.routingJointEvidence.ships.every((s) => s.certifiedIndividualMinimum));
  assert.deepEqual(open.routingJointEvidence.ships.map((s) => s.minimumEdges), [8, 8, 7]);
  assert.ok(open.reviewFlags.includes("long-snake-widens-narrow-window"));
  const probe = open.timing.longSnakeProbe;
  assert.equal(probe.required, true);
  assert.equal(probe.shortDetourWidened, true);
  assert.equal(probe.shortDetourControls[1].wideningWitness.terminalGaps["3,4"], 3);
  assert.equal(probe.baselineTerminalGaps["3,4"], 1);
  assert.deepEqual(probe.probes.map((p) => p.targetEdges), [14, 16]);
  assert.deepEqual(probe.probes.map((p) => p.wideningWitness.terminalGaps["3,4"]), [5, 7]);
  assert.ok(probe.probes.every((p) => p.complete));
  const tight = analyzeLevel({ ...l, budget: 18 }, { ablations: false });
  assert.equal(tight.timing.longSnakeProbe.widened, false);
  assert.equal(tight.timing.longSnakeProbe.budgetBlockedWidening, true);
  for (const row of tight.timing.longSnakeProbe.probes) {
    assert.equal(row.outcomes.budget, row.pathCount);
    assert.equal(row.budgetBlockedWitness.result.phase, "edit");
    assert.equal(row.budgetBlockedWitness.relaxedResult.code, "success");
  }
});

test("two-ship timing can also widen, and sampled snake failures stay uncertain", async () => {
  const trials = JSON.parse(await readFile(new URL("./levels.json", import.meta.url)));
  const l = trials.find((l) => l.trialId === "C09");
  const r = analyzeLevel(l, { ablations: false });
  assert.equal(r.timing.longSnakeProbe.widened, true);
  assert.equal(r.timing.longSnakeProbe.probes[0].wideningWitness.terminalGaps["3,2"], 4);
  const { probeLongSnake } = await import("./health.mjs");
  const sampled = probeLongSnake(l, r.bestWitness,
    { ...LIMITS, traversalPerShip: 1 }, l.ships.map((s) => enumerateBounded(l, s)));
  assert.equal(sampled.status, "uncertain-capped-probe");
  assert.ok(sampled.probes.every((p) => !p.complete && p.cutoff === "traversalPerShip"));
});

test("C01–C12 meet their chapter gates with no +6/+8 finish even if all other ships reroute", () => {
  for (const level of LEVELS.slice(0, 12)) {
    const report = analyzeLevel(level);
    const label = level.localId;
    assert.deepEqual(report.reviewFlags, [], label);
    assert.ok(report.geometry.R_open >= 0.55 && report.cost.S_slack >= 6, label);
    assert.ok(level.blocks.length <= 4, label);
    assert.ok(report.ablations.every(a => a.assessment === "changes-bounded-behavior"), label);
    const pass = report.connected.passRate;
    const firstChapter = level.chapterId === 1;
    assert.ok(firstChapter ? pass >= 0.2 && pass <= 0.4 : pass >= 0.1 && pass <= 0.25, label);
    assert.equal(level.budget == null, level.id <= 4, label);
    if (level.budget != null) {
      assert.ok(report.cost.deltaB >= (level.id === 12 ? 0 : 1), label);
      assert.ok(report.cost.deltaB <= (level.id === 12 ? 1 : 2), label);
    }
    // A simple route cannot use more distinct cells than the board. With a
    // budget, add every free fixed cell to obtain a safe upper bound on length.
    const free = new Set([...Object.keys(level.fixed), ...Object.keys(level.junctions)]);
    const maxEdges = level.budget == null
      ? level.w * level.h - level.blocks.length - level.ships.length
      : level.budget + free.size - 1;
    const banks = level.ships.map(ship => enumerateBounded(level, ship, LIMITS, maxEdges));
    assert.ok(banks.every(bank => bank.complete), label);
    const all = connectedStats(level, banks);
    assert.equal(all.status, "exact-in-bounded-model", label);
    assert.equal(all.best.cost, report.cost.knownBestEditableCells, label);
    assert.equal(all.success, report.connected.success, label);
    const last = level.ships.findIndex(ship => ship.id === level.order.at(-1));
    for (const extra of [6, 8]) {
      const candidates = banks.map((bank, i) => i !== last ? bank : {
        ...bank, paths: bank.paths.filter(path => path.length - 1 === bank.minimum + extra),
      });
      const withLongLastShip = connectedStats(level, candidates);
      assert.equal(withLongLastShip.status, "exact-in-bounded-model", label);
      assert.equal(withLongLastShip.success, 0, label);
    }
    if (level.id === 12) {
      assert.equal(report.trap.tier, 3);
      assert.equal(report.trap.sameTopologySuccessfulLayouts, 0);
    }
  }
});

test("the original thirty released geometries meet chapter gates under full-board rerouting", () => {
  for (const l of LEVELS.slice(0,30)) {
    const r = analyzeLevel(l, {fullBudget: true});
    const id = l.localId, full = r.fullBudget;
    assert.equal(l.revision, 2, id);
    assert.deepEqual(r.reviewFlags, [], id);
    assert.equal(full.inWindowWins, r.connected.success, id);
    assert.equal(full.inWindowLayouts, r.connected.denominator, id);
    assert.equal(full.minimumPaid, r.cost.knownBestEditableCells, id);
    assert.ok(full.wins > 0 && r.cost.S_slack >= 6, id);
    for (const probe of Object.values(full.longLast)) assert.equal(probe.wins, 0, id);
    assert.equal(r.timing.longSnakeProbe.widened, false, id);
    assert.ok(r.geometry.R_open >= (l.id <= 12 ? .55 : .60), id);
    assert.equal(l.budget == null, l.id < 5, id);
    if (l.id <= 12) continue;
    assert.ok(l.blocks.length <= 3, id);
    assert.ok(l.w >= 5 && l.h >= 5 && l.w <= 7 && l.h <= 7, id);
    const third = l.chapterId === 3, fifth = l.chapterId === 5;
    const range = fifth ? (l.id === 28 ? [.04,.06] : [0,.05]) : [.05,.15];
    assert.ok(r.connected.passRate >= range[0] && r.connected.passRate <= range[1], id);
    const delta = r.cost.deltaB;
    if (third) {
      assert.equal(l.ships.length, 3, id);
      assert.equal(Object.keys(l.junctions).length, 2, id);
      assert.ok(l.w <= 6 && l.h <= 6, id);
      assert.ok(delta >= (l.id === 18 ? 0 : 1) && delta <= (l.id === 18 ? 1 : 2), id);
      assert.equal(r.trap.tier, 2, id);
      assert.ok(full.winsWithGreedyEntries > 0, id);
      assert.equal(full.winsWithOneLongerBranch, 0, id);
    } else {
      assert.ok(delta >= 0 && delta <= 1, id);
      assert.ok([2,3].includes(r.trap.tier), id);
      if (!fifth) assert.ok(l.w <= 6 && l.h <= 6, id);
    }
    if (l.id === 16) assert.equal(delta, 2);
    if (l.id === 22) assert.equal(delta, 1);
    if (l.id === 24) assert.equal(delta, 0);
    if ([25,26].includes(l.id)) {
      assert.equal(r.trap.tier, 2, id);
      assert.equal(full.winsWithOneLongerBranch, 0, id);
    }
    if ([27,30].includes(l.id)) assert.equal(l.w, 7, id);
    if (l.id === 28) assert.deepEqual([l.w,l.h], [5,5]);
    if ([24,27,29].includes(l.id)) {
      assert.equal(r.trap.tier, 3, id);
      assert.equal(full.winsWithGreedyEntries, 0, id);
      assert.ok(full.greedyPair && !full.winningPairs[full.greedyPair], id);
    }
    for (const a of r.ablations) {
      assert.equal(a.assessment, "changes-bounded-behavior", id);
      const variant = structuredClone(l);
      if (a.kind === "crate") variant.blocks = variant.blocks.filter(p => p.join(",") !== a.cell);
      else delete variant.fixed[a.cell];
      let wins = 0;
      visitBudgetLayouts(variant, paths => { if (evaluatePaths(variant, paths).code === "success") wins++; });
      assert.ok(wins === 0 || Math.abs(a.passRateDelta) >= .04 || a.trapTierDelta !== 0, id);
    }
  }
});

test("relaxing the published allowance restores the authored alternative routes", async () => {
  const golden = JSON.parse(await readFile(new URL(
    "../../../godot/tests/fixtures/stage1-convoy.json", import.meta.url)));
  for (const id of [20,24,27,29,31,32,33,35,36,37,38,39,41,42]) {
    const l = LEVELS[id - 1], [control] = golden.levels[id - 1].designControls;
    const r = analyzeLevel(l, {ablations: false, fullBudget: true});
    assert.ok(control.budget > l.budget);
    assert.equal(evaluatePaths(l, control.paths).code, "budget", l.localId);
    const relaxed = {...l, budget: control.budget};
    let tracks = {...relaxed.initial};
    // Initial silver is editable. Clear incompatible connections using
    // the same gestures available on the board before replaying the control.
    const desired = evaluatePaths(relaxed, control.paths).tracks;
    for (const cell of Object.keys(relaxed.initial)) {
      if (!((tracks[cell] ?? 0) & ~(desired[cell] ?? 0))) continue;
      const edit = applyStroke(relaxed, tracks, [cell.split(",").map(Number)], {erase:true});
      assert.ok(edit.ok, l.localId);
      tracks = edit.tracks;
    }
    for (const path of control.paths) {
      const edit = applyStroke(relaxed, tracks, path);
      assert.ok(edit.ok, l.localId);
      tracks = edit.tracks;
    }
    const outcome = evaluatePaths(relaxed, control.paths);
    assert.deepEqual(tracks, outcome.tracks);
    assert.equal(outcome.code, "success", l.localId);
    assert.equal(Object.keys(tracks).length, control.budget);
    if (id === 20) {
      const arrival = Object.fromEntries(l.ships.map(ship =>
        [ship.id, outcome.result.frames.find(f => f.arrivals.includes(ship.id)).tick]));
      assert.deepEqual(arrival, golden.levels[id - 1].arrivalTicks);
    } else {
      assert.equal(firstPair(l, control.paths), r.fullBudget.greedyPair, l.localId);
      assert.equal(r.fullBudget.winningPairs[r.fullBudget.greedyPair] ?? 0, 0);
      if (control.kind === "original-entry")
        assert.equal(entrySignature(l,control.paths), r.fullBudget.greedyEntries, l.localId);
    }
  }
});

test("the six advanced boards retain complete budgets, positive controls and genuine confluences", () => {
  const chapter = LEVELS.filter(l => l.chapterId === 6);
  assert.deepEqual(chapter.map(l => l.id), [31,32,33,34,35,36]);
  let proved = 0;
  for (const l of chapter) {
    const id = l.localId;
    const r = analyzeLevel(l, {fullBudget: true}), full = r.fullBudget;
    assert.equal(l.chapterId, 6, id);
    assert.deepEqual(l.ships.map(s => s.id), ["a","b","c"], id);
    assert.ok(l.w <= 7 && l.h <= 7 && l.blocks.length <= 2, id);
    assert.ok(r.geometry.R_open >= .85 && r.cost.S_slack >= 8, id);
    assert.ok(r.cost.deltaB >= 0 && r.cost.deltaB <= 1, id);
    assert.deepEqual(r.reviewFlags, [], id);
    assert.equal(r.connected.status, "exact-in-bounded-model", id);
    assert.ok(r.connected.denominator >= 100 && r.connected.passRate <= .035, id);
    assert.equal(full.inWindowLayouts, r.connected.denominator, id);
    assert.equal(full.inWindowWins, r.connected.success, id);
    assert.equal(full.minimumPaid, l.budget - r.cost.deltaB, id);
    assert.equal(r.timing.minimumWindow, 1, id);
    for (const extra of [6,8]) assert.equal(full.longLast[extra].wins, 0, id);
    assert.ok(r.trap.tier >= 2 && full.winsWithOneLongerBranch === 0, id);
    if (r.trap.tier === 3) {
      assert.equal(full.winsWithGreedyEntries, 0, id);
      assert.ok(full.greedyPair && !full.winningPairs[full.greedyPair], id);
      const w = full.relaxedPair.witness;
      assert.ok(w.budget > l.budget && w.budget <= l.budget + 2, id);
      assert.equal(firstPair(l,w.paths), full.greedyPair, id);
      assert.equal(evaluatePaths(l,w.paths).code, "budget", id);
      assert.equal(evaluatePaths({...l,budget:w.budget},w.paths).code, "success", id);
      proved++;
    }
    if ([32,36].includes(l.id)) {
      assert.equal(Object.keys(l.junctions).length, 3, id);
      assert.ok(!Object.hasOwn(full.winningConfluences, full.greedyConfluences.join(" → ")), id);
      assert.ok(Object.keys(full.winningConfluences).every(k => k.split(" → ").length === 2), id);
    }
    if (l.id === 33) {
      const fixed = Object.keys(l.fixed);
      assert.equal(fixed.length, 1);
      const visitors = paths => l.ships.filter((s,i) => paths[i].some(p => p.join(",") === fixed[0])).map(s => s.id);
      assert.ok([3,6,9,12].includes(l.fixed[fixed[0]]), "C33 donates a bend");
      const greedyOwners = visitors(r.trap.G0.paths);
      assert.equal(greedyOwners.length, 1);
      const owners = new Set();
      visitBudgetLayouts(l, paths => { if (evaluatePaths(l,paths).code === "success") owners.add(visitors(paths).join("+")); });
      assert.equal(owners.size, 1);
      const [newOwner] = owners;
      assert.ok(l.ships.some(s => s.id === newOwner) && newOwner !== greedyOwners[0], "Every winner gives the free bend to a different car");
      const variant = {...l,fixed:{}};
      let wins = 0;
      visitBudgetLayouts(variant,paths => { if (evaluatePaths(variant,paths).code === "success") wins++; });
      assert.equal(wins,0);
    }
    if (l.id === 31) {
      visitBudgetLayouts(l, paths => {
        if (evaluatePaths(l,paths).code !== "success") return;
        const third = paths[2].map(p => p.join(","));
        // Changing the pair alone still leaves two separate timing problems.
        assert.equal(third.indexOf("2,3"), 4);
        assert.equal(third.indexOf("4,1") - third.indexOf("2,3"), 6);
      });
    }
    if ([32,36].includes(l.id)) {
      const spare = l.id === 32 ? "2,1" : "4,2";
      let shortThird = 0;
      visitBudgetLayouts(l,paths => {
        const correctButShort = l.id === 36 && firstPair(l,paths) === "a+b" && paths[2].length - 1 <= 7;
        if (correctButShort) shortThird++;
        if (evaluatePaths(l,paths).code !== "success") return;
        assert.ok(!correctButShort, "C36 needs an independent second repair after pairing");
        const visitors = paths.filter(path => path.some(p => p.join(",") === spare)).length;
        assert.equal(visitors, l.id === 32 ? 1 : 0, "third mouth is a borrowed passage in C32 and unused in C36");
      });
      if (l.id === 36) assert.equal(shortThird,98);
    }
    if (l.id === 34) assert.equal(r.trap.tier, 2);
    if (l.id === 35) assert.equal(full.winsKeepingInitial, 0, id);
    if (l.id === 36) {
      assert.deepEqual([l.w,l.h,r.trap.tier],[7,7,3]);
      assert.ok(r.connected.passRate <= .02);
    }
  }
  assert.ok(proved >= 4);
});

test("revised and new boards have distinct directed junctions and winning track geometry", async () => {
  const {level:retired} = JSON.parse(await readFile(new URL(
    "../../../godot/tests/fixtures/legacy/convoy-c33-revision2.json", import.meta.url)));
  const original = LEVELS[28];
  assert.equal(mouthKey(original), mouthKey(retired), "reproduce the reported C29 / old C33 collision");
  assert.equal(overlap(routeEdges(original),routeEdges(retired)).ratio, .95);
  const checks = compareCampaign(LEVELS, retired);
  assert.deepEqual(checks.map(r => r.level), ["C33","C37","C38","C39","C40","C41","C42"]);
  for (const r of checks) {
    assert.deepEqual(r.sameMouths, [], r.level + ": directed junction geometry including reflections");
    assert.ok(r.closest.ratio < .8, r.level + ": more than one in five edges differs even from the closest witness");
  }
});

test("chapter seven has five mandatory pair reversals and a two-step breather", () => {
  const chapter = LEVELS.filter(l => l.chapterId === 7);
  assert.deepEqual(chapter.map(l => l.id), [37,38,39,40,41,42]);
  for (const l of chapter) {
    const r = analyzeLevel(l, {fullBudget:true}), f = r.fullBudget, tag = l.localId;
    assert.deepEqual(l.ships.map(s => s.id), ["a","b","c"], tag);
    assert.ok(l.blocks.length <= 1 && l.w <= 7 && l.h <= 7 && r.geometry.R_open >= .85 && r.cost.S_slack >= 8, tag);
    assert.ok(r.cost.deltaB >= 0 && r.cost.deltaB <= 1 && f.minimumPaid + r.cost.deltaB === l.budget, tag);
    assert.deepEqual(r.reviewFlags, [], tag);
    assert.equal(r.connected.status, "exact-in-bounded-model", tag);
    assert.ok(r.connected.denominator >= 100 && r.connected.passRate <= ([39,42].includes(l.id) ? .02 : .035), tag);
    assert.equal(r.connected.denominator, f.inWindowLayouts, tag);
    assert.equal(r.connected.success, f.inWindowWins, tag);
    assert.ok(f.wins > 0 && f.longLast[6].wins === 0 && f.longLast[8].wins === 0, tag);
    assert.equal(r.trap.tier, l.id === 40 ? 2 : 3, tag);
    assert.equal(f.winsWithOneLongerBranch, 0, tag);
    if (l.id === 40) {
      assert.ok(Object.keys(l.initial).length && f.winsKeepingInitial > 0, "the short starting rail really can stay");
    } else {
      assert.equal(f.winsWithGreedyEntries, 0, tag);
      assert.ok(f.greedyPair && !f.winningPairs[f.greedyPair], tag);
      const positive = f.relaxedPair.witness;
      assert.ok(positive.budget > l.budget && positive.budget <= l.budget + 2, tag);
      assert.equal(firstPair(l, positive.paths), f.greedyPair, tag);
    }
    for (const a of r.ablations.filter(a => a.kind === "crate"))
      assert.equal(a.assessment, "changes-bounded-behavior", tag);
  }
});

// The optional facility is tested on isolated boards, alongside the campaign gates.
await import("./stop-health.test.mjs");

test("chapter seven keeps its route lessons and C42's equal-price exchange", async () => {
  // These are observations on *all* winning connected routes, independent of hints.
  const occupancy = {
    37:{"1,3":"a", "3,1":"bc"},
    38:{"3,4":"a"},
    39:{"2,2":"bc", "4,5":"abc"},
    41:{"5,2":"b", "5,5":"ac"},
    42:{"2,1":"a", "3,2":"ac", "4,4":"abc"},
  };
  for (const [id, cells] of Object.entries(occupancy)) {
    const l = LEVELS[Number(id)-1];
    visitBudgetLayouts(l, paths => {
      if (evaluatePaths(l, paths).code !== "success") return;
      for (const [cell,ids] of Object.entries(cells)) {
        const occupants = l.ships.filter((s,i) => paths[i].some(p => p.join(",") === cell));
        assert.equal(occupants.map(s => s.id).join(""), ids, l.localId + " " + cell);
      }
    });
  }
  const fixtures = JSON.parse(await readFile(new URL("../../../godot/tests/fixtures/stage1-convoy.json", import.meta.url)));
  const l = LEVELS[41], entry = fixtures.levels[41];
  const tracePaths = strokes => strokes.map(op => op.cells);
  const win = tracePaths(entry.routes), bad = tracePaths(entry.counterexamples[1].routes);
  const success = evaluatePaths(l, win), failed = evaluatePaths(l, bad);
  assert.equal(success.code, "success");
  assert.equal(failed.code, "collision");
  assert.equal(Object.keys(success.tracks).length, 20);
  assert.equal(Object.keys(failed.tracks).length, 20);
  assert.equal(entrySignature(l,win), entrySignature(l,bad));
  const segments = p => {
    const first = p.findIndex(q => q.join(",") === "3,2"), last = p.findIndex(q => q.join(",") === "4,4");
    return [last-first, p.length-1-last];
  };
  assert.deepEqual(segments(bad[0]), [3,5]);
  assert.deepEqual(segments(win[0]), [5,3]);
  assert.deepEqual(win.map((p,i) => p.length-bad[i].length), [0,-2,0]);
});


test("stop skeleton ignores labels, rotation, reflection and translation but retains stop relationships", () => {
  const original = {junctions:{"1,1":{inputs:["W","N"],output:"E"}}, stops:{"3,1":10}};
  const reflected = {junctions:{"5,7":{inputs:["E","N"],output:"W"}}, stops:{"3,7":10}};
  const rotated = {junctions:{"3,4":{inputs:["N","E"],output:"S"}}, stops:{"3,6":5}};
  assert.equal(facilityKey(original), facilityKey(reflected));
  assert.equal(facilityKey(original), facilityKey(rotated));
  assert.notEqual(facilityKey(original), facilityKey({...original, stops:{"4,1":10}}));
  assert.notEqual(facilityKey(original), facilityKey({...original, stops:{"3,1":5}}));
  assert.notEqual(facilityKey(original), facilityKey({...original, stops:{}}));
  const duplicate = compareStopCampaign([
    {...original,id:1,localId:"C01"}, {...reflected,id:43,localId:"C43"},
    {...rotated,id:44,localId:"C44"},
  ]);
  assert.deepEqual(duplicate.map(r => r.sameFacilities), [["C01"],["C01","C43"]]);
});
