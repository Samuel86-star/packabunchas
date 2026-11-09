// Shared session values are JSON-shaped. Some Mini Game JS engines lack these web globals.
if (!globalThis.structuredClone) globalThis.structuredClone = value => value === undefined ? undefined : JSON.parse(JSON.stringify(value));
if (!globalThis.performance?.now) {
  const nativePerformance = wx.getPerformance?.();
  // WeChat's native timer returns microseconds. The game uses milliseconds.
  globalThis.performance = {now: nativePerformance?.now ? () => nativePerformance.now() / 1000 : () => Date.now()};
}
if (!globalThis.AbortController) globalThis.AbortController = class {
  constructor() { this.signal = {aborted: false}; }
  abort() { this.signal.aborted = true; }
};
if (!Object.hasOwn) Object.hasOwn = (value, key) => Object.prototype.hasOwnProperty.call(value, key);
if (!Array.prototype.at) Object.defineProperty(Array.prototype, 'at', {value(index) {
  return this[index < 0 ? this.length + index : index];
}});
if (!Array.prototype.findLast) Object.defineProperty(Array.prototype, 'findLast', {value(test) {
  for (let i = this.length - 1; i >= 0; i--) if (test(this[i])) return this[i];
}});
const {createPreview} = require('./runtime.js');
createPreview(wx, wx.createCanvas()).catch(error => {
  console.error('星讯编织台启动失败', error);
  wx.showModal({title: '试玩暂未启动', content: '请关闭小游戏后重新进入。', showCancel: false});
});
