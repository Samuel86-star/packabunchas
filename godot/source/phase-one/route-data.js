import {BRIDGE_LEVELS} from './bridge-levels.js';
import {SIGNAL_LEVELS} from './signal-levels.js';
import {LEVELS as convoy} from '../starport-convoy/levels.js';
import {PACKING_CAMPAIGN} from '../packing-campaign.js';

import chartCuts from '../../../art/source/star-chart-puzzle/cut-config.json' with {type: 'json'};

export const PHASE_ONE_ROUTE = Object.values(chartCuts.puzzles).map(level => ({
  kind: 'jigsaw', id: level.key, number: level.number, localId: level.id,
  chapterId: level.chapterId, title: level.title, globalNo: level.globalNo,
}));
for (const [kind, levels] of Object.entries({bridge: BRIDGE_LEVELS, signal: SIGNAL_LEVELS, convoy, packing: PACKING_CAMPAIGN.levels})) {
  for (const level of levels) {
    PHASE_ONE_ROUTE.push({kind, id: level.key, number: level.number, localId: level.localId, chapterId: level.chapterId, title: level.title});
  }
}
