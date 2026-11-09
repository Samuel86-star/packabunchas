import {phaseOneCatalog} from './catalog.js';

// Separate development route: no implicit migration from the five-station save.
export const OPENING_IDS=Object.freeze(phaseOneCatalog.entries.slice(0,16).map(entry=>entry.id));
export const OPENING_SAVE_KEY='packabunchas.phase-one.opening.v1';
// Explicit development-only coverage for larger trays and newly authored data.
export const PRACTICE_IDS=Object.freeze(['jigsaw:03','jigsaw:04','jigsaw:07','jigsaw:21','bridge:03','bridge:04','signal:03','signal:04']);
