// One catalogue for the final overview, system pages and runtime-based sheets.
export const GUIDE_SYSTEMS = [
  {id:'loading',directory:'systems/loading',title:'资源加载与重试',cover:'loading',scenes:['loading','loading-failed'],note:'主包内纸卡与飞船承载加载状态；仅等待当前页面必需的图片与字体，进度按实际解码就绪资源计算。离页释放不再使用的图片与派生缓存，返回时重载；共享当前资源复用。失败后仅补载当前失败项，保留页面、关卡和收藏，加载期间暂停交互与挑战计时。'},
  {id:'home',directory:'home',source:'design-concept',title:'大厅 · 产品资料',cover:'lobby-first-visit',scenes:['first','returning'],note:'暖光船坞正式首页已获手机预览认可，历史概念见美术说明。'},
  {id:'route',directory:'route',source:'design-concept',title:'五站选关',cover:'route-status',scenes:['route-fresh','route-progress','route-hierarchy','route-status','route-spacing','route-focus','route-locked','route-ring','route-1','route-5','route-6'],note:'五站独立选关的当前低保真与运行入口。'},
  {id:'play',directory:'gameplay/packing/ui-art',source:'design-concept',title:'船舱拼装与挑战',cover:'board',scenes:['play-4','play-idle-single','play-48','play-idle-dual','hint-4','hint-48','hint-52','challenge-time','challenge-auto','challenge-rules','challenge-moves','challenge-failed','victory-launch','victory-handoff','victory-route','play-save-blocked'],note:'母版及局部美术由 ui-art 维护，尺寸规格由 planning 维护；正式运行图册归入 docs/review/gameplay/packing/runtime。'},
  {id:'friends',directory:'systems/friends',title:'伙伴手记与归队',cover:'friends',scenes:['friends-unmet','friends','friends-8','friends-12','friends-16','friends-19','friends-25','arrival'],note:'伙伴水彩直接融入揉皱纸面；分页在纸内，返回按钮在纸卡下方。六位伙伴与归队回看均来自正式数据。'},
  {id:'album',directory:'systems/album',title:'旅途相册与明信片',cover:'album-partial',scenes:['album-empty','album-empty-2','album-partial','album-1','album-2','postcard-empty','postcard-partial','postcard-celebration','postcard-1','postcard-2','postcard-3','postcard-4','postcard-5','postcard-6'],note:'照片卡以胶带贴在浮置纸面；未收集星球与碎片保留真实画面的磨砂预览，收集后逐步清晰。'},
  {id:'settings',directory:'systems/settings',title:'设置与玩法说明',cover:'settings-play',scenes:['settings-home','settings-route','settings-play','rules','restart'],note:'音乐、音效与减少动态效果独立保存；浏览页打开共用航行设置，关闭返回原页。packing左上返回＋菜单，菜单第一层直接提供三项偏好、玩法说明、重玩本关与继续游戏；重玩先确认，玩法说明在局内纸条展开。此图册来自直接构建适配层，正式船坞入口另行验收。'},
  {id:'travel',directory:'systems/travel',title:'跨星飞行',cover:'travel',scenes:['travel'],note:'章节推进中的真实过场关键帧；静态图用于记录构图，飞行与星光节奏请在 Demo 中体验。'},
];
// Approved design atlases are maintained separately; runtime refresh must never overwrite them.
export const RUNTIME_GUIDE_SYSTEMS=GUIDE_SYSTEMS.filter(s=>s.source!=='design-concept');
export const escapeHtml=value=>String(value).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
export function systemRecords(manifest,system,width=390){return system.scenes.map(scene=>{const record=manifest.images.find(r=>r.file===`${width}-${scene}.png`);if(!record)throw Error(`Missing capture: ${width}-${scene}`);return record;});}

// Paths are relative to docs/game-design, including paths recorded in shared manifests.
export function guideImagePath(file){
 const scene=file.replace(/^(390|320)-|\.png$/g,'');
 const system=RUNTIME_GUIDE_SYSTEMS.find(s=>s.scenes.includes(scene));
 if(!system)throw Error('Unassigned guide screenshot: '+file);
 return `${system.directory}/screenshots/${file}`;
}
