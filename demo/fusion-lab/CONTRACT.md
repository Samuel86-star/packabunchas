# Fusion lab — module contract

This isolated lab includes the original three user-approved experimental missions in `docs/game-design/research/proposals/ten-game-integration.html`. It does not replace production or read its save. Retain actual geometry and decision constraints; no scripted correct-button substitutes.

Each mode is one ES module exporting `game` and named pure helpers for tests:

- `game.id`, `title`, `kicker`, `goal`, `instructions` (array of short strings), `height` (logical canvas height, width always 360).
- `game.create()` returns JSON-serializable state, without history or DOM. `game.reduce(state, action)` returns `{state,message}`; valid actions return a new state, rejected/no-op actions return the SAME input reference. Never mutate input. Controller owns undo/reset/save and selection.
- `game.complete(state)`, `game.status(state)` (short sentence), `game.hint(state)` (first an observation; on a repeated press a mode may name the concrete current step. It never performs the move, never consumes history).
- `game.controls(state,selected)` returns `[{id,label,action,disabled?}]` for visible accessible DOM buttons, min44px. No undo/reset/hint here (shared controller). Actions must include all information, and invalid actions must be rejected by reducer too.
- `game.draw(ctx,state,{selected,assets})` draws within 360 × height and returns hit regions `[{id,x,y,w,h,contains?}]`. `contains(x,y)` optional exact polygon membership; last region wins overlapping hits. Hit records may include JSON-safe geometry fields. `assets.sky`/`assets.paper` are loaded images, optional. Canvas base is drawn by shell; module draws task. Text font `Journal, serif`, warm ink. No blue/green digital UI. No hard internal grid on living companions.
- `game.pointer(state,{selected,hit,drop,from,to,drag})` returns `{selected,action?}`. Coordinates logical canvas pixels. `hit`/`drop` are string IDs or null. `from`/`to` `{x,y}`. drag threshold 6px. Handler must support select-then-controls and touch dragging. Invalid drag no teleport. Controller updates selected and invokes reducer if action exists.
- `game.describe(state)` optional extra visible geometry/selection metadata for `render_game_to_text`.
- `game.solution` optional array of actual reducer actions from initial state, only used by Node tests (not auto-play UI). No forced sequence/win flag; completion derived from real state.

No browser imports/top-level DOM in mode modules: node:test imports them. All geometry, transforms, collision, win predicates deterministic. Export a solution for regression, plus test meaningful illegal moves / recovery; shared controller deep-clones history, persists state+history per mode under unique `packabunchas-fusion-lab` key. Full undo after win and across dependencies required. Initial content may be an authored adaptation, not a full replica of the original game. Document original rules preserved and unavailable details honestly.

Ownership: root owns shell, breakfast.js, shared controller, integration tests and docs. Warehouse agent owns warehouse.js and warehouse.test.js only; window agent owns window.js and window.test.js only. No shared-file edits by agents.

## Deepening experiments

User authorized deeper playable prototypes and a broad interstellar fusion world, not confinement to cabin/packing/home restoration. Preserve the original three games. New independent ids: `salvage`, `workshop`, `supply`. Same API, optional `game.finish` completion message and controls' `quick:true` route selected-object actions to floating toolbar. Controller will integrate all six; no module may write production saves. New game state must be serializable and history supplied only by shared controller. Only view changes may return `history:false`.

Current ownership: salvage agent owns salvage.js and fusion-salvage.test.js; workshop agent owns workshop.js and fusion-workshop.test.js. Root owns supply.js, controller/navigation, docs, shared tests and integration. Agents may read/reuse existing pure helpers but must not edit original three modules. Deliver actual legal solution(s), counterexamples showing the new decisions matter, truthful adaptation limits and hit coordinates for browser checks.

## Independent activities

Ordered implementation: synthesis (single-use overwrite materials), imaging (picture adjacency and explicit two-size adaptation), stockroom (finite independent inventory and continuous stroke placement). Existing six retained. The controller now supplies optional pointer `path` (logical points); preview reducers are pure and never persist. Optional `beginGesture`, `feedback(before,after)` and `suspendFeedback` support user-initiated short audio; preview feedback has no model effects. Pointer cancel, page hide and mode switch drop the pending gesture. Release commits the complete path as one undo entry. New modules and shared shell owned by root; agents own only their named browser scripts/screens.

