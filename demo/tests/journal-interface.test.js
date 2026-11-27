import test from 'node:test';
import assert from 'node:assert/strict';
import {PRODUCTION_CAMPAIGN as catalog} from '../production-campaign.js';
import {homeLobbyLayout} from '../journal-home.js';

// 38 WeChat-host integration cases retired with that host. Their original
// fixtures and assertions remain at archive-before-godot-only-cleanup.
// Keep all three browser-only layout cases against the shared ESM source.
for(const height of [600,720,738])test(`wide browser home preserves the ship hierarchy at 460×${height}`,()=>{
 const scale=Math.min(460/390,height/(catalog.ui.minHeight??660),1.4),v={width:460,height,scale,logicalHeight:height/scale,offsetX:(460-390*scale)/2,offsetY:0},g=homeLobbyLayout(v),p=g.physical;
 assert(Math.abs(p.hero.w/p.hero.h-750/520)<.001,'height pressure preserves the island aspect ratio');
 assert(Math.abs(p.primary.w-750/854*390)<.001,'wide screens retain the approved CTA width cap');
 if(height>=720)assert(p.hero.w>=300,'wide-screen island retains its illustration hierarchy');
 assert(p.primary.h>=60,'wide button retains a readable two-line interior');
 assert(p.nav.h>=68&&p.teaser.h>=64,'navigation and preview retain their distinct spaces');
 assert(p.primary.y+p.primary.h<p.teaser.y&&p.teaser.y+p.teaser.h<p.nav.y,'preview stays between the main action and navigation');
 assert(Math.abs(p.nav.y+p.nav.h-(height-12))<.001,'whole composition fits above the bottom inset');
 for(const item of p.nav.items)assert(item.w>=44&&item.h>=44,'navigation retains touchable targets');
});
