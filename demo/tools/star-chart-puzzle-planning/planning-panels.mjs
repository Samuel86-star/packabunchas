const small = [320, 568], medium = [390, 844], large = [430, 932];
const frame = (id, stateId, caption, viewport = small, region = 'full', extra = {}) => ({ id, stateId, caption, viewport, region, ...extra });
const tx = (id, transactionId, caption, viewport = small, region = 'modal', extra = {}) => ({ id, transactionId, caption, viewport, region, ...extra });
const guideReturn = closeStateId => ({ closeStateId, returnActions: [{ type: 'open', overlay: 'guide' }, { type: 'close' }] });
const guide = (page, closeStateId) => ({ page, total: 5, pageLabel: `${page}/5`, dots: Array.from({ length: 5 }, (_, i) => i === page - 1), ...guideReturn(closeStateId) });
const tools = ['旋转', '撤销', '提示', '查看全图'];

export const PANELS = [
  { file: 'board-states/board-master-lowfi.png', title: '局内母版 · 三尺寸', buttons: tools, frames: [
    frame('master-j04-320', 'j04-initial', '小屏开局'), frame('master-j04-390', 'j04-initial', '标准屏开局', medium), frame('master-j04-430', 'j04-initial', '大屏开局', large),
  ] },
  { file: 'board-states/board-states-lowfi.png', title: '落位、回弹、撤销与查看', buttons: tools, frames: [
    frame('board-j04-start', 'j04-initial', '预置开局与禁用'), frame('board-j04-selected', 'j04-selected', '选中候选'), frame('board-j04-lift', 'j04-lift', '拿起留轻占位'),
    frame('board-j04-valid', 'j04-valid', '合法目标也为中性预览'), frame('board-j04-placed', 'j04-placed', '部分完成与补位'), frame('board-j04-undo', 'j04-undo', '撤销完整快照'),
    frame('board-wrong-slot', 'drag-wrong-slot', '错槽也为中性预览'), frame('board-return-slot', 'return-wrong-slot', '错槽松手后回弹'),
    frame('board-wrong-turn', 'drag-wrong-turn', '错向也为中性预览'), frame('board-return-turn', 'return-wrong-turn', '错向松手后回弹'),
    frame('board-occupied', 'drag-occupied', '占槽预览'), frame('board-return-occupied', 'return-occupied', '占槽松手后回弹'),
    frame('board-outside', 'drag-outside', '框外释放前'), frame('board-return-outside', 'return-outside', '框外无损返回'),
    frame('board-equidistant', 'drag-equidistant', '等距不代替玩家选择'), frame('board-return-equidistant', 'return-equidistant', '等距提示再移近'),
    frame('board-reference-open', 'reference-open', '免费查看全图', small, 'modal'), frame('board-reference-closed', 'reference-closed', '关闭回到原局'),
  ] },
  { file: 'board-states/capacity-lowfi.png', title: '高容量、末页与候选索引', buttons: [...tools, '候选索引'], frames: [
    frame('capacity-j21-320', 'j21-initial', '高容量小屏开局'), frame('capacity-j21-390', 'j21-initial', '高标准屏开局', medium), frame('capacity-j21-430', 'j21-initial', '高大屏开局', large),
    frame('capacity-last', 'j21-last', '末页两片'), frame('capacity-place19', 'j21-place19', '末页一片'), frame('capacity-place20', 'j21-place20', '压紧到前一页'), frame('capacity-undo20', 'j21-undo20', '撤销恢复末页'),
    frame('capacity-index-open', 'j21-index-open', '索引保留当前选择', small, 'modal'), frame('capacity-index-current', 'j21-index-current', '选当前页不改变选择'), frame('capacity-index-other', 'j21-index-other', '选异页清选择保朝向'),
    frame('capacity-index-five', 'j21-index-five', '五页显示索引'), frame('capacity-index-four', 'j21-index-four', '四页隐藏索引'), frame('capacity-index-restored', 'j21-index-five-restored', '撤销恢复索引'),
  ] },
  { file: 'piece-controls/piece-controls-lowfi.png', title: '选片、旋转、固定与中断', buttons: tools, frames: [
    frame('piece-j07-start', 'j07-initial', '初始错向'), frame('piece-j07-selected', 'j07-selected', '选中后可旋转'), frame('piece-j07-rotated', 'j07-rotated', '顺转后归正'),
    frame('piece-j07-away', 'j07-away', '离页清选择'), frame('piece-j07-back', 'j07-back', '回页保留朝向'), frame('piece-j07-reselected', 'j07-reselected', '重新选中才可转'), frame('piece-j07-placed', 'j07-placed', '落位后固定'),
    frame('piece-fixed', 'j04-fixed', '固定片短反馈'), frame('piece-other-selected', 'j04-other-selected', '落位后选择另一片'), frame('piece-other-rotated', 'j04-other-rotated', '后续旋转不增历史'), frame('piece-undo-snapshot', 'j04-undo-snapshot', '撤销同时回退后续旋转'),
    frame('piece-interrupted', 'hint-interrupted', '宿主中断取消未提交手势', small, 'modal'),
  ] },
  { file: 'hint-drawer/hint-drawer-lowfi.png', title: '观察、关系与具体一步', buttons: [...tools, '显示一步', '收起'], frames: [
    frame('hint-j04-observe-320', 'j04-hint-observe', '观察免费'), frame('hint-j04-relation-320', 'j04-hint-relation', '关系免费'), frame('hint-j04-pending-320', 'j04-hint-pending', '同页仍须主动揭示'), frame('hint-j04-reveal-320', 'j04-hint-revealed', '实际显示才记辅助'),
    frame('hint-j04-relation-390', 'j04-hint-relation', '标准屏横签关系', medium), frame('hint-j04-reveal-390', 'j04-hint-revealed', '标准屏横签答案', medium),
    frame('hint-j04-relation-430', 'j04-hint-relation', '大屏横签关系', large), frame('hint-j04-reveal-430', 'j04-hint-revealed', '大屏横签答案', large),
    frame('hint-j21-locate', 'hint-locate', '异页目标尚未揭示'), frame('hint-j21-arrived', 'hint-arrived', '普通到页仍未揭示'), frame('hint-j21-revealed', 'hint-revealed', '主动显示具体一步'),
    frame('hint-turn-3', 'hint-turn-3', '目标转向剩余三次'), frame('hint-turn-2', 'hint-turn-2', '同目标保留剩余两次'), frame('hint-turn-1', 'hint-turn-1', '同目标保留剩余一次'), frame('hint-turn-0', 'hint-turn-0', '归正后答案仍保留'),
    frame('hint-collapsed', 'hint-collapsed', '收起保留已解锁内容'), frame('hint-reopened', 'hint-reopened', '同条免费回看'), frame('hint-away', 'hint-away', '离页暂藏答案'), frame('hint-return', 'hint-return', '回页恢复轻标记'), frame('hint-invalid', 'hint-invalid', '失效时保留免费参考'),
  ] },
  { file: 'hint-drawer/hint-monetization-lowfi.png', title: '具体一步权益与诚实降级', buttons: ['分享', '看广告', '重试', '离开'], frames: [
    tx('commercial-free', 'commercial-free', '每关首次免费'), tx('commercial-share', 'commercial-share', '第二次分享'), tx('commercial-ad', 'commercial-ad', '第三次起激励广告'),
    tx('commercial-pending', 'commercial-pending', '奖励完成等待展示'), tx('commercial-reissued', 'commercial-reissued', '中断后补发不重复计次'), tx('commercial-cancelled', 'commercial-cancelled', '取消或失败不扣次'),
    tx('commercial-host-unavailable', 'commercial-host-unavailable', '宿主不可用诚实降级'), tx('commercial-review', 'commercial-review', '同盘同条免费回看'), tx('commercial-changed-review', 'commercial-changed-review', '奖励后改盘免费复核'), tx('commercial-no-valid', 'commercial-no-valid', '无有效一步不商业化'),
  ] },
  { file: 'onboarding/onboarding-lowfi.png', title: '首教、恢复与回看', buttons: [...tools, '收起', '跳过'], frames: [
    frame('teaching-j01', 'teaching-j01', '看画与首次拖放'), frame('teaching-j01-collapsed', 'teaching-collapsed', '收起首教仍可操作'), frame('teaching-j01-skipped', 'teaching-skipped', '跳过不阻断'),
    frame('teaching-j03', 'teaching-j03', '平边与角'), frame('teaching-j07', 'teaching-j07', '选中后旋转'), frame('teaching-menu', 'teaching-menu', '菜单回看已遇教学', small, 'modal'), frame('teaching-rules', 'teaching-rules', '说明入口', small, 'modal'), frame('teaching-review', 'teaching-review', '回到原局短纸签'),
  ] },
  { file: 'session-menu/gameplay-guide-lowfi.png', title: '五步玩法说明', buttons: ['收起'], frames: [
    frame('guide-1-reference', 'reference-open', '看全图', small, 'guide', { guide: guide(1, 'reference-closed') }),
    frame('guide-2-page', 'j21-index-other', '选片与翻页', small, 'guide', { guide: guide(2, 'j21-index-other') }),
    frame('guide-3-rotate', 'j07-rotated', '选中后旋转', small, 'guide', { guide: guide(3, 'j07-rotated') }),
    frame('guide-4-undo', 'j04-undo', '拖放与撤销', small, 'guide', { guide: guide(4, 'j04-undo') }),
    frame('guide-5-hint', 'j04-hint-revealed', '按需使用提示', small, 'guide', { guide: guide(5, 'j04-hint-revealed') }),
  ] },
  { file: 'completion/completion-lowfi.png', title: '自然完成、保存回执与出口', buttons: ['跳过', '返回航线', '重试', '离开'], frames: [
    frame('complete-before', 'complete-before', '最后一片前'), frame('complete-lift', 'complete-lift', '拿起最后一片'), frame('complete-valid', 'complete-valid', '最后一片中性预览'), frame('complete-reveal', 'complete-reveal', '全就位与空托盘退场'),
    tx('complete-pending', 'completion-pending', '完整画先于保存回执'), tx('complete-unknown', 'completion-unknown', '结果待确认不谎称解锁'), tx('complete-failed', 'completion-failed', '保存失败仍可离开'), tx('complete-confirmed', 'completion-confirmed', '确认后登记一次'),
    tx('complete-exit-unknown', 'completion-exit-unknown', '离开说明真实恢复点'), tx('complete-late', 'completion-late', '迟到回执不重复登记'), frame('complete-result', 'complete-result', '可跳过短演出'), frame('complete-route', 'complete-route', '主动返回航线'),
  ] },
  { file: 'session-menu/session-menu-lowfi.png', title: '菜单、重玩与非阻断恢复', buttons: ['继续', '玩法', '设置', '重玩', '取消', '回旧局', '离开'], frames: [
    frame('session-menu', 'system-menu', '单层菜单', small, 'modal'), frame('session-rules', 'system-rules', '玩法入口', small, 'modal'), frame('session-settings', 'system-settings', '即时设置', small, 'modal'),
    frame('session-restart-request', 'system-restart', '整关重玩一次确认', small, 'modal'), frame('session-restart-cancel', 'system-cancel-restart', '取消保留原局', small, 'modal'),
    tx('session-restarted', 'session-restarted', '确认后立即显示内存新局'), tx('session-restart-failed', 'session-restart-failed', '写失败可继续重试或回旧局'), tx('session-restored-old', 'session-restored-old', '恢复旧局'),
    frame('session-save-failed', 'save-failed-error', '保存失败不遮盘'), frame('session-save-retry', 'save-retrying', '重试不谎报成功'), frame('session-save-success', 'save-success', '成功后才显示已保存'),
    tx('session-leave', 'session-leave', '离开说明最近确认进度'), tx('session-corrupt', 'session-corrupt', '坏档保留原字节并允许新尝试'),
  ] },
];