## Repair, relic and race

Independent modules: repair creates new coloured material from selected board cells; relic uses real 3D capsule geometry with deterministic constrained motion; race is a voluntary timed personal-record mode. Existing modes keep their contracts.

Optional clock hooks used only by race: `clock:true`; `tick(state, nowMs)` returns the new state; the shell supplies absolute `Date.now()` in reducer actions and ticks running sessions even when another task is visible. `undoSession(session, nowMs)` restores geometry without rewinding elapsed time, `canUndo(state)` controls availability, `reset(state)` preserves compatible personal bests. Race returns `history:false` and owns its geometry history and event record. Mode switching, page hide and reload preserve absolute deadlines; time cannot be restored with shared undo. Preview calls pass the same clock but never persist speculative scores.

`window.advanceTime(ms)` advances only isolated `?test=1` clocks; ordinary URLs continue to use real wall time. This is local practice timing, not a server-verified competition. Other modes' shared full-state undo and free recovery remain unchanged.

## Action programming and creation

`gravity` separates `aim` (history:false, no crystals/resources consumed) from atomic `execute`. An aim may return `previewValid:false`; shell draws the proposed preview with rejection feedback, without persisting during a gesture. Selection/pointer cancellation never executes tools.

`phase` checks every intermediate grid position for translation, but only the endpoint of its explicitly permitted phase rotations/mirrors. These semantics intentionally differ from physical continuous-collision modes.

`forge` stores authored polygons and poses as a local solvability witness. Publishing hides seams, scatters seven pieces, and coverage is geometric rather than exact pose matching. Controls can request `input:true,prompt,value` for a user-entered name. `resetText`/`resetConfirm` clarify that restart preserves saved works; `reset(state)` owns that policy. No online publication is implied by the internal `publish` action name.


## Linked space, persistent inventory, programs and living layouts

`probes` applies identical translation to two probes atomically; checks both full paths and independent axis gates. `picking` conserves scheduled/shelf/shipped cargo across orders, requires complete exit and unobstructed full entry paths; restock precedes the next order. `program` stores one ordered template program and applies it unchanged to all visible samples; report inspection is readonly, edit discards reports and retains the program. `habitat` preserves original FRIENDS geometry and scale, requires connected empty circulation, derives living responses from actual layout/facing and saves one work per theme.

Optional `animate:true` receives a pure `{type:'step'}` every two seconds only while visible and not dragging. These changes return `history:false`; they neither add moves nor write localStorage on each frame. They are captured in the next normal save. Habitat changes only its observation frame, never poses; this is finite ambient feedback, not autonomous pathfinding.

Shared-shell rules for every mode: committed history is capped at 200 entries with the truncation count kept in `session.dropped` and preserved across save/reload. A save that fails to parse pauses writing instead of overwriting the unreadable bytes; the footer shows a clear-and-restart button. `window` blur ends a pending gesture, like pointer cancel and page hide. An optional `marker(ctx,{state,preview,selected,hit,from,to,action,legal})` hook lets a mode draw its own landing indication during a drag; returning truthy suppresses the generic pointer circle, and the hook must not change the model. `game.pointer` may return `message` to explain why a gesture was refused; the shell shows it verbatim.

## Standalone real-player duel

`duel/` uses Node's HTTP service on loopback8778 and is not a shared-shell mode. `model.js` owns deterministic board legality. `rooms.js` owns two real seats, authenticated tokens, authoritative boards/start/winner, revisions, strict sequence/round checks and a two-hour inactivity expiry. The latest identical command may be replayed idempotently; a reused sequence carrying a different payload returns409. Client stale polls are scoped to the identity object that issued them. SessionStorage preserves one seat across refresh, never includes secrets in diagnostic output. Opponent geometry is hidden until review; a known disconnected opponent yields an unranked result. Server restart clears rooms; no public matchmaking or persistence is implied.

