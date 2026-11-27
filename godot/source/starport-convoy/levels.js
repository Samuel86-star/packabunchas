export const CHAPTERS = [
  { id: 1, title: '晨光引航', theme: '连接', description: '沿轨铺设，认出端口与固定轨。' },
  { id: 2, title: '约好先后', theme: '顺序', description: '从进汇口的那一拍，预判归队次序。' },
  { id: 3, title: '留一条路', theme: '冲突', description: '比较两条路线会在哪一格、哪一拍相遇。' },
  { id: 4, title: '相伴同航', theme: '共享', description: '先分开接驳，再安全复用同一段轨。' },
  { id: 5, title: '省下一格', theme: '预算', description: '把有限的轨道留给真正需要绕行的地方。' },
  { id: 6, title: '星港合流', theme: '三艇', description: '跨两个汇口安排完整的出发队伍。' },
];

const partners = {
  A: { id: 'a', color: '#b8d3ac', name: '薄荷弯弯' },
  B: { id: 'b', color: '#eba58d', name: '珊瑚条条' },
  C: { id: 'c', color: '#b8a5d0', name: '星云卷卷' },
};

const trackGlyphs = { '-': 10, '|': 5, '1': 3, '2': 6, '3': 12, '4': 9 };
const delta = { N: [0, -1], E: [1, 0], S: [0, 1], W: [-1, 0] };

// Each authored stroke starts at a one-digit x,y, then lists adjacent moves.
function stroke(source) {
  const [start, steps] = source.split(' ');
  let [x, y] = [...start].map(Number);
  const cells = [[x, y]];
  for (const step of steps) {
    const [dx, dy] = delta[step];
    x += dx;
    y += dy;
    cells.push([x, y]);
  }
  return cells;
}

function counter(name, expect, routes, tick, cell) {
  return { name, expect, paths: routes.map(stroke), tick, cell };
}

// ASCII board: . open, # blocked, A/B/C ships, X exit, M/N fixed merges.
// Fixed straight and corner glyphs are decoded by trackGlyphs above.
function level(id, title, rows, {
  merges = {}, order = 'ABC', initial = {}, budget = null,
  decision, lesson, brief, hints, routes, arrivalTicks, counterexamples,
}) {
  const ships = [];
  const blocks = [];
  const fixed = {};
  const junctions = {};
  let exit;
  for (const [y, row] of rows.entries()) {
    for (const [x, glyph] of [...row].entries()) {
      const key = `${x},${y}`;
      if (partners[glyph]) ships.push({ ...partners[glyph], x, y });
      else if (glyph === '#') blocks.push([x, y]);
      else if (glyph === 'X') exit = { x, y };
      else if (trackGlyphs[glyph]) fixed[key] = trackGlyphs[glyph];
      else if (merges[glyph]) {
        const [first, second, output] = merges[glyph];
        junctions[key] = { inputs: [first, second], output };
      }
    }
  }
  ships.sort((a, b) => a.id.localeCompare(b.id));
  const chapter = CHAPTERS[Math.floor((id - 1) / 4)];
  return {
    id, title, chapter: chapter.id, chapterTitle: chapter.title, lesson, brief,
    w: rows[0].length, h: rows.length, ships,
    order: [...order].map((glyph) => partners[glyph].id).filter((shipId) => ships.some((ship) => ship.id === shipId)),
    exit, blocks, fixed, junctions, initial, budget, hints,
    solution: routes.map(stroke), counterexamples, design: { decision, arrivalTicks },
  };
}

