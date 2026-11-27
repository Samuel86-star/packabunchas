// Generated from demo/settings-art.js by build.mjs. Do not edit.
// Approved, blank settings components. The journey package is shared with the
// two menu fonts; opening settings never requires a home or route background.
const SETTINGS_ART_ASSETS=Object.freeze([
  ['frame','recessed-compass-frame',1086,1448,1040],
  ['plaque','compass-plaque',478,206,478],
  ['primary','compass-primary',712,150,712],
  ['secondary','compass-secondary',377,116,377],
  ['saddle-track','saddle-switch-track',852,360,213],
  ['green-track','green-switch-track',852,360,213],
  ['compass-thumb','compass-switch-thumb',360,366,122],
  ['close','close-key',108,108,108],
  ['rules','action-book',448,344,112],
  ['restart','action-restart',392,396,99],
  ['resume','action-rocket',384,414,138],
].map(([name,source,sourceWidth,sourceHeight,maxEdge])=>Object.freeze({
  id:'journal-settings-'+name,file:'settings-'+name+'.png',
  source:'assets/art/journal-source/settings/handmade/'+source+'.webp',
  sourceWidth,sourceHeight,maxEdge,nativePackage:'journey-assets',
})));

function settingsResourceIds(mode='browse'){
  const shared=['frame','plaque','saddle-track','green-track','compass-thumb'];
  const controls=mode==='play'?['primary','secondary','rules','restart','resume']:['close'];
  return [...shared,...controls].map(name=>'journal-settings-'+name).concat(['journal-font','storybook-font']);
}

function settingsPanelArt(images){
  const image=name=>images['journal-settings-'+name];
  return {frame:image('frame'),plaque:image('plaque'),primary:image('primary'),secondary:image('secondary'),
    saddleTrack:image('saddle-track'),greenTrack:image('green-track'),compassThumb:image('compass-thumb'),close:image('close'),
    actionIcons:{rules:image('rules'),restart:image('restart'),resume:image('resume')}};
}

module.exports={SETTINGS_ART_ASSETS,settingsResourceIds,settingsPanelArt};