Run `node demo/fusion-lab/duel/server.mjs`; static whitelist exposes only necessary public assets. Server accepts bounded same-origin JSON commands; it never trusts a client-supplied completion/winner. Undo changes geometry but not the start time. A loser can continue practice; both players must ready for another puzzle. Explicit leave closes the room. The default local URLs are for this machine, not iPhone or Internet invitations.

## Functional networks, evidence, optics and assembly

New independent ids: `hexnet`, `atlas`, `optics`, `assembly`. All use shared full-state history/save. Controls stay below the canvas (`quick:false`) to preserve inspection space.

`hexnet` uses axial hex geometry and reciprocal six-direction ports. Complete requires full packing plus a fresh network report reaching both plants. Trace cursor changes return `history:false`; editing clears report. Plant highlights follow the displayed traversal layer, not the report's final count.

`atlas` merges source-image neighbours into rigid groups, including bridges between groups. Map access never requires all cards assembled. Geometric evidence compares player-marked actual landmarks by relative displacement, requires the photo evidence to share a group, and accepts early location before all six cards join. It does not check a secret candidate id or auto-mark the ruin.

`optics` keeps the seven actual tangram polygons and physical silver edge indices under transforms. Coverage alone is insufficient: a fresh geometric ray trace must exit and hit both receivers. Vertex/grazing ambiguity, loops and trace limits reject success. Trace inspection is readonly and uses only the visible segments for receiver lighting.

`assembly` uses real 3D capsule geometry and conservative continuous collision. The public +X pull test moves an unheld load or records a geometric hold proof. Completion checks that recorded geometry and actual subsequent release; translating the frame/load off allowed service axes invalidates the proof. Pin withdrawal and gap realignment are actual motions, not staged unlock flags. Holding concerns a clamped fixture and stated direction only, not strength or unrestricted physics.

## Standalone cooperative building

`coop/` uses loopback8779 and separate two-seat session identity; it is not a shared-shell mode. Model owns exactly four uniquely identified pieces, owner/public-tray location, rotations, and two boards. Server derives acting seat from token; client cannot forge ownership, board, shape or completion. Request markers never transfer material. A placed module must return to its owner's inventory before offering; claim cannot duplicate it.

Rooms own global history, revision and per-seat sequence. Undo/reset proposals require consent from the other seat at the current revision; new geometry clears the proposal. Undo restores the last complete geometry snapshot. Matching latest command replay is idempotent; same sequence with different payload returns409. Poll responses are scoped to the requesting identity and cannot resurrect a left room. No client optimistic geometry commit: local drag is preview only; release is server-validated, with legality colours derived from actual model acceptance.

Run `node demo/fusion-lab/coop/server.mjs`. Bounded same-origin JSON, static asset whitelist and two-hour idle expiry mirror the standalone service boundary. SessionStorage restores a seat on refresh; restart loses rooms. Leave closes the room for both. No public matchmaking, fake partner, countdown, ranking or durable cooperative archive is implied.


## Ubongo-derived selection and volume experiments

`signal` owns nine original six-symbol cards, a genuinely unbounded integer paper and a readonly camera. A legal joint is exactly two orthogonal contacts between a card pair, with both symbols matching. Overlap rejects immediately; provisional mismatch/disconnection is allowed for rearranging. Completion requires a fresh explicit read of exactly seven connected cards. No fixed silhouette, auto-merge or compulsory use of the last two cards. `extensions` exhaustively checks every possible single-card extension of a fixed layout (finite adjacent candidates despite unbounded paper), not every possible rearrangement.

`bridge` owns three immutable five-voxel shapes and their proper rigid rotations. Two beams have24 distinct orientations; the symmetric planar piece has12. All occupied cells must fit3×3×2 without collision. Placement anchors the current normalized bounding box minimum; the anchor can be empty. Layer selection and overview orbit return `history:false` and never rotate the bodies. Trial requires all three plus four-neighbour paths in lower empty cells and upper occupied cells; report clears on construction edits. Visible magnetic fixtures retain assembly. Endpoint geometry only: no continuous insertion, gravity or structural strength simulation. Controls stay below the canvas; both modes use free full-state undo and independent save.
