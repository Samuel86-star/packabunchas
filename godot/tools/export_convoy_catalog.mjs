import { LEVELS } from '../../demo/starport-convoy/levels.js';

const grandMilestones = new Set([2, 8, 12, 17, 24]);

export function exportConvoyCatalog() {
  const levels = LEVELS.map(level => ({
    ...level,
    revision: 1,
    rulesVersion: 'convoy-track-1',
    ceremony_tier: grandMilestones.has(level.id) ? 'grand' : 'standard',
  }));
  return ['[gd_resource type="JSON" format=3]', '', '[resource]',
    `data = ${JSON.stringify({ levels })}`, ''].join('\n');
}
