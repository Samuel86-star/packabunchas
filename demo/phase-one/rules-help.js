// Read-only rule reference. Only public level configuration belongs here;
// sessions, hints and authored solution witnesses are deliberately not inputs.
const referenceNote = '查看规则免费，不计为辅助完成。';

function packingHelp(level) {
  const cabins = level.cabins ?? (level.cabin ? [level.cabin] : []);
  const special = [];
  if (level.pieces.some(piece => piece.locked)) special.push(cabins.length
    ? '标有「固定」的伙伴不能单独移动或收回，会随所在船舱转动。'
    : '标有「固定」的伙伴不能移动、转向或收回。');
  if (level.pieces.some(piece => piece.heavy)) special.push('重型伙伴可以移动和收回，不能单独转向。');
  const paragraphs = [
    '把全部伙伴安顿在可放置的船舱格内，彼此不能重叠，也不能越出可放置区域；全部放妥即完成。',
    '拖动伙伴放入船舱，或先点选伙伴再点落点。「转向」调整普通伙伴的朝向，「收回」把选中的可移动伙伴放回口袋。',
  ];
  if (special.length) paragraphs.push(special.join(''));
  if (cabins.length) paragraphs.push(
    '先点「预览转舱」，确认虚影后再点「确认转舱」。完整在舱内的伙伴随舱转动；伙伴跨在舱边时不能转舱。'
    + (level.gears ? '联动船舱会反向转动。' : '')
    + (level.clutch ? '可锁住一舱使它暂不转动，再次点舱锁可松开。' : ''),
  );
  paragraphs.push(`放错可用「撤销」退回上一步。${referenceNote}`);
  return {title: '船舱拼装怎么玩', paragraphs};
}

function jigsawHelp(level) {
  const preplaced = level.pieces.filter(piece => piece.preplaced).length;
  const turns = level.pieces.some(piece => !piece.preplaced && piece.initialTurn !== 0);
  return {title: '旅图拼片怎么玩', paragraphs: [
    `拼图区为${level.rows}行${level.cols}列，共${level.pieces.length}片。${preplaced ? `开局已放好${preplaced}片，补齐其余碎片。` : '把全部碎片拼回完整图画。'}每片的位置和朝向都正确才会归位。`,
    `从下方拖动碎片到拼图区，或先点选碎片再点落点。${turns ? '本关有转过方向的碎片，' : '需要调整朝向时，'}选中后点「转向」。${level.trayOrder.length > level.pageSize ? '用「上一页／下一页」查看其他待拼碎片。' : ''}`,
    '已归位的碎片会固定；「撤销」可取回刚放下的一片。位置或朝向不合适时不会归位，可继续调整。',
    '「参考图」可免费查看完整图画，收起后继续拼图。查看规则和参考图都不计为辅助完成。',
  ]};
}

function bridgeHelp() {
  return {title: '陨石立交怎么玩', paragraphs: [
    '用上全部构件：上层实体格要连通「上起」与「上终」，下层空格要连通「下起」与「下终」。两条路都可转弯，不能只接通一层。',
    '点选右侧构件，再点左下「放置锚点」格；也可把构件拖到锚点格。构件不能重叠或越界。',
    '「转向」让选中构件在水平面转动；点已放构件也会转向。「收回」可取回选中构件，旋转放不下时原位保留。',
    '拖动上方空白处转动观察视角，用「看下层／看两层」检查通道。观察不会移动构件，摆好后点「试跑」检查是否完成。',
    `可用「撤销」退回上一步。${referenceNote}`,
  ]};
}

function signalHelp() {
  return {title: '星讯编织怎么玩', paragraphs: [
    '从9张卡中选恰好7张放在纸面，另外2张留在手中。七张必须通过正确接缝连成一组，不能分成几组。',
    '任意两张相邻卡的接缝必须恰好接触两格，两对符号分别相同。不能重叠；可以先摆下不匹配的接缝，译读时再检查。',
    '拖动纸卡，或点选后点纸面落点。「转向」让纸卡和六枚符号一起转，「收回」取回选中卡；开局已放的卡也可拆开重排。',
    '拖动纸面空白处或点移纸箭头查看其他区域，纸面没有固定外框。摆好后点「译读」，数量、接缝和连通同时正确才完成。',
    `可用「撤销」退回上一步。${referenceNote}`,
  ]};
}

function convoyHelp(level) {
  const hasFixed = Object.keys(level.fixed ?? {}).length > 0;
  const hasJunctions = Object.keys(level.junctions ?? {}).length > 0;
  return {title: '星港编队怎么玩', paragraphs: [
    `沿上下左右相邻格连续划动铺轨，把小艇接到「归队」出口，避开货箱。${hasFixed ? '固定旧轨只能接已有端口，不能擦除。' : ''}${hasJunctions ? '汇口须从入口驶入，再沿箭头出口离开；普通轨道不能分岔。' : ''}`,
    `点「试运行」后，小艇同时出发，每拍前进一格。全部小艇须按${level.order.map(id => id.toUpperCase()).join('→')}次序归队，不能断轨、同拍占同格或迎面交换位置。`,
    '用路线长短安排到达时刻；不同拍可以共用轨道。点「改为擦除」后划过可编辑轨道，再点「改为铺轨」继续铺设。',
    ...(level.budget == null ? [] : [`最多使用${level.budget}格新轨，起点和出口上的新轨也计数，固定旧轨不计入。`]),
    `可用「撤销」退回上一步，调整后再试运行。${referenceNote}`,
  ]};
}

export function rulesHelp(game) {
  switch (game.kind) {
    case 'packing': return packingHelp(game.level);
    case 'jigsaw': return jigsawHelp(game.level);
    case 'bridge': return bridgeHelp();
    case 'signal': return signalHelp();
    case 'convoy': return convoyHelp(game.level);
    default: throw new Error(`Unsupported rules help kind: ${game.kind}`);
  }
}
