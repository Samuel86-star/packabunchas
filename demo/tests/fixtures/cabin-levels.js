import {PRODUCTION_CAMPAIGN} from '../../production-campaign.js';
// Representative production levels for mechanism regressions. Never a playable catalog.
export const CABIN_LEVELS=[31,33,35,36,37,40].map(id=>PRODUCTION_CAMPAIGN.levels.find(l=>l.id===id));
