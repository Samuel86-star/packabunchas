const production='assets/art/journal-source/play/star-chart-puzzle/production';
const finish='assets/art/journal-source/play/star-letter-weaving/finish-components';
const source=(file,target,width,height,extra={})=>({source:file,target:`assets/${target}`,width,height,...extra});
export const STAR_CHART_ART={
 background:source('assets/art/journal-source/play/handmade/watercolor-sky.png','watercolor-sky.png',941,1672),
 'warm-paper-panel':source('assets/art/journal-native/pk-paper-panel.png','warm-paper-panel.png',600,125,{sliceLTRB:[36,36,36,36]}),
 'board-shadow':source(`${production}/board-shadow.png`,'board-shadow.png',256,256,{sliceLTRB:[28,28,28,28]}),
 'board-copper-rim':source(`${production}/board-copper-rim.png`,'board-copper-rim.png',256,256,{sliceLTRB:[28,28,28,28],sliceScale:.3,apertureInsets:[16,16,16,16]}),
 'board-warm-paper':source(`${production}/board-warm-paper.png`,'board-warm-paper.png',512,512),
 'tray-paper-inlay':source(`${production}/tray-paper-inlay.png`,'tray-paper-inlay.png',360,112,{sliceLTRB:[24,24,24,24]}),
 'tray-plaque-blank':source(`${production}/tray-plaque-blank.png`,'tray-plaque-blank.png',220,34,{sliceLTRB:[20,13,20,13]}),
 'tray-rivet':source(`${production}/tray-rivet.png`,'tray-rivet.png',16,16,{visibleBounds:[3,3,13,13]}),
 'menu-switch-on':source(`${production}/menu-switch-on.png`,'menu-switch-on.png',100,44),
 'menu-switch-off':source(`${production}/menu-switch-off.png`,'menu-switch-off.png',100,44),
 'leather-base':source(`${finish}/leather-base.png`,'finish/leather-base.png',512,155,{sliceLTRB:[26,26,26,26]}),
 'leather-tool':source(`${finish}/leather-tool.png`,'finish/leather-tool.png',200,99,{sliceLTRB:[30,30,30,30],sliceScale:.23}),
 'leather-tool-pressed':source(`${finish}/leather-tool-pressed.png`,'finish/leather-tool-pressed.png',200,99,{sliceLTRB:[30,30,30,30],sliceScale:.23}),
 'leather-tool-disabled':source(`${finish}/leather-tool-disabled.png`,'finish/leather-tool-disabled.png',200,99,{sliceLTRB:[30,30,30,30],sliceScale:.23}),
 'leather-primary':source(`${finish}/leather-primary.png`,'finish/leather-primary.png',512,75,{sliceLTRB:[42,30,42,30],sliceScale:.28}),
 'leather-primary-pressed':source(`${finish}/leather-primary-pressed.png`,'finish/leather-primary-pressed.png',512,75,{sliceLTRB:[42,30,42,30],sliceScale:.28}),
 'leather-primary-disabled':source(`${finish}/leather-primary-disabled.png`,'finish/leather-primary-disabled.png',512,75,{sliceLTRB:[42,30,42,30],sliceScale:.28}),
 'leather-receipt':source(`${production}/leather-receipt.png`,'leather-receipt.png',512,75,{sliceLTRB:[42,30,42,30],sliceScale:.34}),
 'leather-receipt-pressed':source(`${production}/leather-receipt-pressed.png`,'leather-receipt-pressed.png',512,75,{sliceLTRB:[42,30,42,30],sliceScale:.34}),
 'tool-rotate':source(`${finish}/tool-rotate.png`,'finish/tool-rotate.png',72,72,{visibleBounds:[6,7,66,65]}),
 'tool-undo':source(`${finish}/tool-undo.png`,'finish/tool-undo.png',72,72,{visibleBounds:[7,13,63,61]}),
 'tool-hint':source(`${finish}/tool-hint.png`,'finish/tool-hint.png',64,91,{visibleBounds:[0,0,64,91]}),
 journal:source('assets/art/journal-source/play/star-chart-puzzle/ui/journal.ttf','journal.ttf',0,0,{kind:'font',license:'assets/fonts/OFL.txt'}),
 'count-font':source('assets/fonts/storybook-display.ttf','storybook-display.ttf',0,0,{kind:'font',license:'assets/fonts/storybook-OFL.txt'}),
};
for(const level of ['j01','j04','j07','j21'])STAR_CHART_ART[`net-${level}`]=source(`assets/art/journal-source/play/star-chart-puzzle/${level}.png`,`${level}.png`,0,0,{kind:'level'});
for(const size of [320,390])for(let page=1;page<=5;page++)STAR_CHART_ART[`guide-0${page}-${size}`]=source(`${production}/guide-0${page}-${size}.png`,`guide-0${page}-${size}.png`,size===320?256:312,size===320?227:353,{kind:'guide',profile:size});

// Points are normalized to the uncut picture. Size is relative to picture width.
export const STAR_CHART_FINISH_MARKS={
 J04:{
  route:[[.242,.514],[.196,.494],[.172,.466],[.191,.437],[.248,.408],[.325,.384],[.418,.361],[.511,.339],[.566,.316],[.571,.285],[.548,.259],[.489,.232],[.435,.210],[.413,.188],[.443,.169],[.497,.161],[.555,.163],[.609,.173],[.637,.181]],
  lights:[
   {x:.786,y:.186,size:.16,strength:.47,start:750,duration:540},
   ...[.714,.744,.796,.835,.869].map(x=>({x,y:.193,size:.020,strength:.82,start:750,duration:540})),
   {x:.855,y:.607,size:.18,strength:.62,start:905,duration:535},
   {x:.855,y:.822,size:.095,strength:.36,start:905,duration:535},
   ...[[.262,.764],[.320,.763],[.380,.766]].map(([x,y])=>({x,y,size:.052,strength:.53,start:1020,duration:430})),
  ],
  stars:[
   {x:.855,y:.607,size:.052,strength:1,start:905,duration:535},
   ...[[.196,.335,920,.030],[.384,.258,980,.024],[.412,.443,1030,.030],[.604,.380,1080,.030],[.575,.077,1120,.027],[.608,.172,1160,.025]]
    .map(([x,y,start,size])=>({x,y,start,size,strength:.88,duration:340})),
  ],
 },
};
