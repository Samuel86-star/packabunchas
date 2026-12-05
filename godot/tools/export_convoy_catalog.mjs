import { LEVELS } from '../source/starport-convoy/levels.js';

export function exportConvoyCatalog() {
  const levels = LEVELS.map((level, index) => ({
    ...level,
    ceremony_tier: level.chapterId !== LEVELS[index + 1]?.chapterId ? 'grand' : 'standard',
  }));
  return ['[gd_resource type="JSON" format=3]', '', '[resource]',
    `data = ${JSON.stringify({ levels })}`, ''].join('\n');
}
