import assert from 'node:assert/strict';
import {mkdtempSync, readFileSync, readdirSync, writeFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {fileURLToPath} from 'node:url';

const stations = {
  p: ['packing', 'packing'], s: ['star-letter-weaving', 'signal'],
  c: ['starport-convoy', 'convoy'], b: ['bridge-workshop', 'bridge'], j: ['star-chart-puzzle', 'chart'],
};

function blockText(block) {
  if (typeof block === 'string') return block;
  if (block.items) return block.items.map(item => '- ' + item).join('\n');
  if (block.diagram) return ['```text', ...block.diagram, '```'].join('\n');
  return [block.columns, block.alignment, ...block.rows].map(row => {
    assert.equal(row.length, block.columns.length, '题卡表格列数不一致');
    return '| ' + row.join(' | ') + ' |';
  }).join('\n');
}

// Preserve section labels and table formatting for the registered J01–J30 hashes.
export function renderCard(card) {
  const {id, title, intro = []} = card;
  assert.match(id, /^ch[1-5]-[pscjb]\d{2}$/);
  assert.ok([id, id.slice(4)].includes(title.split(' · ')[0].toLowerCase()), id + ' 题名编号不符');
  const fields = 'bj'.includes(id[4])
    ? ['objective', 'geometry', 'initial', 'witness', 'failures', 'recovery', 'hints', 'evidence']
    : id === 'ch3-p18' // P18 combines prerequisites with its objective and records a separate necessity proof.
      ? ['objective', 'configuration', 'witness', 'failures', 'necessity', 'evidence', 'hints', 'viewport']
      : ['objective', 'prerequisites', 'configuration', 'witness', 'failures', 'evidence', 'hints', 'viewport'];
  const lines = ['# ' + title, ...intro];
  for (const [i, field] of fields.entries()) {
    const section = card[field];
    assert.ok(section?.heading.startsWith((i + 1) + '.') && section.blocks.length, id + ' 题卡缺项或顺序错误 ' + field);
    const blocks = section.blocks.map(blockText);
    assert.ok(blocks.every(text => text.trim()), id + ' 题卡内容为空 ' + field);
    lines.push('## ' + section.heading, ...blocks);
  }
  return lines.join('\n\n') + '\n';
}

export function readCards(root) {
  const cards = JSON.parse(readFileSync(new URL('cards.json', root), 'utf8'));
  const levels = readdirSync(new URL('levels/', root)).filter(file => file.endsWith('.json')).sort();
  assert.deepEqual(cards.map(card => card.id + '.json').sort(), levels, '题卡必须逐一对应关卡文件');
  return new Map(cards.map(card => [card.id, renderCard(card)]));
}

// Resolve source links before sending a card to stdout or a report outside the repository.
function localLinks(markdown, base) {
  return markdown.replace(/\]\(([^)]+)\)/g, (_, target) => '](' + new URL(target, base).href + ')');
}

export function writeReport(verifier, markdown) {
  const directory = mkdtempSync(join(tmpdir(), 'level-review-'));
  const path = join(directory, 'verification-report.md');
  writeFileSync(path, localLinks(markdown, verifier));
  console.log('验算报告 ' + path);
}

function showStaging(code) {
  assert.ok(code && /^[pscjb](0[1-9]|[12]\d|30)$/.test(code), '用法：node cards.mjs --staging P01|S01|C01|B01|J01（01–30）');
  const [station, verifier] = stations[code[0]];
  const root = new URL(station + '/', import.meta.url);
  const card = readCards(root).get('ch' + Math.ceil(Number(code.slice(1)) / 6) + '-' + code);
  assert.ok(card, code + ' 缺少题卡');
  const script = 'verify/verify-' + verifier + '.mjs';
  const result = 'pbj'.includes(code[0]) ? '按终端打印的路径打开临时报告' : '在终端查看完整输出';
  const view = card
    .replaceAll('[../verify/verification-report.md](../verify/verification-report.md)', '运行上方验证脚本后在终端查看')
    .replace(/\[([^\]\n]+)\]\(\.\.\/verify\/verification-report\.md\)/g, '[$1（运行脚本获取）](../' + script + ')')
    .replaceAll('完整输出见 `verify/verification-report.md`', '完整输出见命令打印的临时报告路径');
  console.log('> 暂存题卡保留命题时的验收记录。当前开放范围和实现见 docs/game-design/gameplay/README.md。\n');
  process.stdout.write(localLinks(view, new URL('cards/', root)));
  console.log(`\n> 在仓库根目录运行 \`node docs/review/level-design-staging/${station}/${script}\`，${result}。`);
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  if (process.argv[2] === '--staging') {
    assert.equal(process.argv.length, 4, '用法：node cards.mjs --staging C01');
    showStaging(process.argv[3].toLowerCase());
  } else {
    assert.equal(process.argv.length, 3, '用法：node cards.mjs P03|S01|C60|B01|J01');
    // Keep archival verifiers independent of the production resources.
    const {getCard, textCard} = await import('../../game-design/gameplay/level-cards.mjs');
    process.stdout.write(textCard(getCard(process.argv[2])));
  }
}