export const LEVELS = [
  level(1, '第一盏引航灯', [
    '.....',
    '.....',
    'A.#.X',
    '.....',
  ], {
    initial: { '0,2': 2, '1,2': 8 },
    decision: '绕开障碍并接回出口',
    lesson: '沿相邻格连续划过，转弯处会铺成弯轨。',
    brief: '从薄荷小艇旁的短轨出发，绕过货箱，接到队列。',
    hints: ['看起点旁已经铺好的两格短轨。', '货箱上下都有空格，绕过去还能接回出口。', '沿短轨向下转，绕过货箱再向上接回出口。'],
    routes: ['02 ESEEEN'], arrivalTicks: [6],
    counterexamples: [
      counter('沿现成短轨直划，撞到货箱', 'blocked', ['02 EEEE']),
      counter('绕过一半便启动', 'broken', ['02 ESE'], 4),
    ],
  }),
  level(2, '让一步再出发', [
    '....B..',
    '.......',
    'A---M-X',
    '.......',
  ], {
    merges: { M: 'NWE' },
    decision: '给近艇留两次绕行余量',
    lesson: '直达会抢先，一次小绕行会同拍，再拉开才安全。',
    brief: '左侧小艇要先归队。上方小艇可以绕一绕再来会合。',
    hints: ['汇口左边的轨已经定好了。', '上方小艇直下会抢先，小弯仍可能同拍。', '让上方小艇在顶部横走两格，再从右侧绕回汇口上方。'],
    routes: ['02 EEEEEE', '40 EESWWSEE'], arrivalTicks: [6, 8],
    counterexamples: [
      counter('直下抢先进队', 'order', ['02 EEEEEE', '40 SSEE'], 4, [6, 2]),
      counter('只绕一格仍同时进汇口', 'collision', ['02 EEEEEE', '40 ESWSEE'], 4, [4, 2]),
    ],
  }),
  level(3, '旧轨只开两端', [
    '..X..',
    '..|..',
    '..4..',
    'A....',
    '#....',
  ], {
    decision: '从固定弯轨的开放侧接入',
    lesson: '固定弯轨只能沿两个可见端口接入。',
    brief: '旧轨已经拐向出口。找它留给小艇的入口。',
    hints: ['观察出口下方的那段固定弯轨。', '弯轨开口朝左和朝上，下侧没有入口。', '从小艇向右一格再向上，到固定弯轨左侧。'],
    routes: ['03 ENENN'], arrivalTicks: [5],
    counterexamples: [counter('从闭合的下侧接固定弯轨', 'fixed', ['03 EEN'])],
  }),
  level(4, '挨着却没接上', [
    '....X.',
    '....|.',
    'A...4.',
    '..#...',
    '......',
  ], {
    initial: { '2,2': 10 },
    decision: '分辨相邻和端口相接',
    lesson: '两格轨道看似挨着，仍需要相对的端口。',
    brief: '中段有一格备用直轨。确认接缝也接通了。',
    hints: ['沿着备用直轨的两个开口看过去。', '横轨的右端需要对面格也向左开口。', '沿第三排把小艇和右侧固定弯轨画在同一笔。'],
    routes: ['02 EEEENN'], arrivalTicks: [6],
    counterexamples: [counter('左段连到备用轨，右段却从上面拐入', 'broken', ['02 EE', '31 SENN'], 3)],
  }),
  level(5, '先来的别绕弯', [
    '......B',
    '....2-4',
    '.A..M-X',
    '.......',
  ], {
    merges: { M: 'NWE' },
    decision: '缩短应当先走的小艇',
    lesson: '当后艇的轨道已经锁定，调整先艇同样能改变次序。',
    brief: '右上小艇沿固定旧轨下来。给左边的小艇留出先到的机会。',
    hints: ['沿右上小艇的固定轨数到汇口。', '只能调左边的小艇，绕下方会把先机让出去。', '左边小艇沿原排接进汇口西口。'],
    routes: ['12 EEEEE', '60 SWWSEE'], arrivalTicks: [5, 6],
    counterexamples: [counter('先艇也去下方绕一圈', 'order', ['12 SEENEEE', '60 SWWSEE'], 6, [6, 2])],
  }),
  level(6, '错开一拍', [
    '...B..',
    '.#....',
    '.A.M.X',
    '....#.',
    '#.....',
  ], {
    merges: { M: 'NWE' },
    decision: '只改变一个分支的长度',
    lesson: '两艇都绕同样多的格数，原来的同拍不会消失。',
    brief: '两条近路一样长。让左边的小艇先进入汇口。',
    hints: ['比较两艇分别走直线到汇口需要几步。', '两边一起多绕两步，还是会同时到。', '保留左边近路，只让上艇从右边绕到北口。'],
    routes: ['12 EEEE', '30 ESWSEE'], arrivalTicks: [4, 6],
    counterexamples: [counter('两艇各绕两格仍同拍', 'collision', ['12 SENEEE', '30 ESWSEE'], 4, [3, 2])],
  }),
  level(7, '交换两个入口', [
    '......',
    '....#.',
    '..A...',
    '.B.M..',
    '###..X',
  ], {
    merges: { M: 'NWE' },
    decision: '把受限入口分给应先到的一艇',
    lesson: '入口没有固定归属，交换两艇的接入侧也能安排先后。',
    brief: '右上小艇要先到。看看两艇是否应该交换接入方向。',
    hints: ['观察汇口左侧那格被哪些东西围住。', '下方小艇一旦选西口，几乎没有绕路余地。', '右上小艇先下到西口，下方小艇绕上边接北口。'],
    routes: ['22 SEEES', '13 NNEESSEES'], arrivalTicks: [5, 9],
    counterexamples: [counter('各取看上去最近的入口', 'collision', ['22 ESEES', '13 EEEES'], 2, [3, 3])],
  }),
  level(8, '一边收短一边展开', [
    '####B.#',
    '####..#',
    '#A..M-X',
    '#..####',
  ], {
    merges: { M: 'NWE' },
    decision: '在两个有限绕行区同时比较快慢',
    lesson: '后艇能绕的距离有限，先艇也需要保持短路。',
    brief: '两边都有小岔路，试着让两艇在一前一后的拍子入队。',
    hints: ['看看左下和右上各自还能多走多少格。', '上艇绕过右上小湾也只慢两步。', '左艇保持直行，上艇绕完右上小湾再进北口。'],
    routes: ['12 EEEEE', '40 ESWSEE'], arrivalTicks: [5, 6],
    counterexamples: [
      counter('两艇都用各自较长的路线', 'order', ['12 SENEEEE', '40 ESWSEE'], 6, [6, 2]),
      counter('两艇都用各自较短的路线', 'order', ['12 EEEEE', '40 SSEE'], 4, [6, 2]),
    ],
  }),
  level(9, '两路别交叉', [
    '##B...#',
    '......#',
    'A....#.',
    '....M.X',
    '.#.....',
  ], {
    merges: { M: 'NWE' },
    decision: '改入口让两条来路不交叉',
    lesson: '每艇单看都能走的路线，合在一起可能需要不存在的交叉轨。',
    brief: '一艘从左来，一艘从上来。两条轨尽量各走各的。',
    hints: ['想象左艇直走、上艇直下时哪一格会重叠。', '普通格只接两个端口，两线不能交叉。', '左艇向下一排走西口，上艇经右上空地走北口。'],
    routes: ['02 SEEEEEE', '20 EEESWSSEE'], arrivalTicks: [7, 9],
    counterexamples: [counter('横竖路线交叉时补上第二条', 'degree', ['02 EEEESEE', '20 SSSEEEE'])],
  }),
  level(10, '窄道不能对开', [
    '###X##',
    '...M..',
    '.A..B.',
    '..##..',
  ], {
    merges: { M: 'WEN' },
    decision: '识别相邻艇会沿同一边相向换位',
    lesson: '即使下一格不同，两艇沿同一边交换位置也会冲突。',
    brief: '两艘小艇面对同一条近路。给它们各找一个向上的入口。',
    hints: ['两艇连在同一条横轨上时会往哪走？', '它们可能在一拍内交换位置，仍然算冲突。', '左艇从左边转上去，右艇先向右再走汇口的东侧。'],
    routes: ['12 NEEN', '42 ENWWN'], arrivalTicks: [4, 5],
    counterexamples: [counter('用中间横轨直接把两艇相连', 'collision', ['12 EEE'], 2, [2, 2])],
  }),
  level(11, '不是每处都能汇合', [
    '...B...',
    '....2X.',
    'A...M..',
    '##.....',
    '.......',
  ], {
    merges: { M: 'WSN' },
    decision: '留出实际汇口的侧面接入线',
    lesson: '直轨中段没有第三个口，另一条路要去找固定汇口。',
    brief: '左艇的直轨很近，但上艇也得找到真实的汇口。',
    hints: ['汇口朝西、朝南两侧是入口。', '从上艇直下会撞上左艇的直轨，接不成岔路。', '让上艇绕过出口右侧，到汇口下方接入。'],
    routes: ['02 EEEENE', '30 EEESSSWWNNE'], arrivalTicks: [6, 11],
    counterexamples: [counter('给左艇直轨临时加一个北侧入口', 'degree', ['02 EEEENE', '30 SS'])],
  }),
  level(12, '夹口留给一艘', [
    '.....#.',
    '...B...',
    '.......',
    '#A..M.X',
    '###...#',
  ], {
    merges: { M: 'NWE' },
    decision: '同时排除占用夹口和同拍的方案',
    lesson: '能一起铺下和能错拍通过，是两个不同的检查。',
    brief: '两个方向都能绕。先看两条路占哪里，再看谁先到。',
    hints: ['汇口左上方的夹口可能被两条线同时使用。', '把左艇放回原排能让出夹口，但上艇仍要比它晚到。', '左艇直行，上艇改走汇口右上方的回弯。'],
    routes: ['13 EEEEE', '31 EESWSEE'], arrivalTicks: [5, 7],
    counterexamples: [
      counter('左艇往上绕，跟上艇争左上夹口', 'degree', ['13 NEESEEE', '31 SESEE']),
      counter('把左艇放回直路，但上艇也走近路', 'collision', ['13 EEEEE', '31 ESSEE'], 3, [4, 3]),
    ],
  }),
  level(13, '一段路，两艘艇', [
    '...#.B.',
    '.......',
    'A..M...',
    '..#....',
    '...#..X',
  ], {
    merges: { M: 'NWE' },
    decision: '把两条接驳线和一条公共尾线分开规划',
    lesson: '两条来路在汇口会合后，只需铺一条公共轨到出口。',
    brief: '两艇会合后还要拐向右下方。给它们铺好共用的一段。',
    hints: ['汇口的出口箭头指向右边。', '两艘艇都从同一个箭头离开，后半段可以共用。', '先从汇口向右铺一格，再绕向右下队列，最后接好两条来路。'],
    routes: ['02 EEEESEES', '50 WSWSESEES'], arrivalTicks: [8, 9],
    counterexamples: [counter('画完两条来路就启动', 'broken', ['02 EEE', '50 WSWS'], 4)],
  }),
  level(14, '跟着前艇转弯', [
    '.#....',
    '......',
    'A.M4..',
    '.....X',
    '.B....',
  ], {
    merges: { M: 'SWE' },
    decision: '保留一拍间隔并同向通过固定弯轨',
    lesson: '前艇在同一拍离开、后艇同向进格，允许安全跟随。',
    brief: '两艇会挨得很近。看看能不能共用同一个弯道。',
    hints: ['数一数两艇各自到汇口要几步。', '差一拍已经够用，弯道不需要再留空格。', '左艇直接进西口，下艇从下面接南口，共用右侧固定弯轨。'],
    routes: ['02 EEENEESS', '14 ENNENEESS'], arrivalTicks: [8, 9],
    counterexamples: [counter('为留空格把应先到的左艇也绕长', 'order', ['02 NESEENEESS', '14 ENNENEESS'], 9, [5, 3])],
  }),
  level(15, '下游先接客', [
    '...B..#',
    '......#',
    'A.M..NX',
    '#......',
    '...C...',
    '##.....',
  ], {
    merges: { M: 'NWE', N: 'SWE' }, order: 'CAB',
    decision: '让下游来艇越过上游已合流的两艇',
    lesson: '先到第一个汇口不等于先归队，下游的小艇也能领队。',
    brief: '下方小艇要最先归队，再轮到左艇和上艇。',
    hints: ['两座汇口离出口的距离不同。', '左艇虽先经过上游汇口，但还要走到下游。', '下艇由下方近路直接接第二座汇口，把绕路留给上艇。'],
    routes: ['02 EEEEEE', '30 WSSEEEE', '34 EENNE'], arrivalTicks: [5, 6, 7],
    counterexamples: [counter('第三艇也绕下面一圈', 'collision', ['02 EEEEEE', '30 WSSEEEE', '34 SEENNNE'], 6, [5, 2])],
  }),
  level(16, '公用段也会改拍子', [
    '....B..',
    '...#...',
    'A.M....',
    '.....NX',
    '.......',
    'C......',
  ], {
    merges: { M: 'NWE', N: 'NSE' }, order: 'ACB',
    decision: '调整首段公用轨可移动整对艇的到达窗',
    lesson: '第一段共用轨只影响上游两艇，能一起提前或推后。',
    brief: '下方小艇要插在两艇之间。先决定两座汇口之间怎么接。',
    hints: ['从第一座汇口离开的两艇会走同一条线。', '这段线多拐两格，两艇都会迟两拍，下艇不会变。', '先让两座汇口沿第三排走近路，下艇用底部近路到第二座汇口。'],
    routes: ['02 EEEEESE', '40 WWSSEEESE', '05 EEEEENNE'],
    arrivalTicks: [7, 8, 9],
    counterexamples: [counter('两座汇口之间多拐一层', 'order', ['02 EEESENESE', '40 WWSSESENESE', '05 EEEEENNE'], 8, [6, 3])],
  }),
  level(17, '借用旧桥', [
    '......',
    '.---..',
    'A....X',
    '..#...',
  ], {
    budget: 5,
    decision: '按可编辑格数而非路程计算消耗',
    lesson: '固定旧轨免用额度，所以更长的路线有时更省轨。',
    brief: '只有五格新轨。看看上方的旧桥还能接到哪里。',
    hints: ['上方三格旧轨不计入额度。', '横穿第三排需要六格新轨，起点和出口也计入。', '从小艇向上接旧桥西端，再沿右边接回出口。'],
    routes: ['02 NEEEEES'], arrivalTicks: [7],
    counterexamples: [counter('直画到出口，忘了起点和出口也计数', 'budget', ['02 EEEEE'])],
  }),
  level(18, '把余量留给后艇', [
    '.#.X...',
    '.......',
    '..#....',
    '.B.M.A.',
    '....#..',
  ], {
    merges: { M: 'WEN' }, budget: 9,
    decision: '把两格额外消耗放到正确支路',
    lesson: '同样用满九格，给不同小艇绕行会有不同结果。',
    brief: '右艇要先归队。九格新轨只够一边多绕两格。',
    hints: ['先计算两艇都走近路时的用量。', '两格余量用在左艇能错开时刻，用在右艇会把顺序颠倒。', '右艇直接接东口，左艇只从底下绕一格宽。'],
    routes: ['53 WWNNN', '13 SENENNN'], arrivalTicks: [5, 7],
    counterexamples: [
      counter('把仅有的两格余量用在右艇', 'order', ['53 NWSWNNN', '13 EENNN'], 5, [3, 0]),
      counter('左艇绕得安全却超过额度', 'budget', ['53 WWNNN', '13 WSEENENNN']),
    ],
  }),
  level(19, '公用线别花冤枉轨', [
    '......X',
    '...#...',
    '.......',
    'A.M....',
    '.#.....',
    '..B....',
  ], {
    merges: { M: 'SWN' }, budget: 13,
    decision: '用短共享尾段保住分支的绕行空间',
    lesson: '公共尾段绕远只会一起变慢，却会占用错开两艇的轨道。',
    brief: '两艇需要错开，出口又很远。把有限的轨留给能改先后的那一段。',
    hints: ['从两艇分开的来路和共用的尾段分别数轨道。', '共用尾段绕远不改变谁先归队，还会用掉新轨。', '两艇在下半区错开，汇口出来后沿第三排向右，再朝出口转。'],
    routes: ['03 EENEEEENN', '25 ENWNNEEEENN'], arrivalTicks: [9, 11],
    counterexamples: [counter('两艇错开了，却把共用尾段画成长回弯', 'budget', ['03 EENWNNEEEEE', '25 ENWNNWNNEEEEE'])],
  }),
  level(20, '旧线借给最后一艘', [
    '..B....',
    '.......',
    '.M.....',
    'A...NX.',
    '.......',
    '.....C.',
    '...1--4',
  ], {
    merges: { M: 'NWE', N: 'NSE' }, budget: 14,
    decision: '用固定轨延迟第三艇同时维持低消耗',
    lesson: '旧轨既能节省新轨，也能提供足够长的行驶距离。',
    brief: '下艇应该最后归队，但新轨不够画大弯。试着借用最下面的旧轨。',
    hints: ['比较下艇直达第二座汇口和绕旧轨各要几拍。', '直达太早，用新轨绕行会超额，固定旧轨只增加时间。', '下艇先向右接旧轨东端，穿过旧轨再绕回第二座汇口。'],
    routes: ['03 NEEEESE', '20 WSSEEESE', '55 ESWWWNNENE'], arrivalTicks: [7, 8, 10],
    counterexamples: [
      counter('下艇直达，虽然省格却抢先', 'order', ['03 NEEEESE', '20 WSSEEESE', '55 WNNE'], 4, [5, 3]),
      counter('不用固定轨，另画一条同样长的下方回弯', 'budget', ['03 NEEEESE', '20 WSSEEESE', '55 WWWNNESENE']),
    ],
  }),
  level(21, '先从右港来', [
    'C...B..',
    '.......',
    '....M.A',
    '...#...',
    '..N..X.',
    '...#...',
    '.......',
  ], {
    merges: { M: 'NEW', N: 'WNE' }, order: 'BAC',
    decision: '在折返的双汇口中先落实上游的反序',
    lesson: '先确定上游两艇的相对顺序，再给最后一艇留足路程。',
    brief: '上艇领队，右艇紧随，左艇最后。第一座汇口先朝左，再折回出口。',
    hints: ['上方和右侧的小艇都离第一座汇口两格。', '右艇需要让上艇先过第一口，左艇则要等两艇通过第二口。', '右艇绕右下的小弯。左艇走最下面再折回第二座汇口。'],
    routes: ['62 SWNWWWSSEEE', '40 SSWWSSEEE', '00 SSSSSSENNEEEE'], arrivalTicks: [9, 11, 13],
    counterexamples: [counter('顺着图面从两侧直入第一座汇口', 'collision', ['62 WWWWSSEEE', '40 SSWWSSEEE', '00 SSSSSSENNEEEE'], 2, [4, 2])],
  }),
  level(22, '刚好在中间', [
    '.......',
    '....##B',
    '.A.M###',
    '......C',
    '.......',
    '...N...',
    '...X...',
  ], {
    merges: { M: 'NWS', N: 'NES' }, order: 'ACB',
    decision: '在前后艇的两道冲突边界之间插入第三艇',
    lesson: '插队要避开前后两艇，迟得刚好才有位置。',
    brief: '右下艇要排在中间。先比较其他两艇到第二座汇口的时刻。',
    hints: ['右上艇到第一座汇口前，要先绕上面的货箱。', '右下艇走近路会撞上左艇，绕太远又会撞上右上艇。', '右下艇沿右边到最下面一排，再折回第二座汇口的右侧。'],
    routes: ['12 EESSSS', '61 NWWWSSSSSS', '63 SSSWWNWS'], arrivalTicks: [6, 8, 10],
    counterexamples: [
      counter('第三艇走近路撞上头艇', 'collision', ['12 EESSSS', '61 NWWWSSSSSS', '63 SSWWWS'], 5, [3, 5]),
      counter('第三艇在右下多绕一层，撞上尾艇', 'collision', ['12 EESSSS', '61 NWWWSSSSSS', '63 SWSESWWNWS'], 9, [3, 5]),
    ],
  }),
  level(23, '谁在前港会合', [
    '##C.-..',
    '##..B..',
    'A.M..NX',
    '...#...',
  ], {
    merges: { M: 'NWE', N: 'NWE' },
    decision: '决定哪两艇先组成共享队列',
    lesson: '起点靠近哪座汇口不决定归属，换组可以改变整队次序。',
    brief: '依次送左艇、中间艇、上艇归队。谁应该先和左艇会合？',
    hints: ['中间艇靠近右侧汇口，但也能向左。', '若中间艇抢先进入右口，上艇再怎么绕都不能让左艇领先。', '让中间艇沿第二排向左接第一座汇口，上艇走顶部旧轨再从右边下来。'],
    routes: ['02 EEEEEE', '41 WWSEEEE', '20 EEEESWSE'], arrivalTicks: [6, 7, 8],
    counterexamples: [counter('让两艇各自去近的汇口，只给上艇绕路', 'order', ['02 EEEEEE', '41 ESE', '20 ESWSEEEE'], 3, [6, 2])],
  }),
  level(24, '同一趟星光', [
    '.......',
    '.B...#C',
    '.......',
    '.M...#.',
    '..#.N..',
    '.A..|..',
    '..#.X..',
  ], {
    merges: { M: 'NSE', N: 'NES' }, order: 'BCA', budget: 17,
    decision: '在预算内让第二汇口夹入一艇并保住整队间隔',
    lesson: '先定共用路线和会合时刻，再检查每个额外弯道值不值得。',
    brief: '上艇领队，右艇插在中间，下艇收尾。把三艘艇带到下方队列。',
    hints: ['从出口倒着找，两座汇口之间只需要画一条线。', '下艇必须比上艇晚，但多绕一层会用掉右艇需要的余量。', '上艇直进第一座汇口，下艇只绕左边小弯，右艇绕到第二座汇口右侧。'],
    routes: ['15 WNENEEESSS', '11 SSEEESSS', '61 SSSSWNWSS'], arrivalTicks: [8, 9, 10],
    counterexamples: [
      counter('右艇直取东口，没有排在两艇之间', 'order', ['15 WNENEEESSS', '11 SSEEESSS', '61 SSSWWSS'], 7, [4, 6]),
      counter('下艇多绕一层，虽仍能按序却超额', 'budget', ['11 SSEEESSS', '61 SSSSWNWSS', '15 SWNNENEEESSS']),
    ],
  }),
];

export function getLevel(id) {
  return LEVELS.find((entry) => entry.id === id);
}
