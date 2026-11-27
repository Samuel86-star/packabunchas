// Godot-owned authored signal catalog, including the supported baseline revision.
const freeze = value => { if (value && typeof value === 'object') { Object.values(value).forEach(freeze); Object.freeze(value); } return value; };
export const SIGNAL_LEVELS = freeze([
  {
    "id": "signal:01",
    "localId": "S01",
    "title": "第一道缝",
    "rulesVersion": 1,
    "levelVersion": 1,
    "source": "phase-one-authored",
    "evidence": {
      "status": "candidate",
      "solvability": "witness",
      "necessity": "unproven",
      "optimality": "unproven",
      "humanPlaytest": "not-run"
    },
    "expectedTopology": "chain",
    "teaching": "比较开放缝的两对符号，再把四张预置链延长到七张。",
    "deck": {
      "A": [
        0,
        1,
        2,
        5,
        2,
        3
      ],
      "B": [
        2,
        3,
        5,
        4,
        4,
        5
      ],
      "C": [
        4,
        5,
        0,
        2,
        0,
        2
      ],
      "D": [
        0,
        2,
        4,
        3,
        1,
        4
      ],
      "E": [
        1,
        4,
        2,
        0,
        3,
        5
      ],
      "F": [
        3,
        5,
        4,
        1,
        2,
        0
      ],
      "G": [
        2,
        0,
        5,
        3,
        4,
        1
      ],
      "H": [
        1,
        5,
        3,
        0,
        4,
        2
      ],
      "I": [
        5,
        3,
        1,
        1,
        0,
        4
      ]
    },
    "initialPoses": {
      "A": {
        "x": 0,
        "y": 0,
        "r": 0
      },
      "B": {
        "x": 0,
        "y": 3,
        "r": 0
      },
      "C": {
        "x": 0,
        "y": 6,
        "r": 0
      },
      "D": {
        "x": 0,
        "y": 9,
        "r": 0
      }
    },
    "witness": [
      {
        "type": "place",
        "id": "E",
        "x": 0,
        "y": 12
      },
      {
        "type": "place",
        "id": "F",
        "x": 0,
        "y": 15
      },
      {
        "type": "place",
        "id": "G",
        "x": 0,
        "y": 18
      },
      {
        "type": "read"
      }
    ],
    "counterexamples": [
      {
        "id": "only-first-symbol-matches",
        "actions": [
          {
            "type": "place",
            "id": "H",
            "x": 0,
            "y": 12
          },
          {
            "type": "read"
          }
        ],
        "expected": {
          "pair": [
            "D",
            "H"
          ],
          "contacts": 2,
          "matches": 1
        },
        "recovery": [
          {
            "type": "return",
            "id": "H"
          },
          {
            "type": "place",
            "id": "E",
            "x": 0,
            "y": 12
          },
          {
            "type": "place",
            "id": "F",
            "x": 0,
            "y": 15
          },
          {
            "type": "place",
            "id": "G",
            "x": 0,
            "y": 18
          },
          {
            "type": "read"
          }
        ]
      }
    ],
    "hints": {
      "observe": "看看预置链末端的两枚符号。",
      "relation": "同一条缝的两对符号都要相同，只对一格不够。"
    },
    "evidenceBoundary": "见证验证单缝匹配与七张连通；预置可拆开，未证明开放末端或某张牌必须使用。"
  },
  {
    "id": "signal:02",
    "localId": "S02",
    "title": "旋转读信",
    "rulesVersion": 1,
    "levelVersion": 2,
    "source": "phase-one-authored",
    "evidence": {
      "status": "candidate",
      "solvability": "witness",
      "necessity": "turn-proven",
      "optimality": "unproven",
      "humanPlaytest": "not-run"
    },
    "expectedTopology": "bent-chain",
    "teaching": "保留三张竖链，旋转横卡后比较侧缝的符号顺序，再延伸转弯。",
    "deck": {
      "A": [
        0,
        1,
        2,
        3,
        4,
        5
      ],
      "B": [
        4,
        5,
        4,
        5,
        0,
        1
      ],
      "C": [
        0,
        1,
        0,
        1,
        2,
        3
      ],
      "D": [
        0,
        1,
        2,
        3,
        1,
        3
      ],
      "E": [
        2,
        3,
        4,
        5,
        0,
        1
      ],
      "F": [
        2,
        5,
        3,
        1,
        2,
        3
      ],
      "G": [
        2,
        3,
        2,
        3,
        0,
        5
      ],
      "H": [
        3,
        0,
        2,
        1,
        5,
        4
      ],
      "I": [
        4,
        5,
        0,
        1,
        2,
        3
      ]
    },
    "initialPoses": {
      "A": {
        "x": 0,
        "y": 0,
        "r": 0
      },
      "B": {
        "x": 0,
        "y": 3,
        "r": 0
      },
      "C": {
        "x": 0,
        "y": 6,
        "r": 0
      }
    },
    "witness": [
      {
        "type": "rotate",
        "id": "D"
      },
      {
        "type": "place",
        "id": "D",
        "x": 2,
        "y": 7
      },
      {
        "type": "rotate",
        "id": "E"
      },
      {
        "type": "place",
        "id": "E",
        "x": 5,
        "y": 7
      },
      {
        "type": "place",
        "id": "F",
        "x": 8,
        "y": 7
      },
      {
        "type": "place",
        "id": "G",
        "x": 8,
        "y": 10
      },
      {
        "type": "read"
      }
    ],
    "counterexamples": [
      {
        "id": "unrotated-order",
        "actions": [
          {
            "type": "place",
            "id": "D",
            "x": 2,
            "y": 7
          },
          {
            "type": "place",
            "id": "E",
            "x": 20,
            "y": 0
          },
          {
            "type": "place",
            "id": "F",
            "x": 30,
            "y": 0
          },
          {
            "type": "place",
            "id": "G",
            "x": 40,
            "y": 0
          },
          {
            "type": "read"
          }
        ],
        "expected": {
          "pair": [
            "C",
            "D"
          ],
          "contacts": 2,
          "matches": 0,
          "count": 7
        },
        "recovery": [
          {
            "type": "rotate",
            "id": "D"
          },
          {
            "type": "rotate",
            "id": "E"
          },
          {
            "type": "place",
            "id": "E",
            "x": 5,
            "y": 7
          },
          {
            "type": "place",
            "id": "F",
            "x": 8,
            "y": 7
          },
          {
            "type": "place",
            "id": "G",
            "x": 8,
            "y": 10
          },
          {
            "type": "read"
          }
        ]
      }
    ],
    "hints": {
      "observe": "比较纸卡D转向前后的左侧两枚符号。",
      "relation": "转向带着六枚符号一起转；同样的位置，接缝顺序可能不同。"
    },
    "evidenceBoundary": "全九卡的连通终局枚举排除了零转向解；预置仍可拆，其他合法的转向解均可通过。"
  },
  {
    "id": "signal:03",
    "localId": "S03",
    "title": "七张成组",
    "rulesVersion": 1,
    "levelVersion": 1,
    "source": "phase-one-authored",
    "evidence": {
      "status": "candidate",
      "solvability": "witness",
      "necessity": "unproven",
      "optimality": "unproven",
      "humanPlaytest": "not-run"
    },
    "expectedTopology": "bent-chain",
    "teaching": "数量达到七张且每条接缝正确仍不够；把分开的两组卡接成一体。",
    "deck": {
      "A": [
        0,
        1,
        2,
        3,
        4,
        5
      ],
      "B": [
        4,
        5,
        4,
        5,
        0,
        1
      ],
      "C": [
        0,
        1,
        0,
        1,
        2,
        3
      ],
      "D": [
        0,
        1,
        2,
        3,
        1,
        3
      ],
      "E": [
        2,
        3,
        4,
        5,
        0,
        1
      ],
      "F": [
        2,
        5,
        3,
        1,
        2,
        3
      ],
      "G": [
        2,
        3,
        4,
        0,
        2,
        5
      ],
      "H": [
        3,
        0,
        2,
        1,
        5,
        4
      ],
      "I": [
        4,
        5,
        0,
        1,
        2,
        3
      ]
    },
    "initialPoses": {
      "A": {
        "x": 0,
        "y": 0,
        "r": 0
      },
      "B": {
        "x": 0,
        "y": 3,
        "r": 0
      }
    },
    "witness": [
      {
        "type": "place",
        "id": "C",
        "x": 0,
        "y": 6
      },
      {
        "type": "rotate",
        "id": "D"
      },
      {
        "type": "place",
        "id": "D",
        "x": 2,
        "y": 7
      },
      {
        "type": "rotate",
        "id": "E"
      },
      {
        "type": "place",
        "id": "E",
        "x": 5,
        "y": 7
      },
      {
        "type": "place",
        "id": "F",
        "x": 8,
        "y": 7
      },
      {
        "type": "place",
        "id": "G",
        "x": 8,
        "y": 4
      },
      {
        "type": "read"
      }
    ],
    "counterexamples": [
      {
        "id": "seven-in-two-matched-groups",
        "actions": [
          {
            "type": "place",
            "id": "C",
            "x": 0,
            "y": 6
          },
          {
            "type": "rotate",
            "id": "D"
          },
          {
            "type": "place",
            "id": "D",
            "x": 2,
            "y": 7
          },
          {
            "type": "rotate",
            "id": "E"
          },
          {
            "type": "place",
            "id": "E",
            "x": 5,
            "y": 7
          },
          {
            "type": "place",
            "id": "F",
            "x": 8,
            "y": 0
          },
          {
            "type": "place",
            "id": "G",
            "x": 8,
            "y": 3
          },
          {
            "type": "read"
          }
        ],
        "expected": {
          "count": 7,
          "components": [
            [
              "A",
              "B",
              "C",
              "D",
              "E"
            ],
            [
              "F",
              "G"
            ]
          ],
          "badSeams": 0,
          "connected": false
        },
        "recovery": [
          {
            "type": "place",
            "id": "F",
            "x": 8,
            "y": 7
          },
          {
            "type": "place",
            "id": "G",
            "x": 8,
            "y": 4
          },
          {
            "type": "read"
          }
        ]
      }
    ],
    "hints": {
      "observe": "数一数纸面上的卡，再看看它们分成几组。",
      "relation": "两组内部都接对了，仍要把七张通过正确接缝连成一体。"
    },
    "evidenceBoundary": "反例有七张、五条正确双格接缝，但分成五张与两张两组；移动两张后连通。复用已教侧缝转向以集中检查数量与连通，未证明指定卡或拓扑必要。"
  },
  {
    "id": "signal:04",
    "localId": "S04",
    "title": "分支的选择",
    "rulesVersion": 1,
    "levelVersion": 2,
    "source": "fusion-signal-deck-with-authored-preset",
    "evidence": {
      "status": "candidate",
      "solvability": "witness",
      "necessity": "branch-proven",
      "optimality": "unproven",
      "humanPlaytest": "not-run"
    },
    "expectedTopology": "branched-tree",
    "teaching": "从三张竖链的中间卡接出两侧分支，逐边比较候选。",
    "deck": {
      "A": [
        5,
        1,
        5,
        0,
        4,
        1
      ],
      "B": [
        1,
        2,
        3,
        3,
        1,
        0
      ],
      "C": [
        0,
        2,
        2,
        3,
        5,
        1
      ],
      "D": [
        5,
        4,
        2,
        3,
        0,
        5
      ],
      "E": [
        4,
        1,
        4,
        4,
        2,
        4
      ],
      "F": [
        5,
        4,
        1,
        4,
        1,
        2
      ],
      "G": [
        3,
        3,
        0,
        0,
        3,
        1
      ],
      "H": [
        1,
        2,
        1,
        3,
        1,
        0
      ],
      "I": [
        2,
        2,
        3,
        3,
        0,
        0
      ]
    },
    "initialPoses": {
      "C": {
        "x": 3,
        "y": 0,
        "r": 0
      },
      "A": {
        "x": 3,
        "y": 3,
        "r": 0
      },
      "E": {
        "x": 3,
        "y": 6,
        "r": 0
      }
    },
    "witness": [
      {
        "type": "rotate",
        "id": "D"
      },
      {
        "type": "place",
        "id": "D",
        "x": 0,
        "y": 4
      },
      {
        "type": "rotate",
        "id": "B"
      },
      {
        "type": "place",
        "id": "B",
        "x": 5,
        "y": 3
      },
      {
        "type": "rotate",
        "id": "F"
      },
      {
        "type": "place",
        "id": "F",
        "x": 8,
        "y": 3
      },
      {
        "type": "place",
        "id": "G",
        "x": 6,
        "y": 0
      },
      {
        "type": "read"
      }
    ],
    "counterexamples": [
      {
        "id": "wrong-side-branch",
        "actions": [
          {
            "type": "rotate",
            "id": "H"
          },
          {
            "type": "place",
            "id": "H",
            "x": 0,
            "y": 4
          },
          {
            "type": "place",
            "id": "B",
            "x": 20,
            "y": 0
          },
          {
            "type": "place",
            "id": "F",
            "x": 30,
            "y": 0
          },
          {
            "type": "place",
            "id": "G",
            "x": 40,
            "y": 0
          },
          {
            "type": "read"
          }
        ],
        "expected": {
          "pair": [
            "A",
            "H"
          ],
          "contacts": 2,
          "matches": 0,
          "count": 7
        },
        "recovery": [
          {
            "type": "return",
            "id": "H"
          },
          {
            "type": "rotate",
            "id": "D"
          },
          {
            "type": "place",
            "id": "D",
            "x": 0,
            "y": 4
          },
          {
            "type": "rotate",
            "id": "B"
          },
          {
            "type": "place",
            "id": "B",
            "x": 5,
            "y": 3
          },
          {
            "type": "rotate",
            "id": "F"
          },
          {
            "type": "place",
            "id": "F",
            "x": 8,
            "y": 3
          },
          {
            "type": "place",
            "id": "G",
            "x": 6,
            "y": 0
          },
          {
            "type": "read"
          }
        ]
      }
    ],
    "hints": {
      "observe": "看看竖链中间的A卡两侧。",
      "relation": "中段卡可以向多边延伸，每条缝都需要独立匹配。"
    },
    "evidenceBoundary": "含全部朝向的连通终局枚举排除了无分支的七卡链及环；通过仍以实际接缝与连通为准。"
  },
  {
    "id": "signal:05",
    "localId": "S05",
    "title": "相同第一格",
    "rulesVersion": 1,
    "levelVersion": 1,
    "source": "phase-one-authored",
    "evidence": {
      "status": "candidate",
      "solvability": "witness",
      "necessity": "unproven",
      "optimality": "unproven",
      "humanPlaytest": "not-run"
    },
    "expectedTopology": "chain",
    "difficulty": "D2",
    "teaching": "两张候选的第一对符号相同，比较第二对再决定把哪张放上去。",
    "deck": {
      "A": [
        5,
        2,
        0,
        0,
        2,
        4
      ],
      "B": [
        2,
        4,
        4,
        4,
        0,
        4
      ],
      "C": [
        1,
        2,
        3,
        1,
        4,
        1
      ],
      "D": [
        1,
        0,
        4,
        3,
        1,
        2
      ],
      "E": [
        5,
        3,
        5,
        1,
        1,
        0
      ],
      "F": [
        0,
        3,
        1,
        0,
        5,
        3
      ],
      "G": [
        2,
        3,
        0,
        4,
        1,
        1
      ],
      "H": [
        4,
        1,
        2,
        1,
        5,
        3
      ],
      "I": [
        4,
        1,
        3,
        0,
        5,
        2
      ]
    },
    "initialPoses": {
      "A": {
        "x": 0,
        "y": 18,
        "r": 0
      },
      "B": {
        "x": 0,
        "y": 21,
        "r": 0
      }
    },
    "witness": [
      {
        "type": "place",
        "id": "I",
        "x": 0,
        "y": 15
      },
      {
        "type": "place",
        "id": "C",
        "x": 0,
        "y": 12
      },
      {
        "type": "place",
        "id": "D",
        "x": 0,
        "y": 9
      },
      {
        "type": "place",
        "id": "E",
        "x": 0,
        "y": 6
      },
      {
        "type": "place",
        "id": "F",
        "x": 0,
        "y": 3
      },
      {
        "type": "read"
      }
    ],
    "counterexamples": [
      {
        "id": "same-first-cell",
        "actions": [
          {
            "type": "place",
            "id": "H",
            "x": 0,
            "y": 15
          },
          {
            "type": "place",
            "id": "C",
            "x": 0,
            "y": 12
          },
          {
            "type": "place",
            "id": "D",
            "x": 0,
            "y": 9
          },
          {
            "type": "place",
            "id": "E",
            "x": 0,
            "y": 6
          },
          {
            "type": "place",
            "id": "F",
            "x": 0,
            "y": 3
          },
          {
            "type": "read"
          }
        ],
        "expected": {
          "count": 7,
          "pair": [
            "A",
            "H"
          ],
          "contacts": 2,
          "matches": 1
        },
        "recovery": [
          {
            "type": "return",
            "id": "H"
          },
          {
            "type": "place",
            "id": "I",
            "x": 0,
            "y": 15
          },
          {
            "type": "read"
          }
        ]
      }
    ],
    "hints": {
      "observe": "把 I 卡和 H 卡并排比一比：它们只有一处符号相同。",
      "relation": "同一条缝的两对符号都要分别相同，只对第一对还不够。"
    },
    "hintExamples": {
      "authorPath": {
        "from": [],
        "action": {
          "type": "place",
          "id": "I",
          "x": 0,
          "y": 15
        }
      },
      "alternative": {
        "from": [
          {
            "type": "place",
            "id": "H",
            "x": 0,
            "y": 15
          }
        ],
        "action": {
          "type": "return",
          "id": "H"
        }
      },
      "relationFallback": {
        "from": [
          {
            "type": "place",
            "id": "I",
            "x": 0,
            "y": 15
          },
          {
            "type": "place",
            "id": "C",
            "x": 0,
            "y": 12
          },
          {
            "type": "place",
            "id": "D",
            "x": 0,
            "y": 9
          },
          {
            "type": "place",
            "id": "E",
            "x": 0,
            "y": 6
          },
          {
            "type": "place",
            "id": "F",
            "x": 0,
            "y": 3
          },
          {
            "type": "place",
            "id": "H",
            "x": 0,
            "y": 0
          }
        ]
      }
    },
    "evidenceBoundary": "见证验证双候选同位、正确候选两对都匹配、换回后主动译读通关；诱例摆满七张后译读指向 A–H 的符号错配（接触两格、只匹配第一对）。穷举确认预置开放端只有 I 能以正确接缝接上，H 可以放上去但第二对不匹配。未证明必须使用 I 卡或必须从这一端起手。"
  },
  {
    "id": "signal:06",
    "localId": "S06",
    "title": "留在手里的两张",
    "rulesVersion": 1,
    "levelVersion": 1,
    "source": "phase-one-authored",
    "evidence": {
      "status": "candidate",
      "solvability": "witness",
      "necessity": "unproven",
      "optimality": "unproven",
      "humanPlaytest": "not-run"
    },
    "expectedTopology": "chain",
    "difficulty": "D2",
    "teaching": "九张只放七张：先组出连通的七张，多放的那两张要留在手里。",
    "deck": {
      "A": [
        0,
        1,
        0,
        5,
        5,
        5
      ],
      "B": [
        2,
        3,
        3,
        4,
        0,
        1
      ],
      "C": [
        4,
        5,
        3,
        0,
        2,
        3
      ],
      "D": [
        0,
        2,
        3,
        1,
        4,
        5
      ],
      "E": [
        1,
        3,
        3,
        3,
        0,
        2
      ],
      "F": [
        2,
        4,
        1,
        4,
        1,
        3
      ],
      "G": [
        3,
        5,
        2,
        0,
        2,
        4
      ],
      "H": [
        0,
        4,
        4,
        3,
        3,
        5
      ],
      "I": [
        5,
        0,
        0,
        3,
        0,
        2
      ]
    },
    "initialPoses": {},
    "witness": [
      {
        "type": "place",
        "id": "A",
        "x": 0,
        "y": 21
      },
      {
        "type": "place",
        "id": "B",
        "x": 0,
        "y": 18
      },
      {
        "type": "place",
        "id": "C",
        "x": 0,
        "y": 15
      },
      {
        "type": "place",
        "id": "D",
        "x": 0,
        "y": 12
      },
      {
        "type": "place",
        "id": "E",
        "x": 0,
        "y": 9
      },
      {
        "type": "place",
        "id": "F",
        "x": 0,
        "y": 6
      },
      {
        "type": "place",
        "id": "G",
        "x": 0,
        "y": 3
      },
      {
        "type": "read"
      }
    ],
    "counterexamples": [
      {
        "id": "all-nine-on-paper",
        "actions": [
          {
            "type": "place",
            "id": "A",
            "x": 0,
            "y": 21
          },
          {
            "type": "place",
            "id": "B",
            "x": 0,
            "y": 18
          },
          {
            "type": "place",
            "id": "C",
            "x": 0,
            "y": 15
          },
          {
            "type": "place",
            "id": "D",
            "x": 0,
            "y": 12
          },
          {
            "type": "place",
            "id": "E",
            "x": 0,
            "y": 9
          },
          {
            "type": "place",
            "id": "F",
            "x": 0,
            "y": 6
          },
          {
            "type": "place",
            "id": "G",
            "x": 0,
            "y": 3
          },
          {
            "type": "place",
            "id": "H",
            "x": 0,
            "y": 0
          },
          {
            "type": "read"
          }
        ],
        "expected": {
          "count": 8,
          "badSeams": 0,
          "connected": true
        },
        "recovery": [
          {
            "type": "return",
            "id": "H"
          },
          {
            "type": "read"
          }
        ]
      }
    ],
    "hints": {
      "observe": "数一数托盘里还剩几张，再看纸面现在有几张。",
      "relation": "九张里只放七张；纸面多于七张时译读只会报数量，多放的卡要收回待选区。"
    },
    "hintExamples": {
      "authorPath": {
        "from": [],
        "action": {
          "type": "place",
          "id": "A",
          "x": 0,
          "y": 21
        }
      },
      "alternative": {
        "from": [
          {
            "type": "place",
            "id": "A",
            "x": 0,
            "y": 21
          },
          {
            "type": "place",
            "id": "B",
            "x": 0,
            "y": 18
          },
          {
            "type": "place",
            "id": "C",
            "x": 0,
            "y": 15
          },
          {
            "type": "place",
            "id": "D",
            "x": 0,
            "y": 12
          },
          {
            "type": "place",
            "id": "I",
            "x": 0,
            "y": 9
          }
        ],
        "action": {
          "type": "return",
          "id": "I"
        }
      },
      "relationFallback": {
        "from": [
          {
            "type": "place",
            "id": "A",
            "x": 0,
            "y": 21
          },
          {
            "type": "place",
            "id": "B",
            "x": 0,
            "y": 18
          },
          {
            "type": "place",
            "id": "C",
            "x": 0,
            "y": 15
          },
          {
            "type": "place",
            "id": "D",
            "x": 0,
            "y": 12
          },
          {
            "type": "place",
            "id": "E",
            "x": 0,
            "y": 9
          },
          {
            "type": "place",
            "id": "F",
            "x": 0,
            "y": 6
          },
          {
            "type": "place",
            "id": "G",
            "x": 0,
            "y": 3
          },
          {
            "type": "place",
            "id": "H",
            "x": 0,
            "y": 0
          }
        ]
      }
    },
    "evidenceBoundary": "见证验证空纸起手、九选七后主动译读通关；反例把第八张合法放下后译读报“纸面有8张，收回1张即可”，收回后恢复通关。穷举确认从作者首张 A 出发只有一处正确接缝（B 在 A 上方），另有一处需转向 90° 的侧接也算可行；未证明必须按作者顺序摆放，也未排除其他七张组合。"
  },
  {
    "id": "signal:07",
    "localId": "S07",
    "title": "一条长链",
    "rulesVersion": 1,
    "levelVersion": 1,
    "source": "phase-one-authored",
    "evidence": {
      "status": "candidate",
      "solvability": "witness",
      "necessity": "unproven",
      "optimality": "unproven",
      "humanPlaytest": "not-run"
    },
    "expectedTopology": "chain",
    "difficulty": "D1",
    "teaching": "为末端留出能延伸的边；接不上的卡要收回重摆。",
    "deck": {
      "A": [
        0,
        1,
        1,
        5,
        2,
        1
      ],
      "B": [
        2,
        3,
        3,
        1,
        0,
        1
      ],
      "C": [
        4,
        5,
        0,
        4,
        2,
        3
      ],
      "D": [
        0,
        2,
        4,
        2,
        4,
        5
      ],
      "E": [
        1,
        3,
        4,
        2,
        0,
        2
      ],
      "F": [
        2,
        4,
        1,
        1,
        1,
        3
      ],
      "G": [
        3,
        5,
        2,
        0,
        2,
        4
      ],
      "H": [
        2,
        0,
        5,
        0,
        1,
        3
      ],
      "I": [
        0,
        3,
        4,
        3,
        3,
        0
      ]
    },
    "initialPoses": {},
    "witness": [
      {
        "type": "place",
        "id": "A",
        "x": 0,
        "y": 21
      },
      {
        "type": "place",
        "id": "B",
        "x": 0,
        "y": 18
      },
      {
        "type": "place",
        "id": "C",
        "x": 0,
        "y": 15
      },
      {
        "type": "place",
        "id": "D",
        "x": 0,
        "y": 12
      },
      {
        "type": "place",
        "id": "E",
        "x": 0,
        "y": 9
      },
      {
        "type": "place",
        "id": "F",
        "x": 0,
        "y": 6
      },
      {
        "type": "place",
        "id": "G",
        "x": 0,
        "y": 3
      },
      {
        "type": "read"
      }
    ],
    "counterexamples": [
      {
        "id": "blocked-end",
        "actions": [
          {
            "type": "place",
            "id": "A",
            "x": 0,
            "y": 21
          },
          {
            "type": "place",
            "id": "B",
            "x": 0,
            "y": 18
          },
          {
            "type": "place",
            "id": "C",
            "x": 0,
            "y": 15
          },
          {
            "type": "place",
            "id": "D",
            "x": 0,
            "y": 12
          },
          {
            "type": "place",
            "id": "E",
            "x": 0,
            "y": 9
          },
          {
            "type": "place",
            "id": "H",
            "x": 0,
            "y": 6
          },
          {
            "type": "place",
            "id": "G",
            "x": 0,
            "y": 3
          },
          {
            "type": "read"
          }
        ],
        "expected": {
          "count": 7,
          "pair": [
            "G",
            "H"
          ],
          "contacts": 2,
          "matches": 1
        },
        "recovery": [
          {
            "type": "return",
            "id": "G"
          },
          {
            "type": "return",
            "id": "H"
          },
          {
            "type": "place",
            "id": "F",
            "x": 0,
            "y": 6
          },
          {
            "type": "place",
            "id": "G",
            "x": 0,
            "y": 3
          },
          {
            "type": "read"
          }
        ]
      }
    ],
    "hints": {
      "observe": "看链的末端还剩哪条边能接。",
      "relation": "末端边决定还能接什么；接不上的卡要先收回待选区再重摆。"
    },
    "hintExamples": {
      "authorPath": {
        "from": [],
        "action": {
          "type": "place",
          "id": "A",
          "x": 0,
          "y": 21
        }
      },
      "alternative": {
        "from": [
          {
            "type": "place",
            "id": "A",
            "x": 0,
            "y": 21
          },
          {
            "type": "place",
            "id": "B",
            "x": 0,
            "y": 18
          },
          {
            "type": "place",
            "id": "C",
            "x": 0,
            "y": 15
          },
          {
            "type": "place",
            "id": "D",
            "x": 0,
            "y": 12
          },
          {
            "type": "place",
            "id": "E",
            "x": 0,
            "y": 9
          },
          {
            "type": "place",
            "id": "H",
            "x": 0,
            "y": 6
          }
        ],
        "action": {
          "type": "return",
          "id": "H"
        }
      },
      "relationFallback": {
        "from": [
          {
            "type": "place",
            "id": "A",
            "x": 0,
            "y": 21
          },
          {
            "type": "place",
            "id": "B",
            "x": 0,
            "y": 18
          },
          {
            "type": "place",
            "id": "C",
            "x": 0,
            "y": 15
          },
          {
            "type": "place",
            "id": "D",
            "x": 0,
            "y": 12
          },
          {
            "type": "place",
            "id": "E",
            "x": 0,
            "y": 9
          },
          {
            "type": "place",
            "id": "F",
            "x": 0,
            "y": 6
          },
          {
            "type": "place",
            "id": "G",
            "x": 0,
            "y": 3
          },
          {
            "type": "place",
            "id": "H",
            "x": 0,
            "y": 0
          }
        ]
      }
    },
    "evidenceBoundary": "见证验证空纸起手、七卡链终局后主动译读通关；诱例里 H 与 E 正确相接（两格全对）却堵住末端，玩家把 G 放到 H 上方后译读报 G–H 错配，撤回重摆后通关。按“每次放置都与现有牌正确相接且保持连通”的扩展模型穷举，该六张局面没有任何延伸，因此末端确实无法再接。未证明必须沿链的单向顺序摆放。与 S06 的同口径比较记录在 demo/tests/phase-one-signal-s05-s07.test.js。"
  },
  {
    "repro": {
      "preset": [
        "A(0,0,0°)",
        "B(0,3,0°)",
        "C(0,6,0°)"
      ],
      "steps": [
        {
          "card": "D",
          "turn": "转向",
          "spot": "-"
        },
        {
          "card": "D",
          "turn": 1,
          "spot": "2,4"
        },
        {
          "card": "F",
          "turn": 0,
          "spot": "5,4"
        },
        {
          "card": "H",
          "turn": 0,
          "spot": "0,9"
        },
        {
          "card": "I",
          "turn": 0,
          "spot": "0,12"
        }
      ],
      "read": "七张卡连成完整星讯；真实排布已保存。",
      "decoy": [
        {
          "card": "E",
          "turn": "转向",
          "spot": "-"
        },
        {
          "card": "E",
          "turn": 1,
          "spot": "2,4"
        },
        {
          "card": "F",
          "turn": 0,
          "spot": "5,4"
        },
        {
          "card": "H",
          "turn": 0,
          "spot": "0,9"
        },
        {
          "card": "I",
          "turn": 0,
          "spot": "0,12"
        }
      ],
      "decoyRead": "E与F：两对符号必须分别相同。",
      "recovery": [
        {
          "card": "E",
          "turn": "收回",
          "spot": "-"
        },
        {
          "card": "D",
          "turn": "转向",
          "spot": "-"
        },
        {
          "card": "D",
          "turn": 1,
          "spot": "2,4"
        },
        {
          "card": "F",
          "turn": 0,
          "spot": "5,4"
        },
        {
          "card": "H",
          "turn": 0,
          "spot": "0,9"
        },
        {
          "card": "I",
          "turn": 0,
          "spot": "0,12"
        }
      ]
    },
    "id": "signal:08",
    "localId": "S08",
    "title": "双枝争边",
    "rulesVersion": 1,
    "levelVersion": 1,
    "source": "phase-one-authored",
    "evidence": {
      "status": "candidate",
      "solvability": "witness",
      "necessity": "unproven",
      "optimality": "unproven",
      "humanPlaytest": "not-run"
    },
    "expectedTopology": "branched-tree",
    "difficulty": "D3",
    "teaching": "竖链中段 B 的右边只容一张卡；D 与 E 都能转过来接上，接上之后各自剩下的边不同。",
    "claims": [
      {
        "kind": "local-legal",
        "subject": "D 与 E 在 B 卡右侧 (2,4) 的接缝",
        "basis": "exhaustive-enumeration",
        "result": "两格接触，两对符号都匹配"
      },
      {
        "kind": "solution-exists",
        "subject": "两条分支各自的见证回放",
        "basis": "replay",
        "result": "七张连通，主动译读通过"
      },
      {
        "kind": "necessary-condition",
        "subject": "必须使用 D 或 E 之一",
        "basis": "not-proven",
        "result": "未证：只排除同落位的第三张候选，未枚举全部解"
      }
    ],
    "deck": {
      "A": [
        0,
        1,
        2,
        3,
        4,
        5
      ],
      "B": [
        4,
        5,
        0,
        1,
        2,
        3
      ],
      "C": [
        2,
        3,
        4,
        5,
        0,
        1
      ],
      "D": [
        2,
        0,
        3,
        4,
        1,
        3
      ],
      "E": [
        2,
        1,
        5,
        0,
        1,
        3
      ],
      "F": [
        2,
        1,
        0,
        2,
        3,
        4
      ],
      "G": [
        2,
        5,
        1,
        0,
        1,
        2
      ],
      "H": [
        0,
        1,
        3,
        4,
        5,
        0
      ],
      "I": [
        5,
        0,
        1,
        1,
        2,
        3
      ]
    },
    "initialPoses": {
      "A": {
        "x": 0,
        "y": 0,
        "r": 0
      },
      "B": {
        "x": 0,
        "y": 3,
        "r": 0
      },
      "C": {
        "x": 0,
        "y": 6,
        "r": 0
      }
    },
    "witness": [
      {
        "type": "rotate",
        "id": "D"
      },
      {
        "type": "place",
        "id": "D",
        "x": 2,
        "y": 4
      },
      {
        "type": "place",
        "id": "F",
        "x": 5,
        "y": 4
      },
      {
        "type": "place",
        "id": "H",
        "x": 0,
        "y": 9
      },
      {
        "type": "place",
        "id": "I",
        "x": 0,
        "y": 12
      },
      {
        "type": "read"
      }
    ],
    "extraReplays": [
      {
        "id": "other-branch",
        "actions": [
          {
            "type": "rotate",
            "id": "E"
          },
          {
            "type": "place",
            "id": "E",
            "x": 2,
            "y": 4
          },
          {
            "type": "place",
            "id": "G",
            "x": 5,
            "y": 4
          },
          {
            "type": "place",
            "id": "H",
            "x": 0,
            "y": 9
          },
          {
            "type": "place",
            "id": "I",
            "x": 0,
            "y": 12
          },
          {
            "type": "read"
          }
        ]
      }
    ],
    "counterexamples": [
      {
        "id": "wrong-branch-follower",
        "actions": [
          {
            "type": "rotate",
            "id": "E"
          },
          {
            "type": "place",
            "id": "E",
            "x": 2,
            "y": 4
          },
          {
            "type": "place",
            "id": "F",
            "x": 5,
            "y": 4
          },
          {
            "type": "place",
            "id": "H",
            "x": 0,
            "y": 9
          },
          {
            "type": "place",
            "id": "I",
            "x": 0,
            "y": 12
          },
          {
            "type": "read"
          }
        ],
        "expected": {
          "count": 7,
          "pair": [
            "E",
            "F"
          ],
          "contacts": 2,
          "matches": 1
        },
        "recovery": [
          {
            "type": "return",
            "id": "E"
          },
          {
            "type": "rotate",
            "id": "D"
          },
          {
            "type": "place",
            "id": "D",
            "x": 2,
            "y": 4
          },
          {
            "type": "place",
            "id": "F",
            "x": 5,
            "y": 4
          },
          {
            "type": "place",
            "id": "H",
            "x": 0,
            "y": 9
          },
          {
            "type": "place",
            "id": "I",
            "x": 0,
            "y": 12
          },
          {
            "type": "read"
          }
        ]
      }
    ],
    "hints": {
      "observe": "把 D 卡和 E 卡都转 90°，看它们能不能贴到 B 卡右边同一个位置。",
      "relation": "同一条边只容一张卡；接上以后各自留下的边不一样，接哪张会决定后面能接谁。"
    },
    "hintExamples": {
      "authorPath": {
        "from": [],
        "action": {
          "type": "rotate",
          "id": "D"
        }
      },
      "alternative": {
        "from": [
          {
            "type": "rotate",
            "id": "E"
          },
          {
            "type": "place",
            "id": "E",
            "x": 2,
            "y": 4
          }
        ],
        "action": {
          "type": "return",
          "id": "E"
        }
      },
      "relationFallback": {
        "from": [
          {
            "type": "rotate",
            "id": "D"
          },
          {
            "type": "place",
            "id": "D",
            "x": 2,
            "y": 4
          },
          {
            "type": "place",
            "id": "F",
            "x": 5,
            "y": 4
          },
          {
            "type": "place",
            "id": "H",
            "x": 0,
            "y": 9
          },
          {
            "type": "place",
            "id": "I",
            "x": 0,
            "y": 12
          },
          {
            "type": "rotate",
            "id": "E"
          },
          {
            "type": "place",
            "id": "E",
            "x": 2,
            "y": 13
          }
        ]
      }
    },
    "evidenceBoundary": "枚举 B 卡右侧 (2,4) 落位的全部候选与朝向，只有 D 转向 90° 和 E 转向 90° 都能形成恰好两格、两对符号都匹配的接缝，证明两张卡真的争同一条边。接入后 (5,4) 落位上 F 只能接 D、G 只能接 E（各自仍接得上另一张的 180° 朝向，但那是不同的贴法），两个分支各自都能走到七张并主动译读通关。诱例把 F 接到 E 旁边，译读先报 E–F 的符号错配（接触两格、只匹配一对），撤回 E 换 D 后恢复通关。未证明必须使用 D、必须先接这一支或 D 优于 E。"
  },
  {
    "repro": {
      "preset": [
        "A(0,6,0°)",
        "B(0,9,0°)",
        "C(5,6,0°)",
        "D(5,9,0°)"
      ],
      "steps": [
        {
          "card": "E",
          "turn": "转向",
          "spot": "-"
        },
        {
          "card": "E",
          "turn": 1,
          "spot": "2,9"
        },
        {
          "card": "F",
          "turn": 0,
          "spot": "0,3"
        },
        {
          "card": "G",
          "turn": 0,
          "spot": "5,3"
        }
      ],
      "read": "七张卡连成完整星讯；真实排布已保存。",
      "decoy": [
        {
          "card": "H",
          "turn": "转向",
          "spot": "-"
        },
        {
          "card": "H",
          "turn": 1,
          "spot": "2,9"
        },
        {
          "card": "F",
          "turn": 0,
          "spot": "0,3"
        },
        {
          "card": "G",
          "turn": 0,
          "spot": "5,3"
        }
      ],
      "decoyRead": "B与H：两对符号必须分别相同。",
      "recovery": [
        {
          "card": "H",
          "turn": "收回",
          "spot": "-"
        },
        {
          "card": "E",
          "turn": "转向",
          "spot": "-"
        },
        {
          "card": "E",
          "turn": 1,
          "spot": "2,9"
        }
      ]
    },
    "id": "signal:09",
    "localId": "S09",
    "title": "桥接两组",
    "rulesVersion": 1,
    "levelVersion": 1,
    "source": "phase-one-authored",
    "evidence": {
      "status": "candidate",
      "solvability": "witness",
      "necessity": "unproven",
      "optimality": "unproven",
      "humanPlaytest": "not-run"
    },
    "expectedTopology": "bridged-chain",
    "difficulty": "D3",
    "teaching": "两组各两张互相分开；一张桥接卡要同时接上两组的边，两条缝都得合法。",
    "claims": [
      {
        "kind": "local-legal",
        "subject": "E 卡在 (2,9) 与两组各一条接缝",
        "basis": "replay",
        "result": "两条缝都是两格接触且两对符号都匹配"
      },
      {
        "kind": "solution-exists",
        "subject": "桥接回放与拆开预置重拼回放",
        "basis": "replay",
        "result": "两次都是七张连通，主动译读通过"
      },
      {
        "kind": "necessary-condition",
        "subject": "必须使用 E 卡桥接",
        "basis": "not-proven",
        "result": "未证：只验证桥接位在两组之间，未枚举全部七张解"
      }
    ],
    "deck": {
      "A": [
        0,
        1,
        2,
        3,
        4,
        5
      ],
      "B": [
        4,
        5,
        0,
        0,
        5,
        1
      ],
      "C": [
        2,
        3,
        4,
        5,
        5,
        0
      ],
      "D": [
        5,
        0,
        1,
        0,
        2,
        3
      ],
      "E": [
        5,
        1,
        1,
        2,
        5,
        0
      ],
      "F": [
        3,
        4,
        5,
        0,
        0,
        1
      ],
      "G": [
        5,
        0,
        1,
        2,
        2,
        3
      ],
      "H": [
        5,
        1,
        3,
        4,
        5,
        1
      ],
      "I": [
        5,
        1,
        5,
        0,
        1,
        2
      ]
    },
    "initialPoses": {
      "A": {
        "x": 0,
        "y": 6,
        "r": 0
      },
      "B": {
        "x": 0,
        "y": 9,
        "r": 0
      },
      "C": {
        "x": 5,
        "y": 6,
        "r": 0
      },
      "D": {
        "x": 5,
        "y": 9,
        "r": 0
      }
    },
    "witness": [
      {
        "type": "rotate",
        "id": "E"
      },
      {
        "type": "place",
        "id": "E",
        "x": 2,
        "y": 9
      },
      {
        "type": "place",
        "id": "F",
        "x": 0,
        "y": 3
      },
      {
        "type": "place",
        "id": "G",
        "x": 5,
        "y": 3
      },
      {
        "type": "read"
      }
    ],
    "extraReplays": [
      {
        "id": "rebuilt-from-scratch",
        "actions": [
          {
            "type": "return",
            "id": "A"
          },
          {
            "type": "return",
            "id": "B"
          },
          {
            "type": "return",
            "id": "C"
          },
          {
            "type": "return",
            "id": "D"
          },
          {
            "type": "place",
            "id": "F",
            "x": 0,
            "y": 0
          },
          {
            "type": "place",
            "id": "A",
            "x": 0,
            "y": 3
          },
          {
            "type": "place",
            "id": "B",
            "x": 0,
            "y": 6
          },
          {
            "type": "place",
            "id": "E",
            "x": 0,
            "y": 9
          },
          {
            "type": "place",
            "id": "D",
            "x": 0,
            "y": 12
          },
          {
            "type": "place",
            "id": "C",
            "x": 0,
            "y": 15
          },
          {
            "type": "place",
            "id": "G",
            "x": 0,
            "y": 18
          },
          {
            "type": "read"
          }
        ]
      }
    ],
    "counterexamples": [
      {
        "id": "wrong-bridge",
        "actions": [
          {
            "type": "rotate",
            "id": "H"
          },
          {
            "type": "place",
            "id": "H",
            "x": 2,
            "y": 9
          },
          {
            "type": "place",
            "id": "F",
            "x": 0,
            "y": 3
          },
          {
            "type": "place",
            "id": "G",
            "x": 5,
            "y": 3
          },
          {
            "type": "read"
          }
        ],
        "expected": {
          "count": 7,
          "pair": [
            "B",
            "H"
          ],
          "contacts": 2,
          "matches": 1
        },
        "recovery": [
          {
            "type": "return",
            "id": "H"
          },
          {
            "type": "rotate",
            "id": "E"
          },
          {
            "type": "place",
            "id": "E",
            "x": 2,
            "y": 9
          },
          {
            "type": "read"
          }
        ]
      }
    ],
    "hints": {
      "observe": "看两组之间空出来的那一段边。",
      "relation": "桥接卡要同时接上两组：两条缝都要恰好两格且两对符号都相同，只接上一组不算桥通。"
    },
    "hintExamples": {
      "authorPath": {
        "from": [],
        "action": {
          "type": "rotate",
          "id": "E"
        }
      },
      "alternative": {
        "from": [
          {
            "type": "rotate",
            "id": "E"
          },
          {
            "type": "place",
            "id": "E",
            "x": 2,
            "y": 9
          }
        ],
        "action": {
          "type": "place",
          "id": "G",
          "x": 5,
          "y": 3
        }
      },
      "relationFallback": {
        "from": [
          {
            "type": "rotate",
            "id": "E"
          },
          {
            "type": "place",
            "id": "E",
            "x": 2,
            "y": 9
          },
          {
            "type": "place",
            "id": "F",
            "x": 0,
            "y": 3
          },
          {
            "type": "place",
            "id": "G",
            "x": 5,
            "y": 3
          },
          {
            "type": "place",
            "id": "I",
            "x": 0,
            "y": 12
          }
        ]
      }
    },
    "evidenceBoundary": "见证验证 E 卡转向 90° 落在 (2,9) 时，与第一组的 B 卡、第二组的 D 卡各形成一条恰好两格且两对符号都匹配的接缝，七张经六条正确接缝连成一组后主动译读通关。诱例用 H 卡占同一个桥接位，只与 B 组匹配、对 D 组的那一侧符号错配，译读先报 B–H 的符号错配，撤回 H 换 E 后恢复通关。拆开预置四张重摆成一条竖链的另一次回放同样译读通过，证明预置不是锁定。未证明必须用 E 卡或必须先桥通右侧一组。"
  },
  {
    "repro": {
      "preset": [
        "A(6,12,0°)",
        "G(3,12,90°)"
      ],
      "steps": [
        {
          "card": "D",
          "turn": 0,
          "spot": "6,9"
        },
        {
          "card": "E",
          "turn": 0,
          "spot": "6,6"
        },
        {
          "card": "F",
          "turn": 0,
          "spot": "6,3"
        },
        {
          "card": "C",
          "turn": "转向",
          "spot": "-"
        },
        {
          "card": "C",
          "turn": 1,
          "spot": "8,12"
        },
        {
          "card": "B",
          "turn": "转向",
          "spot": "-"
        },
        {
          "card": "B",
          "turn": 1,
          "spot": "0,12"
        }
      ],
      "read": "七张卡连成完整星讯；真实排布已保存。",
      "decoy": [
        {
          "card": "D",
          "turn": 0,
          "spot": "6,9"
        },
        {
          "card": "E",
          "turn": 0,
          "spot": "6,6"
        },
        {
          "card": "F",
          "turn": 0,
          "spot": "6,3"
        },
        {
          "card": "C",
          "turn": 0,
          "spot": "8,12"
        },
        {
          "card": "B",
          "turn": "转向",
          "spot": "-"
        },
        {
          "card": "B",
          "turn": 1,
          "spot": "0,12"
        }
      ],
      "decoyRead": "A与C：接触必须恰好两格。",
      "recovery": [
        {
          "card": "C",
          "turn": "转向",
          "spot": "-"
        }
      ]
    },
    "id": "signal:10",
    "localId": "S10",
    "title": "三格不是好缝",
    "rulesVersion": 1,
    "levelVersion": 1,
    "source": "phase-one-authored",
    "evidence": {
      "status": "candidate",
      "solvability": "witness",
      "necessity": "unproven",
      "optimality": "unproven",
      "humanPlaytest": "not-run"
    },
    "expectedTopology": "branched-tree",
    "difficulty": "D2",
    "teaching": "两张卡齐平贴着会碰到三格；三对符号全相同也不是好缝，转个方向才接得上。",
    "claims": [
      {
        "kind": "local-legal",
        "subject": "C 卡齐平贴在 A 卡右侧的接缝",
        "basis": "replay",
        "result": "接触三格，三对符号全部匹配"
      },
      {
        "kind": "solution-exists",
        "subject": "转向 C 后的见证回放",
        "basis": "replay",
        "result": "七张连通，主动译读通过"
      },
      {
        "kind": "necessary-condition",
        "subject": "必须转向 C 才能接上 A 卡",
        "basis": "not-proven",
        "result": "未证：只验证转向可行，未枚举其他落点"
      }
    ],
    "deck": {
      "A": [
        0,
        1,
        2,
        3,
        4,
        1
      ],
      "B": [
        5,
        0,
        1,
        2,
        3,
        4
      ],
      "C": [
        1,
        5,
        3,
        0,
        1,
        3
      ],
      "D": [
        1,
        2,
        3,
        4,
        0,
        1
      ],
      "E": [
        5,
        0,
        1,
        2,
        1,
        2
      ],
      "F": [
        3,
        4,
        5,
        0,
        5,
        0
      ],
      "G": [
        0,
        2,
        1,
        2,
        5,
        0
      ],
      "H": [
        3,
        4,
        5,
        0,
        3,
        4
      ],
      "I": [
        1,
        2,
        3,
        4,
        5,
        0
      ]
    },
    "initialPoses": {
      "A": {
        "x": 6,
        "y": 12,
        "r": 0
      },
      "G": {
        "x": 3,
        "y": 12,
        "r": 1
      }
    },
    "witness": [
      {
        "type": "place",
        "id": "D",
        "x": 6,
        "y": 9
      },
      {
        "type": "place",
        "id": "E",
        "x": 6,
        "y": 6
      },
      {
        "type": "place",
        "id": "F",
        "x": 6,
        "y": 3
      },
      {
        "type": "rotate",
        "id": "C"
      },
      {
        "type": "place",
        "id": "C",
        "x": 8,
        "y": 12
      },
      {
        "type": "rotate",
        "id": "B"
      },
      {
        "type": "place",
        "id": "B",
        "x": 0,
        "y": 12
      },
      {
        "type": "read"
      }
    ],
    "extraReplays": [],
    "counterexamples": [
      {
        "id": "three-cell-contact",
        "actions": [
          {
            "type": "place",
            "id": "D",
            "x": 6,
            "y": 9
          },
          {
            "type": "place",
            "id": "E",
            "x": 6,
            "y": 6
          },
          {
            "type": "place",
            "id": "F",
            "x": 6,
            "y": 3
          },
          {
            "type": "place",
            "id": "C",
            "x": 8,
            "y": 12
          },
          {
            "type": "rotate",
            "id": "B"
          },
          {
            "type": "place",
            "id": "B",
            "x": 0,
            "y": 12
          },
          {
            "type": "read"
          }
        ],
        "expected": {
          "count": 7,
          "pair": [
            "A",
            "C"
          ],
          "contacts": 3,
          "matches": 3
        },
        "recovery": [
          {
            "type": "rotate",
            "id": "C"
          },
          {
            "type": "read"
          }
        ]
      }
    ],
    "hints": {
      "observe": "数一数新卡和 A 卡贴在一起的是几格。",
      "relation": "一条缝必须恰好两格；三格即使三对符号都相同也不是好缝，转个方向让它只碰两格。"
    },
    "hintExamples": {
      "authorPath": {
        "from": [],
        "action": {
          "type": "rotate",
          "id": "C"
        }
      },
      "alternative": {
        "from": [
          {
            "type": "place",
            "id": "D",
            "x": 6,
            "y": 9
          },
          {
            "type": "place",
            "id": "E",
            "x": 6,
            "y": 6
          },
          {
            "type": "place",
            "id": "F",
            "x": 6,
            "y": 3
          },
          {
            "type": "place",
            "id": "C",
            "x": 8,
            "y": 12
          }
        ],
        "action": {
          "type": "rotate",
          "id": "C"
        }
      },
      "relationFallback": {
        "from": [
          {
            "type": "place",
            "id": "D",
            "x": 6,
            "y": 9
          },
          {
            "type": "place",
            "id": "E",
            "x": 6,
            "y": 6
          },
          {
            "type": "place",
            "id": "F",
            "x": 6,
            "y": 3
          },
          {
            "type": "rotate",
            "id": "C"
          },
          {
            "type": "place",
            "id": "C",
            "x": 8,
            "y": 12
          },
          {
            "type": "rotate",
            "id": "B"
          },
          {
            "type": "place",
            "id": "B",
            "x": 0,
            "y": 12
          },
          {
            "type": "place",
            "id": "H",
            "x": 6,
            "y": 0
          }
        ]
      }
    },
    "evidenceBoundary": "诱例把 C 卡原样贴在 A 卡右边，两卡接触三格且三对符号全部相同；摆足七张后译读按“接触格数”优先报 A–C 的接触必须恰好两格，而不是符号错配。见证把同一张 C 卡转 90° 后接触降为两格，两对符号都相同，七张连成一组后译读通过；诱例的恢复动作正是这一次转向。另测过把 C 卡下移一格：接触同样降为两格，但两对符号都不匹配，仍然不通过，所以本关的恢复只靠转向。未证明必须转向 C，也未证明 A 卡右侧只有 C 能接。"
  },
  {
    "repro": {
      "preset": [],
      "steps": [
        {
          "card": "C",
          "turn": 0,
          "spot": "6,6"
        },
        {
          "card": "A",
          "turn": 0,
          "spot": "6,3"
        },
        {
          "card": "E",
          "turn": 0,
          "spot": "6,9"
        },
        {
          "card": "F",
          "turn": 0,
          "spot": "6,12"
        },
        {
          "card": "H",
          "turn": 0,
          "spot": "6,15"
        },
        {
          "card": "D",
          "turn": "转向",
          "spot": "-"
        },
        {
          "card": "D",
          "turn": 1,
          "spot": "3,6"
        },
        {
          "card": "G",
          "turn": "转向",
          "spot": "-"
        },
        {
          "card": "G",
          "turn": 1,
          "spot": "0,6"
        }
      ],
      "read": "七张卡连成完整星讯；真实排布已保存。",
      "decoy": [
        {
          "card": "C",
          "turn": 0,
          "spot": "6,6"
        },
        {
          "card": "E",
          "turn": 0,
          "spot": "6,3"
        },
        {
          "card": "A",
          "turn": 0,
          "spot": "6,9"
        },
        {
          "card": "F",
          "turn": 0,
          "spot": "6,12"
        },
        {
          "card": "H",
          "turn": 0,
          "spot": "6,15"
        },
        {
          "card": "D",
          "turn": "转向",
          "spot": "-"
        },
        {
          "card": "D",
          "turn": 1,
          "spot": "3,6"
        },
        {
          "card": "G",
          "turn": "转向",
          "spot": "-"
        },
        {
          "card": "G",
          "turn": 1,
          "spot": "0,6"
        }
      ],
      "decoyRead": "A与C：两对符号必须分别相同。",
      "recovery": [
        {
          "card": "E",
          "turn": "收回",
          "spot": "-"
        },
        {
          "card": "A",
          "turn": "收回",
          "spot": "-"
        },
        {
          "card": "A",
          "turn": 0,
          "spot": "6,3"
        },
        {
          "card": "E",
          "turn": 0,
          "spot": "6,9"
        }
      ]
    },
    "id": "signal:11",
    "localId": "S11",
    "title": "交叉的余边",
    "rulesVersion": 1,
    "levelVersion": 1,
    "source": "phase-one-authored",
    "evidence": {
      "status": "candidate",
      "solvability": "witness",
      "necessity": "unproven",
      "optimality": "unproven",
      "humanPlaytest": "not-run"
    },
    "expectedTopology": "branched-tree",
    "difficulty": "D3",
    "teaching": "空纸起手做三分支树；中心卡上边有 D、E 两个候选，下边只有 E，先用掉的那张会让另一边空掉。",
    "claims": [
      {
        "kind": "local-legal",
        "subject": "中心卡上下两条边的候选集合",
        "basis": "exhaustive-enumeration",
        "result": "上边只有 A 与 E，下边只有 E，均为两格匹配接缝"
      },
      {
        "kind": "solution-exists",
        "subject": "三分支树见证回放",
        "basis": "replay",
        "result": "七张连通，主动译读通过"
      },
      {
        "kind": "necessary-condition",
        "subject": "E 被放到上边后下边再无候选",
        "basis": "exhaustive-enumeration",
        "result": "已证：九张卡四种朝向在下边落位穷举后为空"
      }
    ],
    "deck": {
      "A": [
        2,
        0,
        1,
        0,
        2,
        3
      ],
      "B": [
        0,
        0,
        2,
        1,
        1,
        2
      ],
      "C": [
        2,
        3,
        3,
        3,
        1,
        0
      ],
      "D": [
        2,
        3,
        4,
        4,
        4,
        5
      ],
      "E": [
        1,
        0,
        5,
        0,
        2,
        3
      ],
      "F": [
        2,
        3,
        1,
        1,
        5,
        0
      ],
      "G": [
        4,
        5,
        2,
        2,
        3,
        3
      ],
      "H": [
        5,
        0,
        3,
        4,
        4,
        4
      ],
      "I": [
        4,
        4,
        5,
        5,
        5,
        0
      ]
    },
    "initialPoses": {},
    "witness": [
      {
        "type": "place",
        "id": "C",
        "x": 6,
        "y": 6
      },
      {
        "type": "place",
        "id": "A",
        "x": 6,
        "y": 3
      },
      {
        "type": "place",
        "id": "E",
        "x": 6,
        "y": 9
      },
      {
        "type": "place",
        "id": "F",
        "x": 6,
        "y": 12
      },
      {
        "type": "place",
        "id": "H",
        "x": 6,
        "y": 15
      },
      {
        "type": "rotate",
        "id": "D"
      },
      {
        "type": "place",
        "id": "D",
        "x": 3,
        "y": 6
      },
      {
        "type": "rotate",
        "id": "G"
      },
      {
        "type": "place",
        "id": "G",
        "x": 0,
        "y": 6
      },
      {
        "type": "read"
      }
    ],
    "extraReplays": [],
    "counterexamples": [
      {
        "id": "cross-edge-swap",
        "actions": [
          {
            "type": "place",
            "id": "C",
            "x": 6,
            "y": 6
          },
          {
            "type": "place",
            "id": "E",
            "x": 6,
            "y": 3
          },
          {
            "type": "place",
            "id": "A",
            "x": 6,
            "y": 9
          },
          {
            "type": "place",
            "id": "F",
            "x": 6,
            "y": 12
          },
          {
            "type": "place",
            "id": "H",
            "x": 6,
            "y": 15
          },
          {
            "type": "rotate",
            "id": "D"
          },
          {
            "type": "place",
            "id": "D",
            "x": 3,
            "y": 6
          },
          {
            "type": "rotate",
            "id": "G"
          },
          {
            "type": "place",
            "id": "G",
            "x": 0,
            "y": 6
          },
          {
            "type": "read"
          }
        ],
        "expected": {
          "count": 7,
          "pair": [
            "A",
            "C"
          ],
          "contacts": 2,
          "matches": 1
        },
        "recovery": [
          {
            "type": "return",
            "id": "E"
          },
          {
            "type": "return",
            "id": "A"
          },
          {
            "type": "place",
            "id": "A",
            "x": 6,
            "y": 3
          },
          {
            "type": "place",
            "id": "E",
            "x": 6,
            "y": 9
          },
          {
            "type": "read"
          }
        ]
      }
    ],
    "hints": {
      "observe": "中心卡 C 的上下两边，各有哪些卡能贴上去。",
      "relation": "同一条边上的候选会互相占用：上边用掉的那张，下边就再也拿不到。"
    },
    "hintExamples": {
      "authorPath": {
        "from": [],
        "action": {
          "type": "place",
          "id": "C",
          "x": 6,
          "y": 6
        }
      },
      "alternative": {
        "from": [
          {
            "type": "place",
            "id": "C",
            "x": 6,
            "y": 6
          },
          {
            "type": "place",
            "id": "A",
            "x": 6,
            "y": 3
          }
        ],
        "action": {
          "type": "place",
          "id": "E",
          "x": 6,
          "y": 9
        }
      },
      "relationFallback": {
        "from": [
          {
            "type": "place",
            "id": "C",
            "x": 6,
            "y": 6
          },
          {
            "type": "place",
            "id": "A",
            "x": 6,
            "y": 3
          },
          {
            "type": "place",
            "id": "E",
            "x": 6,
            "y": 9
          },
          {
            "type": "place",
            "id": "F",
            "x": 6,
            "y": 12
          },
          {
            "type": "place",
            "id": "H",
            "x": 6,
            "y": 15
          },
          {
            "type": "rotate",
            "id": "D"
          },
          {
            "type": "place",
            "id": "D",
            "x": 3,
            "y": 6
          },
          {
            "type": "rotate",
            "id": "G"
          },
          {
            "type": "place",
            "id": "G",
            "x": 0,
            "y": 6
          },
          {
            "type": "place",
            "id": "I",
            "x": 6,
            "y": 18
          }
        ]
      }
    },
    "evidenceBoundary": "穷举中心卡 C 上边落位 (6,3) 的全部九张卡与四种朝向，能形成恰好两格且两对符号都匹配的接缝的只有 A 与 E 两张（均为 0°）；穷举下边落位 (6,9)，只有 E 一张（0°）。两个候选集合相交于 E：把 E 放上上边后，下边落位再无任何候选可接，把 A 放上上边则 E 仍可接到下边。这是 S04 之外多出的判断——S04 的左右两侧候选集合互不相交，先接哪边都不影响另一边。诱例把 E 放上上边再把 A 放到下边，译读先报 A–C 的符号错配（接触两格、只匹配一对），换回 A 上、E 下后恢复通关并译读通过。未证明三分支树是唯一拓扑，也未证明必须用 A 或 E。"
  },
  {
    "repro": {
      "preset": [
        "A(0,9,0°)",
        "B(0,12,0°)",
        "C(0,15,0°)"
      ],
      "steps": [
        {
          "card": "D",
          "turn": 0,
          "spot": "0,6"
        },
        {
          "card": "F",
          "turn": 0,
          "spot": "0,3"
        },
        {
          "card": "H",
          "turn": "转向",
          "spot": "-"
        },
        {
          "card": "H",
          "turn": 1,
          "spot": "2,4"
        },
        {
          "card": "I",
          "turn": 0,
          "spot": "0,18"
        }
      ],
      "read": "七张卡连成完整星讯；真实排布已保存。",
      "decoy": [
        {
          "card": "E",
          "turn": 0,
          "spot": "0,6"
        },
        {
          "card": "F",
          "turn": 0,
          "spot": "0,3"
        },
        {
          "card": "H",
          "turn": "转向",
          "spot": "-"
        },
        {
          "card": "H",
          "turn": 1,
          "spot": "2,4"
        },
        {
          "card": "I",
          "turn": 0,
          "spot": "0,18"
        }
      ],
      "decoyRead": "E与F：两对符号必须分别相同。",
      "recovery": [
        {
          "card": "E",
          "turn": "收回",
          "spot": "-"
        },
        {
          "card": "D",
          "turn": 0,
          "spot": "0,6"
        }
      ]
    },
    "id": "signal:12",
    "localId": "S12",
    "title": "近似替身",
    "rulesVersion": 1,
    "levelVersion": 1,
    "source": "phase-one-authored",
    "evidence": {
      "status": "candidate",
      "solvability": "witness",
      "necessity": "unproven",
      "optimality": "unproven",
      "humanPlaytest": "not-run"
    },
    "expectedTopology": "branched-tree",
    "difficulty": "D2",
    "teaching": "D 与 E 长得极像，六枚里只差两枚；都能接到链尾，接上之后能续接的卡却不同。",
    "claims": [
      {
        "kind": "local-legal",
        "subject": "D 与 E 接在链尾 A 上的接缝",
        "basis": "replay",
        "result": "两格接触，两对符号都匹配"
      },
      {
        "kind": "solution-exists",
        "subject": "D 分支与 E 分支两条见证回放",
        "basis": "replay",
        "result": "两次都是七张连通，主动译读通过"
      },
      {
        "kind": "necessary-condition",
        "subject": "必须使用 D 卡",
        "basis": "not-proven",
        "result": "未证：只验证两条路各自合法，未枚举全部七张解"
      }
    ],
    "deck": {
      "A": [
        0,
        1,
        2,
        3,
        4,
        5
      ],
      "B": [
        4,
        5,
        0,
        1,
        2,
        3
      ],
      "C": [
        2,
        3,
        4,
        5,
        0,
        1
      ],
      "D": [
        0,
        2,
        3,
        1,
        0,
        1
      ],
      "E": [
        2,
        2,
        3,
        3,
        0,
        1
      ],
      "F": [
        4,
        5,
        0,
        1,
        0,
        2
      ],
      "G": [
        1,
        2,
        2,
        3,
        2,
        2
      ],
      "H": [
        0,
        1,
        4,
        5,
        1,
        2
      ],
      "I": [
        0,
        1,
        0,
        1,
        2,
        3
      ]
    },
    "initialPoses": {
      "A": {
        "x": 0,
        "y": 9,
        "r": 0
      },
      "B": {
        "x": 0,
        "y": 12,
        "r": 0
      },
      "C": {
        "x": 0,
        "y": 15,
        "r": 0
      }
    },
    "witness": [
      {
        "type": "place",
        "id": "D",
        "x": 0,
        "y": 6
      },
      {
        "type": "place",
        "id": "F",
        "x": 0,
        "y": 3
      },
      {
        "type": "rotate",
        "id": "H"
      },
      {
        "type": "place",
        "id": "H",
        "x": 2,
        "y": 4
      },
      {
        "type": "place",
        "id": "I",
        "x": 0,
        "y": 18
      },
      {
        "type": "read"
      }
    ],
    "extraReplays": [
      {
        "id": "other-substitute",
        "actions": [
          {
            "type": "place",
            "id": "E",
            "x": 0,
            "y": 6
          },
          {
            "type": "place",
            "id": "G",
            "x": 0,
            "y": 3
          },
          {
            "type": "place",
            "id": "H",
            "x": 0,
            "y": 0
          },
          {
            "type": "place",
            "id": "I",
            "x": 0,
            "y": 18
          },
          {
            "type": "read"
          }
        ]
      }
    ],
    "counterexamples": [
      {
        "id": "substitute-follower",
        "actions": [
          {
            "type": "place",
            "id": "E",
            "x": 0,
            "y": 6
          },
          {
            "type": "place",
            "id": "F",
            "x": 0,
            "y": 3
          },
          {
            "type": "rotate",
            "id": "H"
          },
          {
            "type": "place",
            "id": "H",
            "x": 2,
            "y": 4
          },
          {
            "type": "place",
            "id": "I",
            "x": 0,
            "y": 18
          },
          {
            "type": "read"
          }
        ],
        "expected": {
          "count": 7,
          "pair": [
            "E",
            "F"
          ],
          "contacts": 2,
          "matches": 1
        },
        "recovery": [
          {
            "type": "return",
            "id": "E"
          },
          {
            "type": "place",
            "id": "D",
            "x": 0,
            "y": 6
          },
          {
            "type": "read"
          }
        ]
      }
    ],
    "hints": {
      "observe": "把 D 卡和 E 卡并排比一比，六枚符号只差两枚。",
      "relation": "长得像不等于一样：接上链尾之后，各自能续上的卡是不一样的。"
    },
    "hintExamples": {
      "authorPath": {
        "from": [],
        "action": {
          "type": "place",
          "id": "D",
          "x": 0,
          "y": 6
        }
      },
      "alternative": {
        "from": [
          {
            "type": "place",
            "id": "E",
            "x": 0,
            "y": 6
          },
          {
            "type": "place",
            "id": "G",
            "x": 0,
            "y": 3
          }
        ],
        "action": {
          "type": "place",
          "id": "H",
          "x": 0,
          "y": 0
        }
      },
      "relationFallback": {
        "from": [
          {
            "type": "place",
            "id": "D",
            "x": 0,
            "y": 6
          },
          {
            "type": "place",
            "id": "F",
            "x": 0,
            "y": 3
          },
          {
            "type": "rotate",
            "id": "H"
          },
          {
            "type": "place",
            "id": "H",
            "x": 2,
            "y": 4
          },
          {
            "type": "place",
            "id": "I",
            "x": 0,
            "y": 18
          },
          {
            "type": "rotate",
            "id": "E"
          },
          {
            "type": "place",
            "id": "E",
            "x": 5,
            "y": 4
          }
        ]
      }
    },
    "evidenceBoundary": "见证验证 D 卡接在链尾 A 上方后，链尾正上方的落位上只有 F 卡能续上；E 卡接在同一位置后，同一落位上只有 G 卡能续上（F 卡在那里第二对符号对不上，G 卡却能贴上，两张替身的差别只落在两枚符号上）。诱例验证 F 接到 E 卡旁边时译读先报 E–F 的符号错配（接触两格、只匹配一对），取回 E 换 D 后恢复通关。另一条回放用 E 卡起手，改由 G 卡续接，同样译读通过，证明两条路都是合法终局。D 与 E 的六枚符号中四枚相同、两枚不同，仅这一处差异就足以改变后续可接的卡。未逐一枚举 D 卡四周的其他续接位置（G 卡仍能以 180° 侧贴在 D 卡旁，但不是同一个续接口）。未证明必须使用 D，也未穷举全部七张解。"
  },
  {
    "repro": {
      "preset": [
        "A(0,9,0°)",
        "B(0,12,0°)",
        "C(0,15,0°)"
      ],
      "steps": [
        {
          "card": "G",
          "turn": 0,
          "spot": "0,0"
        },
        {
          "card": "F",
          "turn": 0,
          "spot": "0,3"
        },
        {
          "card": "E",
          "turn": 0,
          "spot": "0,6"
        },
        {
          "card": "D",
          "turn": "转向",
          "spot": "-"
        },
        {
          "card": "D",
          "turn": 1,
          "spot": "2,10"
        }
      ],
      "read": "七张卡连成完整星讯；真实排布已保存。",
      "decoy": [
        {
          "card": "G",
          "turn": 0,
          "spot": "0,0"
        },
        {
          "card": "F",
          "turn": 0,
          "spot": "0,3"
        },
        {
          "card": "E",
          "turn": 0,
          "spot": "0,6"
        },
        {
          "card": "D",
          "turn": 0,
          "spot": "2,10"
        }
      ],
      "decoyRead": "B与D：接触必须恰好两格。",
      "recovery": [
        {
          "card": "D",
          "turn": "转向",
          "spot": "-"
        }
      ]
    },
    "id": "signal:13",
    "localId": "S13",
    "title": "意外的侧缝",
    "rulesVersion": 1,
    "levelVersion": 1,
    "source": "phase-one-authored",
    "evidence": {
      "status": "candidate",
      "solvability": "witness",
      "necessity": "unproven",
      "optimality": "unproven",
      "humanPlaytest": "not-run"
    },
    "expectedTopology": "branched-tree",
    "difficulty": "D3",
    "teaching": "新卡和目标卡的缝是好的，可它还顺手碰到了第三张卡；非目标接触同样要算。",
    "claims": [
      {
        "kind": "local-legal",
        "subject": "诱例里 A–D 的目标缝与 B–D 的旁接",
        "basis": "replay",
        "result": "目标缝两格全匹配；旁接只有一格接触"
      },
      {
        "kind": "solution-exists",
        "subject": "转向 D 后的见证回放",
        "basis": "replay",
        "result": "七张连通，主动译读通过"
      },
      {
        "kind": "necessary-condition",
        "subject": "必须转向 D 才能接上 A 卡",
        "basis": "not-proven",
        "result": "未证：只验证转向可行，未枚举其他落点"
      }
    ],
    "deck": {
      "A": [
        0,
        1,
        2,
        3,
        4,
        3
      ],
      "B": [
        4,
        3,
        5,
        0,
        1,
        2
      ],
      "C": [
        1,
        2,
        3,
        4,
        5,
        0
      ],
      "D": [
        3,
        1,
        3,
        2,
        3,
        3
      ],
      "E": [
        3,
        4,
        5,
        0,
        0,
        1
      ],
      "F": [
        1,
        2,
        3,
        4,
        3,
        4
      ],
      "G": [
        5,
        0,
        1,
        2,
        1,
        2
      ],
      "H": [
        3,
        4,
        5,
        0,
        0,
        2
      ],
      "I": [
        0,
        2,
        3,
        4,
        5,
        0
      ]
    },
    "initialPoses": {
      "A": {
        "x": 0,
        "y": 9,
        "r": 0
      },
      "B": {
        "x": 0,
        "y": 12,
        "r": 0
      },
      "C": {
        "x": 0,
        "y": 15,
        "r": 0
      }
    },
    "witness": [
      {
        "type": "place",
        "id": "G",
        "x": 0,
        "y": 0
      },
      {
        "type": "place",
        "id": "F",
        "x": 0,
        "y": 3
      },
      {
        "type": "place",
        "id": "E",
        "x": 0,
        "y": 6
      },
      {
        "type": "rotate",
        "id": "D"
      },
      {
        "type": "place",
        "id": "D",
        "x": 2,
        "y": 10
      },
      {
        "type": "read"
      }
    ],
    "extraReplays": [],
    "counterexamples": [
      {
        "id": "extra-side-touch",
        "actions": [
          {
            "type": "place",
            "id": "G",
            "x": 0,
            "y": 0
          },
          {
            "type": "place",
            "id": "F",
            "x": 0,
            "y": 3
          },
          {
            "type": "place",
            "id": "E",
            "x": 0,
            "y": 6
          },
          {
            "type": "place",
            "id": "D",
            "x": 2,
            "y": 10
          },
          {
            "type": "read"
          }
        ],
        "expected": {
          "count": 7,
          "pair": [
            "B",
            "D"
          ],
          "contacts": 1,
          "matches": 1
        },
        "recovery": [
          {
            "type": "rotate",
            "id": "D"
          },
          {
            "type": "read"
          }
        ]
      }
    ],
    "hints": {
      "observe": "新卡落下后，看它除了目标卡之外还挨着谁。",
      "relation": "目标缝对了不算完；和第三张卡的旁接也要恰好两格且符号相同。"
    },
    "hintExamples": {
      "authorPath": {
        "from": [],
        "action": {
          "type": "place",
          "id": "G",
          "x": 0,
          "y": 0
        }
      },
      "alternative": {
        "from": [
          {
            "type": "place",
            "id": "G",
            "x": 0,
            "y": 0
          },
          {
            "type": "place",
            "id": "F",
            "x": 0,
            "y": 3
          },
          {
            "type": "place",
            "id": "E",
            "x": 0,
            "y": 6
          },
          {
            "type": "place",
            "id": "D",
            "x": 2,
            "y": 10
          }
        ],
        "action": {
          "type": "rotate",
          "id": "D"
        }
      },
      "relationFallback": {
        "from": [
          {
            "type": "place",
            "id": "G",
            "x": 0,
            "y": 0
          },
          {
            "type": "place",
            "id": "F",
            "x": 0,
            "y": 3
          },
          {
            "type": "place",
            "id": "E",
            "x": 0,
            "y": 6
          },
          {
            "type": "rotate",
            "id": "D"
          },
          {
            "type": "place",
            "id": "D",
            "x": 2,
            "y": 10
          },
          {
            "type": "rotate",
            "id": "H"
          },
          {
            "type": "place",
            "id": "H",
            "x": 2,
            "y": 13
          }
        ]
      }
    },
    "evidenceBoundary": "诱例把 D 卡以初始朝向贴在 A 卡右侧：目标缝 A–D 仍是恰好两格且两对符号都匹配，但同一张卡顺手挨到了下方的 B 卡，多出一条只有一格接触的旁接；摆足七张后译读按接触格数优先报 B–D 的接触必须恰好两格，而不是 A–D 的问题。把 D 转 90° 后旁接消失、目标缝仍合法，七张连成一组后译读通过。未证明必须转向 D，也未穷举其他落点。"
  },
  {
    "repro": {
      "preset": [],
      "steps": [
        {
          "card": "A",
          "turn": 0,
          "spot": "3,0"
        },
        {
          "card": "B",
          "turn": "转向",
          "spot": "-"
        },
        {
          "card": "B",
          "turn": 1,
          "spot": "5,1"
        },
        {
          "card": "C",
          "turn": 0,
          "spot": "5,3"
        },
        {
          "card": "D",
          "turn": "转向",
          "spot": "-"
        },
        {
          "card": "D",
          "turn": 1,
          "spot": "2,3"
        },
        {
          "card": "E",
          "turn": 0,
          "spot": "5,6"
        },
        {
          "card": "F",
          "turn": 0,
          "spot": "5,9"
        },
        {
          "card": "G",
          "turn": 0,
          "spot": "5,12"
        }
      ],
      "read": "七张卡连成完整星讯；真实排布已保存。",
      "decoy": [
        {
          "card": "A",
          "turn": 0,
          "spot": "3,0"
        },
        {
          "card": "B",
          "turn": "转向",
          "spot": "-"
        },
        {
          "card": "B",
          "turn": 1,
          "spot": "5,1"
        },
        {
          "card": "C",
          "turn": 0,
          "spot": "5,3"
        },
        {
          "card": "D",
          "turn": "转向",
          "spot": "-"
        },
        {
          "card": "D",
          "turn": 1,
          "spot": "2,3"
        },
        {
          "card": "E",
          "turn": 0,
          "spot": "2,5"
        },
        {
          "card": "F",
          "turn": 0,
          "spot": "2,8"
        },
        {
          "card": "G",
          "turn": 0,
          "spot": "2,11"
        }
      ],
      "decoyRead": "D与E：两对符号必须分别相同。",
      "recovery": [
        {
          "card": "E",
          "turn": "收回",
          "spot": "-"
        },
        {
          "card": "F",
          "turn": "收回",
          "spot": "-"
        },
        {
          "card": "G",
          "turn": "收回",
          "spot": "-"
        },
        {
          "card": "E",
          "turn": 0,
          "spot": "5,6"
        },
        {
          "card": "F",
          "turn": 0,
          "spot": "5,9"
        },
        {
          "card": "G",
          "turn": 0,
          "spot": "5,12"
        }
      ]
    },
    "id": "signal:14",
    "localId": "S14",
    "title": "闭环还是树",
    "rulesVersion": 1,
    "levelVersion": 1,
    "source": "phase-one-authored",
    "evidence": {
      "status": "candidate",
      "solvability": "witness",
      "necessity": "unproven",
      "optimality": "unproven",
      "humanPlaytest": "not-run"
    },
    "expectedTopology": "mixed",
    "difficulty": "D3",
    "teaching": "同一套九张能拼出两种终局：一张接缝图是树，另一张含环；补最后一笔时常会多出旁接。",
    "claims": [
      {
        "kind": "local-legal",
        "subject": "闭环诱例里的 A–D、C–D 与 D–E 三条缝",
        "basis": "replay",
        "result": "前两条合法闭合环，第三条只匹配一半"
      },
      {
        "kind": "solution-exists",
        "subject": "树终局与环终局两条见证回放",
        "basis": "replay",
        "result": "两次都是七张连通，主动译读通过"
      },
      {
        "kind": "necessary-condition",
        "subject": "闭环是唯一终局拓扑",
        "basis": "not-proven",
        "result": "未证：树终局同样通过，已证存在两种拓扑"
      }
    ],
    "deck": {
      "A": [
        0,
        1,
        2,
        3,
        4,
        2
      ],
      "B": [
        5,
        0,
        1,
        2,
        3,
        2
      ],
      "C": [
        2,
        2,
        4,
        3,
        4,
        0
      ],
      "D": [
        2,
        4,
        4,
        1,
        5,
        4
      ],
      "E": [
        4,
        0,
        0,
        1,
        2,
        3
      ],
      "F": [
        2,
        3,
        4,
        5,
        0,
        1
      ],
      "G": [
        0,
        1,
        2,
        3,
        4,
        5
      ],
      "H": [
        0,
        1,
        2,
        3,
        0,
        1
      ],
      "I": [
        4,
        5,
        0,
        1,
        2,
        3
      ]
    },
    "initialPoses": {},
    "witness": [
      {
        "type": "place",
        "id": "A",
        "x": 3,
        "y": 0
      },
      {
        "type": "rotate",
        "id": "B"
      },
      {
        "type": "place",
        "id": "B",
        "x": 5,
        "y": 1
      },
      {
        "type": "place",
        "id": "C",
        "x": 5,
        "y": 3
      },
      {
        "type": "rotate",
        "id": "D"
      },
      {
        "type": "place",
        "id": "D",
        "x": 2,
        "y": 3
      },
      {
        "type": "place",
        "id": "E",
        "x": 5,
        "y": 6
      },
      {
        "type": "place",
        "id": "F",
        "x": 5,
        "y": 9
      },
      {
        "type": "place",
        "id": "G",
        "x": 5,
        "y": 12
      },
      {
        "type": "read"
      }
    ],
    "extraReplays": [
      {
        "id": "tree-ending",
        "actions": [
          {
            "type": "place",
            "id": "A",
            "x": 3,
            "y": 0
          },
          {
            "type": "rotate",
            "id": "B"
          },
          {
            "type": "place",
            "id": "B",
            "x": 5,
            "y": 1
          },
          {
            "type": "place",
            "id": "C",
            "x": 5,
            "y": 3
          },
          {
            "type": "rotate",
            "id": "D"
          },
          {
            "type": "place",
            "id": "D",
            "x": 0,
            "y": 1
          },
          {
            "type": "place",
            "id": "E",
            "x": 5,
            "y": 6
          },
          {
            "type": "place",
            "id": "F",
            "x": 5,
            "y": 9
          },
          {
            "type": "place",
            "id": "G",
            "x": 5,
            "y": 12
          },
          {
            "type": "read"
          }
        ]
      }
    ],
    "counterexamples": [
      {
        "id": "closure-side-seam",
        "actions": [
          {
            "type": "place",
            "id": "A",
            "x": 3,
            "y": 0
          },
          {
            "type": "rotate",
            "id": "B"
          },
          {
            "type": "place",
            "id": "B",
            "x": 5,
            "y": 1
          },
          {
            "type": "place",
            "id": "C",
            "x": 5,
            "y": 3
          },
          {
            "type": "rotate",
            "id": "D"
          },
          {
            "type": "place",
            "id": "D",
            "x": 2,
            "y": 3
          },
          {
            "type": "place",
            "id": "E",
            "x": 2,
            "y": 5
          },
          {
            "type": "place",
            "id": "F",
            "x": 2,
            "y": 8
          },
          {
            "type": "place",
            "id": "G",
            "x": 2,
            "y": 11
          },
          {
            "type": "read"
          }
        ],
        "expected": {
          "count": 7,
          "pair": [
            "D",
            "E"
          ],
          "contacts": 2,
          "matches": 1
        },
        "recovery": [
          {
            "type": "return",
            "id": "E"
          },
          {
            "type": "return",
            "id": "F"
          },
          {
            "type": "return",
            "id": "G"
          },
          {
            "type": "place",
            "id": "E",
            "x": 5,
            "y": 6
          },
          {
            "type": "place",
            "id": "F",
            "x": 5,
            "y": 9
          },
          {
            "type": "place",
            "id": "G",
            "x": 5,
            "y": 12
          },
          {
            "type": "read"
          }
        ]
      }
    ],
    "hints": {
      "observe": "数一数七张之间的正确接缝有几条。",
      "relation": "树有六条缝，环有七条；补最后一笔时要看它会不会碰到别的卡。"
    },
    "hintExamples": {
      "authorPath": {
        "from": [],
        "action": {
          "type": "place",
          "id": "A",
          "x": 3,
          "y": 0
        }
      },
      "alternative": {
        "from": [
          {
            "type": "place",
            "id": "A",
            "x": 3,
            "y": 0
          },
          {
            "type": "rotate",
            "id": "B"
          },
          {
            "type": "place",
            "id": "B",
            "x": 5,
            "y": 1
          },
          {
            "type": "place",
            "id": "C",
            "x": 5,
            "y": 3
          },
          {
            "type": "rotate",
            "id": "D"
          },
          {
            "type": "place",
            "id": "D",
            "x": 0,
            "y": 1
          }
        ],
        "action": {
          "type": "place",
          "id": "E",
          "x": 5,
          "y": 6
        }
      },
      "relationFallback": {
        "from": [
          {
            "type": "place",
            "id": "A",
            "x": 3,
            "y": 0
          },
          {
            "type": "rotate",
            "id": "B"
          },
          {
            "type": "place",
            "id": "B",
            "x": 5,
            "y": 1
          },
          {
            "type": "place",
            "id": "C",
            "x": 5,
            "y": 3
          },
          {
            "type": "rotate",
            "id": "D"
          },
          {
            "type": "place",
            "id": "D",
            "x": 0,
            "y": 1
          },
          {
            "type": "place",
            "id": "E",
            "x": 5,
            "y": 6
          },
          {
            "type": "place",
            "id": "F",
            "x": 5,
            "y": 9
          },
          {
            "type": "place",
            "id": "G",
            "x": 5,
            "y": 12
          },
          {
            "type": "rotate",
            "id": "H"
          },
          {
            "type": "place",
            "id": "H",
            "x": 7,
            "y": 6
          }
        ]
      }
    },
    "evidenceBoundary": "同一套九张牌交出两条七张终局：环终局的接缝图为 A–B、B–C、C–D、D–A 加 C–E、E–F、F–G，共七条缝并含环 A–B–C–D–A；树终局的接缝图为 A–B、B–C、A–D、C–E、E–F、F–G，共六条缝且无环。两者都经主动译读通过，证明合法终局不止一种拓扑。诱例里 D 卡把环闭上（A–D 与 C–D 都合法），却顺手压到挂在下方的 E 卡，多出一条符号只对一半的旁接，译读先报 D–E；取回 E、F、G 改挂到 C 下方后恢复通关。未证明闭环是必要终局，也未穷举全部七张解。"
  },
  {
    "repro": {
      "preset": [
        "A(0,9,0°)",
        "B(0,6,0°)",
        "C(2,10,90°)"
      ],
      "steps": [
        {
          "card": "E",
          "turn": 0,
          "spot": "0,12"
        },
        {
          "card": "H",
          "turn": 0,
          "spot": "0,15"
        },
        {
          "card": "I",
          "turn": 0,
          "spot": "0,18"
        },
        {
          "card": "G",
          "turn": 0,
          "spot": "0,3"
        }
      ],
      "read": "七张卡连成完整星讯；真实排布已保存。",
      "decoy": [
        {
          "card": "A",
          "turn": "收回",
          "spot": "-"
        },
        {
          "card": "C",
          "turn": "收回",
          "spot": "-"
        },
        {
          "card": "D",
          "turn": 0,
          "spot": "0,9"
        },
        {
          "card": "C",
          "turn": 1,
          "spot": "2,10"
        },
        {
          "card": "E",
          "turn": 0,
          "spot": "0,12"
        },
        {
          "card": "H",
          "turn": 0,
          "spot": "0,15"
        },
        {
          "card": "I",
          "turn": 0,
          "spot": "0,18"
        },
        {
          "card": "G",
          "turn": 0,
          "spot": "0,3"
        }
      ],
      "decoyRead": "D与E：两对符号必须分别相同。",
      "recovery": [
        {
          "card": "E",
          "turn": "收回",
          "spot": "-"
        },
        {
          "card": "F",
          "turn": 0,
          "spot": "0,12"
        }
      ]
    },
    "id": "signal:15",
    "localId": "S15",
    "title": "换掉中枢",
    "rulesVersion": 1,
    "levelVersion": 1,
    "source": "phase-one-authored",
    "evidence": {
      "status": "candidate",
      "solvability": "witness",
      "necessity": "unproven",
      "optimality": "unproven",
      "humanPlaytest": "not-run"
    },
    "expectedTopology": "branched-tree",
    "difficulty": "D3",
    "teaching": "A 卡是预置的中枢；换成 D 卡也能接住两边，但中枢下方能续的卡随之换人。",
    "claims": [
      {
        "kind": "local-legal",
        "subject": "A 与 D 作为中枢时与 B、C 的接缝，以及中枢下方的候选",
        "basis": "exhaustive-enumeration",
        "result": "两张中心都能接住两边；保留 A 时下方可接 E 与 H，换成 D 后只剩 F"
      },
      {
        "kind": "solution-exists",
        "subject": "保留中枢与换掉中枢两条见证回放",
        "basis": "replay",
        "result": "两次都是七张连通，主动译读通过"
      },
      {
        "kind": "necessary-condition",
        "subject": "必须保留 A 作中枢",
        "basis": "not-proven",
        "result": "未证：换掉中枢的回放同样通过，已证两种中枢都能通关"
      }
    ],
    "deck": {
      "A": [
        0,
        1,
        2,
        3,
        0,
        4
      ],
      "B": [
        5,
        0,
        1,
        2,
        0,
        1
      ],
      "C": [
        3,
        4,
        5,
        0,
        3,
        4
      ],
      "D": [
        0,
        1,
        1,
        3,
        1,
        4
      ],
      "E": [
        0,
        4,
        2,
        3,
        3,
        4
      ],
      "F": [
        1,
        4,
        4,
        5,
        3,
        4
      ],
      "G": [
        0,
        1,
        2,
        3,
        5,
        0
      ],
      "H": [
        3,
        4,
        4,
        5,
        0,
        1
      ],
      "I": [
        0,
        1,
        2,
        3,
        4,
        5
      ]
    },
    "initialPoses": {
      "A": {
        "x": 0,
        "y": 9,
        "r": 0
      },
      "B": {
        "x": 0,
        "y": 6,
        "r": 0
      },
      "C": {
        "x": 2,
        "y": 10,
        "r": 1
      }
    },
    "witness": [
      {
        "type": "place",
        "id": "E",
        "x": 0,
        "y": 12
      },
      {
        "type": "place",
        "id": "H",
        "x": 0,
        "y": 15
      },
      {
        "type": "place",
        "id": "I",
        "x": 0,
        "y": 18
      },
      {
        "type": "place",
        "id": "G",
        "x": 0,
        "y": 3
      },
      {
        "type": "read"
      }
    ],
    "extraReplays": [
      {
        "id": "hub-swap",
        "actions": [
          {
            "type": "return",
            "id": "A"
          },
          {
            "type": "return",
            "id": "C"
          },
          {
            "type": "place",
            "id": "D",
            "x": 0,
            "y": 9
          },
          {
            "type": "place",
            "id": "C",
            "x": 2,
            "y": 10
          },
          {
            "type": "place",
            "id": "F",
            "x": 0,
            "y": 12
          },
          {
            "type": "place",
            "id": "H",
            "x": 0,
            "y": 15
          },
          {
            "type": "place",
            "id": "I",
            "x": 0,
            "y": 18
          },
          {
            "type": "place",
            "id": "G",
            "x": 0,
            "y": 3
          },
          {
            "type": "read"
          }
        ]
      }
    ],
    "counterexamples": [
      {
        "id": "wrong-tail",
        "actions": [
          {
            "type": "return",
            "id": "A"
          },
          {
            "type": "return",
            "id": "C"
          },
          {
            "type": "place",
            "id": "D",
            "x": 0,
            "y": 9
          },
          {
            "type": "place",
            "id": "C",
            "x": 2,
            "y": 10
          },
          {
            "type": "place",
            "id": "E",
            "x": 0,
            "y": 12
          },
          {
            "type": "place",
            "id": "H",
            "x": 0,
            "y": 15
          },
          {
            "type": "place",
            "id": "I",
            "x": 0,
            "y": 18
          },
          {
            "type": "place",
            "id": "G",
            "x": 0,
            "y": 3
          },
          {
            "type": "read"
          }
        ],
        "expected": {
          "count": 7,
          "pair": [
            "D",
            "E"
          ],
          "contacts": 2,
          "matches": 1
        },
        "recovery": [
          {
            "type": "return",
            "id": "E"
          },
          {
            "type": "place",
            "id": "F",
            "x": 0,
            "y": 12
          },
          {
            "type": "read"
          }
        ]
      }
    ],
    "hints": {
      "observe": "看中枢卡下方的那个落位，再把 D 卡转过来比一比。",
      "relation": "预置不是锁定：中心可以换成 D，但换过之后下面能续上的卡也换了。"
    },
    "hintExamples": {
      "authorPath": {
        "from": [],
        "action": {
          "type": "place",
          "id": "E",
          "x": 0,
          "y": 12
        }
      },
      "alternative": {
        "from": [
          {
            "type": "return",
            "id": "A"
          },
          {
            "type": "return",
            "id": "C"
          },
          {
            "type": "place",
            "id": "D",
            "x": 0,
            "y": 9
          },
          {
            "type": "place",
            "id": "C",
            "x": 2,
            "y": 10
          }
        ],
        "action": {
          "type": "place",
          "id": "F",
          "x": 0,
          "y": 12
        }
      },
      "relationFallback": {
        "from": [
          {
            "type": "place",
            "id": "E",
            "x": 0,
            "y": 12
          },
          {
            "type": "place",
            "id": "H",
            "x": 0,
            "y": 15
          },
          {
            "type": "place",
            "id": "I",
            "x": 0,
            "y": 18
          },
          {
            "type": "place",
            "id": "G",
            "x": 0,
            "y": 3
          },
          {
            "type": "rotate",
            "id": "F"
          },
          {
            "type": "place",
            "id": "F",
            "x": 5,
            "y": 10
          }
        ]
      }
    },
    "evidenceBoundary": "见证保留预置中枢 A，下方落位上接 E 卡，七张连通后译读通过；另一条回放把 A 与 C 收回、换上 D 卡当中枢，再由 F 卡续在下方，同样译读通过，证明预置的中枢可以局部拆换。对照两局在中枢正下方的落位：保留 A 时那里能接 E（另有 H 可以侧贴进去），换成 D 之后只剩 F 可接，E 接不上了，两组候选互不相交。诱例在换成 D 之后仍把 E 接到下方，译读先报 D–E 的符号错配（接触两格、只匹配一对），取回 E 换 F 后恢复通关。两条路都能通关，未证明必须保留 A 或必须换成 D。"
  },
  {
    "repro": {
      "preset": [
        "A(0,9,0°)",
        "B(0,12,0°)",
        "C(0,15,0°)"
      ],
      "steps": [
        {
          "card": "F",
          "turn": 0,
          "spot": "0,6"
        },
        {
          "card": "D",
          "turn": 0,
          "spot": "0,18"
        },
        {
          "card": "G",
          "turn": "转向",
          "spot": "-"
        },
        {
          "card": "G",
          "turn": 1,
          "spot": "2,16"
        },
        {
          "card": "H",
          "turn": "转向",
          "spot": "-"
        },
        {
          "card": "H",
          "turn": 1,
          "spot": "2,7"
        }
      ],
      "read": "七张卡连成完整星讯；真实排布已保存。",
      "decoy": [
        {
          "card": "D",
          "turn": 0,
          "spot": "0,6"
        },
        {
          "card": "E",
          "turn": 0,
          "spot": "0,18"
        },
        {
          "card": "G",
          "turn": "转向",
          "spot": "-"
        },
        {
          "card": "G",
          "turn": 1,
          "spot": "2,16"
        },
        {
          "card": "H",
          "turn": "转向",
          "spot": "-"
        },
        {
          "card": "H",
          "turn": 1,
          "spot": "2,7"
        }
      ],
      "decoyRead": "C与E：两对符号必须分别相同。",
      "recovery": [
        {
          "card": "D",
          "turn": "收回",
          "spot": "-"
        },
        {
          "card": "E",
          "turn": "收回",
          "spot": "-"
        },
        {
          "card": "F",
          "turn": 0,
          "spot": "0,6"
        },
        {
          "card": "D",
          "turn": 0,
          "spot": "0,18"
        }
      ]
    },
    "id": "signal:16",
    "localId": "S16",
    "title": "两头同时延长",
    "rulesVersion": 1,
    "levelVersion": 1,
    "source": "phase-one-authored",
    "evidence": {
      "status": "candidate",
      "solvability": "witness",
      "necessity": "unproven",
      "optimality": "unproven",
      "humanPlaytest": "not-run"
    },
    "expectedTopology": "chain",
    "difficulty": "D4",
    "teaching": "D 卡在链的两端都接得上，但一张卡只能占一头；占错了一头，另一头就再无候选。",
    "claims": [
      {
        "kind": "local-legal",
        "subject": "D 卡分别接在链两端的接缝",
        "basis": "replay",
        "result": "两端都是两格接触且两对符号都匹配"
      },
      {
        "kind": "solution-exists",
        "subject": "两端各分配一张卡的见证回放",
        "basis": "replay",
        "result": "七张连通，主动译读通过"
      },
      {
        "kind": "necessary-condition",
        "subject": "D 被放到上端后下端再无候选",
        "basis": "exhaustive-enumeration",
        "result": "已证：下端落位对剩余五张卡四种朝向后候选为零"
      }
    ],
    "deck": {
      "A": [
        3,
        4,
        0,
        5,
        1,
        1
      ],
      "B": [
        1,
        1,
        2,
        3,
        4,
        5
      ],
      "C": [
        4,
        5,
        0,
        2,
        0,
        1
      ],
      "D": [
        0,
        1,
        1,
        3,
        3,
        4
      ],
      "E": [
        0,
        2,
        0,
        2,
        3,
        4
      ],
      "F": [
        5,
        1,
        4,
        3,
        3,
        4
      ],
      "G": [
        2,
        3,
        5,
        0,
        2,
        1
      ],
      "H": [
        4,
        5,
        1,
        2,
        3,
        4
      ],
      "I": [
        1,
        2,
        3,
        4,
        5,
        1
      ]
    },
    "initialPoses": {
      "A": {
        "x": 0,
        "y": 9,
        "r": 0
      },
      "B": {
        "x": 0,
        "y": 12,
        "r": 0
      },
      "C": {
        "x": 0,
        "y": 15,
        "r": 0
      }
    },
    "witness": [
      {
        "type": "place",
        "id": "F",
        "x": 0,
        "y": 6
      },
      {
        "type": "place",
        "id": "D",
        "x": 0,
        "y": 18
      },
      {
        "type": "rotate",
        "id": "G"
      },
      {
        "type": "place",
        "id": "G",
        "x": 2,
        "y": 16
      },
      {
        "type": "rotate",
        "id": "H"
      },
      {
        "type": "place",
        "id": "H",
        "x": 2,
        "y": 7
      },
      {
        "type": "read"
      }
    ],
    "extraReplays": [],
    "attachments": [
      {
        "id": "top-end",
        "card": "D",
        "pose": {
          "x": 0,
          "y": 6,
          "r": 0
        },
        "partner": "A"
      },
      {
        "id": "bottom-end",
        "card": "D",
        "pose": {
          "x": 0,
          "y": 18,
          "r": 0
        },
        "partner": "C"
      }
    ],
    "counterexamples": [
      {
        "id": "wrong-end",
        "actions": [
          {
            "type": "place",
            "id": "D",
            "x": 0,
            "y": 6
          },
          {
            "type": "place",
            "id": "E",
            "x": 0,
            "y": 18
          },
          {
            "type": "rotate",
            "id": "G"
          },
          {
            "type": "place",
            "id": "G",
            "x": 2,
            "y": 16
          },
          {
            "type": "rotate",
            "id": "H"
          },
          {
            "type": "place",
            "id": "H",
            "x": 2,
            "y": 7
          },
          {
            "type": "read"
          }
        ],
        "expected": {
          "count": 7,
          "pair": [
            "C",
            "E"
          ],
          "contacts": 2,
          "matches": 1
        },
        "recovery": [
          {
            "type": "return",
            "id": "D"
          },
          {
            "type": "return",
            "id": "E"
          },
          {
            "type": "place",
            "id": "F",
            "x": 0,
            "y": 6
          },
          {
            "type": "place",
            "id": "D",
            "x": 0,
            "y": 18
          },
          {
            "type": "read"
          }
        ]
      }
    ],
    "hints": {
      "observe": "链的两个末端，各有哪些卡能贴上去。",
      "relation": "同一张卡不能同时占两端：D 卡两头都接得上，只能占一头，另一头就空了。"
    },
    "hintExamples": {
      "authorPath": {
        "from": [],
        "action": {
          "type": "place",
          "id": "F",
          "x": 0,
          "y": 6
        }
      },
      "alternative": {
        "from": [
          {
            "type": "place",
            "id": "F",
            "x": 0,
            "y": 6
          }
        ],
        "action": {
          "type": "place",
          "id": "D",
          "x": 0,
          "y": 18
        }
      },
      "relationFallback": {
        "from": [
          {
            "type": "place",
            "id": "F",
            "x": 0,
            "y": 6
          },
          {
            "type": "place",
            "id": "D",
            "x": 0,
            "y": 18
          },
          {
            "type": "rotate",
            "id": "G"
          },
          {
            "type": "place",
            "id": "G",
            "x": 2,
            "y": 16
          },
          {
            "type": "rotate",
            "id": "H"
          },
          {
            "type": "place",
            "id": "H",
            "x": 2,
            "y": 7
          },
          {
            "type": "rotate",
            "id": "I"
          },
          {
            "type": "place",
            "id": "I",
            "x": 2,
            "y": 10
          }
        ]
      }
    },
    "evidenceBoundary": "从预置的三张链出发，D 卡分别落在上端 (0,6) 与下端 (0,18) 都能形成恰好两格、两对符号都匹配的接缝，证明一张卡可接两端；见证回放让 F 卡占上端、D 卡占下端，七张连通后译读通过。穷举下端落位 (0,18)：除 D 以外的五张卡在四种朝向下都无法形成合法接缝，所以 D 一旦被放到上端，下端就再无候选可接。诱例正是这样错配：D 放上端、E 放下端，译读先报 C–E 的符号错配（接触两格、只匹配一对），把 D 换到下端、F 放上端后恢复通关。未证明只有这一种两端分配。"
  },
  {
    "repro": {
      "preset": [],
      "steps": [
        {
          "card": "G",
          "turn": 0,
          "spot": "3,0"
        },
        {
          "card": "F",
          "turn": 0,
          "spot": "3,3"
        },
        {
          "card": "E",
          "turn": 0,
          "spot": "3,6"
        },
        {
          "card": "A",
          "turn": 0,
          "spot": "3,9"
        },
        {
          "card": "B",
          "turn": 0,
          "spot": "3,12"
        },
        {
          "card": "C",
          "turn": 0,
          "spot": "3,15"
        },
        {
          "card": "H",
          "turn": "转向",
          "spot": "-"
        },
        {
          "card": "H",
          "turn": 1,
          "spot": "0,1"
        }
      ],
      "read": "七张卡连成完整星讯；真实排布已保存。",
      "decoy": [
        {
          "card": "A",
          "turn": 0,
          "spot": "3,9"
        },
        {
          "card": "B",
          "turn": 0,
          "spot": "3,12"
        },
        {
          "card": "C",
          "turn": 0,
          "spot": "3,15"
        },
        {
          "card": "D",
          "turn": 0,
          "spot": "3,6"
        }
      ],
      "decoyRead": "纸面有4张，还差3张。",
      "recovery": [
        {
          "card": "D",
          "turn": "收回",
          "spot": "-"
        },
        {
          "card": "E",
          "turn": 0,
          "spot": "3,6"
        },
        {
          "card": "F",
          "turn": 0,
          "spot": "3,3"
        },
        {
          "card": "G",
          "turn": 0,
          "spot": "3,0"
        },
        {
          "card": "H",
          "turn": "转向",
          "spot": "-"
        },
        {
          "card": "H",
          "turn": 1,
          "spot": "0,1"
        }
      ]
    },
    "id": "signal:17",
    "localId": "S17",
    "title": "接得上却走不远",
    "rulesVersion": 1,
    "levelVersion": 1,
    "source": "phase-one-authored",
    "evidence": {
      "status": "candidate",
      "solvability": "witness",
      "necessity": "unproven",
      "optimality": "unproven",
      "humanPlaytest": "not-run"
    },
    "expectedTopology": "chain",
    "difficulty": "D4",
    "teaching": "D 卡接上 A 之后，纸面就再没有位置能接下一张；把它挪开，路才重新打开。",
    "claims": [
      {
        "kind": "local-legal",
        "subject": "诱例里 A–D 的接缝",
        "basis": "replay",
        "result": "两格接触，两对符号都匹配"
      },
      {
        "kind": "solution-exists",
        "subject": "收回 D 之后的见证回放",
        "basis": "replay",
        "result": "七张连通，主动译读通过"
      },
      {
        "kind": "necessary-condition",
        "subject": "固定四张卡时无法扩到七张",
        "basis": "exhaustive-enumeration",
        "result": "已证：五张剩余卡四种朝向全部落位穷举后合法落位为零"
      }
    ],
    "deck": {
      "A": [
        0,
        1,
        1,
        2,
        1,
        2
      ],
      "B": [
        1,
        2,
        1,
        2,
        1,
        2
      ],
      "C": [
        1,
        2,
        1,
        1,
        1,
        1
      ],
      "D": [
        2,
        2,
        2,
        2,
        0,
        1
      ],
      "E": [
        3,
        0,
        4,
        5,
        0,
        1
      ],
      "F": [
        4,
        0,
        3,
        4,
        3,
        0
      ],
      "G": [
        5,
        5,
        3,
        0,
        4,
        0
      ],
      "H": [
        3,
        4,
        3,
        0,
        4,
        5
      ],
      "I": [
        5,
        0,
        4,
        5,
        3,
        0
      ]
    },
    "initialPoses": {},
    "witness": [
      {
        "type": "place",
        "id": "G",
        "x": 3,
        "y": 0
      },
      {
        "type": "place",
        "id": "F",
        "x": 3,
        "y": 3
      },
      {
        "type": "place",
        "id": "E",
        "x": 3,
        "y": 6
      },
      {
        "type": "place",
        "id": "A",
        "x": 3,
        "y": 9
      },
      {
        "type": "place",
        "id": "B",
        "x": 3,
        "y": 12
      },
      {
        "type": "place",
        "id": "C",
        "x": 3,
        "y": 15
      },
      {
        "type": "rotate",
        "id": "H"
      },
      {
        "type": "place",
        "id": "H",
        "x": 0,
        "y": 1
      },
      {
        "type": "read"
      }
    ],
    "extraReplays": [],
    "locked": {
      "cards": [
        {
          "id": "A",
          "x": 3,
          "y": 9,
          "r": 0
        },
        {
          "id": "B",
          "x": 3,
          "y": 12,
          "r": 0
        },
        {
          "id": "C",
          "x": 3,
          "y": 15,
          "r": 0
        },
        {
          "id": "D",
          "x": 3,
          "y": 6,
          "r": 0
        }
      ],
      "seams": [
        [
          "A",
          "B"
        ],
        [
          "B",
          "C"
        ],
        [
          "A",
          "D"
        ]
      ],
      "note": "这四张卡固定在纸面上，朝向与三条接缝关系都不动；其余五张只能新放，不能挪动这四张，也不能把它们收回。",
      "searchRange": "剩余五张 E、F、G、H、I，各四种朝向，落在纸面任意不与已放卡重叠、且与已放卡接触的格位；按正式纸面规则，只接受与已放卡每一处接触都是恰好两格且两对符号都相同的落位。"
    },
    "counterexamples": [
      {
        "id": "dead-end",
        "actions": [
          {
            "type": "place",
            "id": "A",
            "x": 3,
            "y": 9
          },
          {
            "type": "place",
            "id": "B",
            "x": 3,
            "y": 12
          },
          {
            "type": "place",
            "id": "C",
            "x": 3,
            "y": 15
          },
          {
            "type": "place",
            "id": "D",
            "x": 3,
            "y": 6
          },
          {
            "type": "read"
          }
        ],
        "expected": {
          "count": 4,
          "badSeams": 0,
          "connected": true
        },
        "recovery": [
          {
            "type": "return",
            "id": "D"
          },
          {
            "type": "place",
            "id": "E",
            "x": 3,
            "y": 6
          },
          {
            "type": "place",
            "id": "F",
            "x": 3,
            "y": 3
          },
          {
            "type": "place",
            "id": "G",
            "x": 3,
            "y": 0
          },
          {
            "type": "rotate",
            "id": "H"
          },
          {
            "type": "place",
            "id": "H",
            "x": 0,
            "y": 1
          },
          {
            "type": "read"
          }
        ]
      }
    ],
    "hints": {
      "observe": "D 卡接到 A 之后，纸面还剩哪些位置能接下一张。",
      "relation": "接得上不等于走得远：这一步把后面的路封住了，要先把这张卡挪开。"
    },
    "hintExamples": {
      "authorPath": {
        "from": [],
        "action": {
          "type": "place",
          "id": "G",
          "x": 3,
          "y": 0
        }
      },
      "alternative": {
        "from": [
          {
            "type": "place",
            "id": "G",
            "x": 3,
            "y": 0
          },
          {
            "type": "place",
            "id": "F",
            "x": 3,
            "y": 3
          }
        ],
        "action": {
          "type": "place",
          "id": "E",
          "x": 3,
          "y": 6
        }
      },
      "relationFallback": {
        "from": [
          {
            "type": "place",
            "id": "G",
            "x": 3,
            "y": 0
          },
          {
            "type": "place",
            "id": "F",
            "x": 3,
            "y": 3
          },
          {
            "type": "place",
            "id": "E",
            "x": 3,
            "y": 6
          },
          {
            "type": "place",
            "id": "A",
            "x": 3,
            "y": 9
          },
          {
            "type": "place",
            "id": "B",
            "x": 3,
            "y": 12
          },
          {
            "type": "place",
            "id": "C",
            "x": 3,
            "y": 15
          },
          {
            "type": "rotate",
            "id": "H"
          },
          {
            "type": "place",
            "id": "H",
            "x": 0,
            "y": 1
          },
          {
            "type": "place",
            "id": "I",
            "x": 0,
            "y": 3
          }
        ]
      }
    },
    "evidenceBoundary": "诱例把 D 卡接在 A 上方，四张卡组成合法的一列：A–B、B–C、A–D 三条缝都恰好两格且两对符号都相同，本地接缝合法。固定这四张卡与三条接缝关系后，按正式纸面规则穷举其余五张卡的四种朝向与全部可接格位，能与这四张卡形成合法接缝的落位为零，因此纸面无法再扩到七张；搜索范围与用时都记录在锁定条件里，未标记为未证。解除“固定 D 卡”这一条约束（把 D 收回）后，E、F、G、H 依次补上同一列，七张连通并译读通过。未证明这四张固定卡是唯一的死路组合，也未证明死路只有这一种成因。"
  },
  {
    "repro": {
      "preset": [
        "A(0,9,0°)",
        "B(0,12,0°)",
        "C(5,9,0°)",
        "D(5,12,0°)"
      ],
      "steps": [
        {
          "card": "E",
          "turn": "转向",
          "spot": "-"
        },
        {
          "card": "E",
          "turn": 1,
          "spot": "2,9"
        },
        {
          "card": "F",
          "turn": 0,
          "spot": "0,6"
        },
        {
          "card": "G",
          "turn": 0,
          "spot": "0,15"
        }
      ],
      "read": "七张卡连成完整星讯；真实排布已保存。",
      "decoy": [
        {
          "card": "E",
          "turn": "转向",
          "spot": "-"
        },
        {
          "card": "E",
          "turn": 1,
          "spot": "2,9"
        },
        {
          "card": "F",
          "turn": 0,
          "spot": "3,6"
        },
        {
          "card": "G",
          "turn": 0,
          "spot": "0,15"
        }
      ],
      "decoyRead": "E与F：两对符号必须分别相同。",
      "recovery": [
        {
          "card": "F",
          "turn": "收回",
          "spot": "-"
        },
        {
          "card": "F",
          "turn": 0,
          "spot": "0,6"
        }
      ]
    },
    "id": "signal:18",
    "localId": "S18",
    "title": "分组合流",
    "rulesVersion": 1,
    "levelVersion": 1,
    "source": "phase-one-authored",
    "evidence": {
      "status": "candidate",
      "solvability": "witness",
      "necessity": "unproven",
      "optimality": "unproven",
      "humanPlaytest": "not-run"
    },
    "expectedTopology": "bridged-chain",
    "difficulty": "D4",
    "teaching": "两组各两张；桥接卡接上两组还不够，它若同时碰到第三张卡，那条旁接也得合法。",
    "claims": [
      {
        "kind": "local-legal",
        "subject": "桥接卡通向两组的两条主缝与诱例里的旁接",
        "basis": "replay",
        "result": "两条主缝两格全匹配；旁接两格只匹配一半"
      },
      {
        "kind": "solution-exists",
        "subject": "避开旁接后的见证回放",
        "basis": "replay",
        "result": "七张连通，主动译读通过"
      },
      {
        "kind": "necessary-condition",
        "subject": "桥接卡只需核对通向两组的两条主缝",
        "basis": "not-proven",
        "result": "未证：只验证旁接确实会出错，未枚举全部桥接落位"
      }
    ],
    "deck": {
      "A": [
        0,
        0,
        1,
        2,
        3,
        4
      ],
      "B": [
        3,
        4,
        5,
        0,
        1,
        2
      ],
      "C": [
        1,
        3,
        4,
        5,
        0,
        1
      ],
      "D": [
        0,
        1,
        2,
        3,
        4,
        5
      ],
      "E": [
        1,
        4,
        0,
        0,
        0,
        2
      ],
      "F": [
        1,
        2,
        3,
        4,
        0,
        0
      ],
      "G": [
        1,
        2,
        5,
        0,
        1,
        2
      ],
      "H": [
        3,
        4,
        5,
        0,
        0,
        2
      ],
      "I": [
        1,
        2,
        3,
        4,
        5,
        0
      ]
    },
    "initialPoses": {
      "A": {
        "x": 0,
        "y": 9,
        "r": 0
      },
      "B": {
        "x": 0,
        "y": 12,
        "r": 0
      },
      "C": {
        "x": 5,
        "y": 9,
        "r": 0
      },
      "D": {
        "x": 5,
        "y": 12,
        "r": 0
      }
    },
    "witness": [
      {
        "type": "rotate",
        "id": "E"
      },
      {
        "type": "place",
        "id": "E",
        "x": 2,
        "y": 9
      },
      {
        "type": "place",
        "id": "F",
        "x": 0,
        "y": 6
      },
      {
        "type": "place",
        "id": "G",
        "x": 0,
        "y": 15
      },
      {
        "type": "read"
      }
    ],
    "extraReplays": [],
    "counterexamples": [
      {
        "id": "side-seam",
        "actions": [
          {
            "type": "rotate",
            "id": "E"
          },
          {
            "type": "place",
            "id": "E",
            "x": 2,
            "y": 9
          },
          {
            "type": "place",
            "id": "F",
            "x": 3,
            "y": 6
          },
          {
            "type": "place",
            "id": "G",
            "x": 0,
            "y": 15
          },
          {
            "type": "read"
          }
        ],
        "expected": {
          "count": 7,
          "pair": [
            "E",
            "F"
          ],
          "contacts": 2,
          "matches": 1
        },
        "recovery": [
          {
            "type": "return",
            "id": "F"
          },
          {
            "type": "place",
            "id": "F",
            "x": 0,
            "y": 6
          },
          {
            "type": "read"
          }
        ]
      }
    ],
    "hints": {
      "observe": "桥接卡落下后，看它四周还有没有别的卡。",
      "relation": "接上两组只是两条主缝；桥接卡若还挨着第三张卡，那条旁接也要恰好两格且符号相同。"
    },
    "hintExamples": {
      "authorPath": {
        "from": [],
        "action": {
          "type": "rotate",
          "id": "E"
        }
      },
      "alternative": {
        "from": [
          {
            "type": "rotate",
            "id": "E"
          },
          {
            "type": "place",
            "id": "E",
            "x": 2,
            "y": 9
          }
        ],
        "action": {
          "type": "place",
          "id": "F",
          "x": 0,
          "y": 6
        }
      },
      "relationFallback": {
        "from": [
          {
            "type": "rotate",
            "id": "E"
          },
          {
            "type": "place",
            "id": "E",
            "x": 2,
            "y": 9
          },
          {
            "type": "place",
            "id": "F",
            "x": 0,
            "y": 6
          },
          {
            "type": "place",
            "id": "G",
            "x": 0,
            "y": 15
          },
          {
            "type": "rotate",
            "id": "H"
          },
          {
            "type": "place",
            "id": "H",
            "x": 2,
            "y": 16
          }
        ]
      }
    },
    "evidenceBoundary": "见证里 E 卡转向 90° 落在 (2,9)，与 A、B 一组和 C、D 一组各形成一条恰好两格、两对符号都匹配的接缝，七张连通后译读通过。诱例把 F 卡放在桥接卡上方 (3,6)，它与桥接卡 E 产生一条两格接触、只匹配一半的旁接，译读按顺序先报 E–F 的旁接而不是任何主缝；把 F 收回并改放到 A 卡上方 (0,6) 后旁接消失，七张连通后译读通过。比 S09 多出的判断正在此处：S09 的桥接位四周是空的，只需核对通向两组的两条主缝；本关桥接位上方还有落位，桥接卡会顺手压到第三张卡，核对范围从两条主缝扩到整片邻域。未证明只有这一处桥接位，也未穷举全部七张解。"
  },
  {
    "repro": {
      "preset": [],
      "steps": [
        {
          "card": "A",
          "turn": 0,
          "spot": "0,3"
        },
        {
          "card": "B",
          "turn": 0,
          "spot": "0,6"
        },
        {
          "card": "C",
          "turn": 0,
          "spot": "0,9"
        },
        {
          "card": "D",
          "turn": "转向",
          "spot": "-"
        },
        {
          "card": "D",
          "turn": 1,
          "spot": "2,10"
        },
        {
          "card": "E",
          "turn": 0,
          "spot": "5,10"
        },
        {
          "card": "F",
          "turn": 0,
          "spot": "0,12"
        },
        {
          "card": "G",
          "turn": 0,
          "spot": "0,15"
        }
      ],
      "read": "七张卡连成完整星讯；真实排布已保存。",
      "decoy": [
        {
          "card": "A",
          "turn": 0,
          "spot": "0,3"
        },
        {
          "card": "B",
          "turn": 0,
          "spot": "0,6"
        },
        {
          "card": "C",
          "turn": 0,
          "spot": "0,9"
        },
        {
          "card": "D",
          "turn": "转向",
          "spot": "-"
        },
        {
          "card": "D",
          "turn": 1,
          "spot": "2,10"
        },
        {
          "card": "E",
          "turn": "转向",
          "spot": "-"
        },
        {
          "card": "E",
          "turn": "转向",
          "spot": "-"
        },
        {
          "card": "E",
          "turn": 2,
          "spot": "5,10"
        },
        {
          "card": "F",
          "turn": 0,
          "spot": "0,12"
        },
        {
          "card": "G",
          "turn": 0,
          "spot": "0,15"
        }
      ],
      "decoyRead": "D与E：两对符号必须分别相同。",
      "recovery": [
        {
          "card": "E",
          "turn": "转向",
          "spot": "-"
        },
        {
          "card": "E",
          "turn": "转向",
          "spot": "-"
        }
      ]
    },
    "id": "signal:19",
    "localId": "S19",
    "title": "稀有符号",
    "rulesVersion": 1,
    "levelVersion": 1,
    "source": "phase-one-authored",
    "evidence": {
      "status": "candidate",
      "solvability": "witness",
      "necessity": "unproven",
      "optimality": "unproven",
      "humanPlaytest": "not-run"
    },
    "expectedTopology": "chain",
    "difficulty": "D3",
    "teaching": "牌组里符号 3 只出现两次；D 与 E 的左边缘都读作 (3,0)，这一个接点只有一种配法。",
    "claims": [
      {
        "kind": "local-legal",
        "subject": "D 与 E 之间那条稀有有序符号对 (3,0) 的接缝",
        "basis": "replay",
        "result": "两格接触，两对符号都匹配"
      },
      {
        "kind": "solution-exists",
        "subject": "七张连成一列的见证回放",
        "basis": "replay",
        "result": "七张连通，主动译读通过"
      },
      {
        "kind": "necessary-condition",
        "subject": "稀有有序符号对只有一种配法",
        "basis": "exhaustive-enumeration",
        "result": "已证：九张卡四种朝向与四类边的读序穷举后，能同时读出 (3,0) 的左右两侧组合只有一组"
      }
    ],
    "deck": {
      "A": [
        0,
        1,
        2,
        4,
        5,
        1
      ],
      "B": [
        5,
        1,
        2,
        4,
        5,
        0
      ],
      "C": [
        5,
        0,
        1,
        2,
        4,
        5
      ],
      "D": [
        3,
        0,
        1,
        2,
        2,
        5
      ],
      "E": [
        3,
        5,
        0,
        0,
        4,
        0
      ],
      "F": [
        4,
        5,
        0,
        1,
        2,
        4
      ],
      "G": [
        2,
        4,
        5,
        0,
        1,
        2
      ],
      "H": [
        1,
        2,
        4,
        5,
        0,
        1
      ],
      "I": [
        0,
        4,
        5,
        0,
        1,
        2
      ]
    },
    "initialPoses": {},
    "witness": [
      {
        "type": "place",
        "id": "A",
        "x": 0,
        "y": 3
      },
      {
        "type": "place",
        "id": "B",
        "x": 0,
        "y": 6
      },
      {
        "type": "place",
        "id": "C",
        "x": 0,
        "y": 9
      },
      {
        "type": "rotate",
        "id": "D"
      },
      {
        "type": "place",
        "id": "D",
        "x": 2,
        "y": 10
      },
      {
        "type": "place",
        "id": "E",
        "x": 5,
        "y": 10
      },
      {
        "type": "place",
        "id": "F",
        "x": 0,
        "y": 12
      },
      {
        "type": "place",
        "id": "G",
        "x": 0,
        "y": 15
      },
      {
        "type": "read"
      }
    ],
    "extraReplays": [],
    "rarePair": {
      "pair": [
        3,
        0
      ],
      "symbolCount": {
        "value": 3,
        "slots": 2,
        "note": "符号 3 只出现在 D 的第一格和 E 的第一格，全牌组仅此两处。"
      },
      "providers": [
        {
          "id": "D",
          "rotation": 1,
          "side": "right",
          "reads": [
            3,
            0
          ]
        },
        {
          "id": "E",
          "rotation": 0,
          "side": "left",
          "reads": [
            3,
            0
          ]
        }
      ],
      "note": "能同时读出 (3,0) 的左边缘只有 D 转 90°，能同时读出 (3,0) 的右边缘只有 E 保持 0°；因此这一处接缝只有一种配法。"
    },
    "burden": {
      "openings": 36,
      "switches": 1,
      "pages": 1,
      "openingBudget": 36,
      "switchBudget": 2,
      "note": "缓冲题记录：九张卡乘四种朝向共 36 个起手都能长出下一步，第二个候选之后不再增加盲试；见证路径的托盘翻页一次。"
    },
    "counterexamples": [
      {
        "id": "rare-pair-mismatch",
        "actions": [
          {
            "type": "place",
            "id": "A",
            "x": 0,
            "y": 3
          },
          {
            "type": "place",
            "id": "B",
            "x": 0,
            "y": 6
          },
          {
            "type": "place",
            "id": "C",
            "x": 0,
            "y": 9
          },
          {
            "type": "rotate",
            "id": "D"
          },
          {
            "type": "place",
            "id": "D",
            "x": 2,
            "y": 10
          },
          {
            "type": "rotate",
            "id": "E"
          },
          {
            "type": "rotate",
            "id": "E"
          },
          {
            "type": "place",
            "id": "E",
            "x": 5,
            "y": 10
          },
          {
            "type": "place",
            "id": "F",
            "x": 0,
            "y": 12
          },
          {
            "type": "place",
            "id": "G",
            "x": 0,
            "y": 15
          },
          {
            "type": "read"
          }
        ],
        "expected": {
          "count": 7,
          "pair": [
            "D",
            "E"
          ],
          "contacts": 2,
          "matches": 1
        },
        "recovery": [
          {
            "type": "rotate",
            "id": "E"
          },
          {
            "type": "rotate",
            "id": "E"
          },
          {
            "type": "read"
          }
        ]
      }
    ],
    "hints": {
      "observe": "数一数每张卡上的符号 3 有几张卡有。",
      "relation": "稀有的有序符号对只有一处接缝能用；转错方向，它就读不出来了。"
    },
    "hintExamples": {
      "authorPath": {
        "from": [],
        "action": {
          "type": "place",
          "id": "A",
          "x": 0,
          "y": 3
        }
      },
      "alternative": {
        "from": [
          {
            "type": "place",
            "id": "A",
            "x": 0,
            "y": 3
          },
          {
            "type": "place",
            "id": "B",
            "x": 0,
            "y": 6
          },
          {
            "type": "place",
            "id": "C",
            "x": 0,
            "y": 9
          },
          {
            "type": "rotate",
            "id": "D"
          },
          {
            "type": "place",
            "id": "D",
            "x": 2,
            "y": 10
          }
        ],
        "action": {
          "type": "place",
          "id": "E",
          "x": 5,
          "y": 10
        }
      },
      "relationFallback": {
        "from": [
          {
            "type": "place",
            "id": "A",
            "x": 0,
            "y": 3
          },
          {
            "type": "place",
            "id": "B",
            "x": 0,
            "y": 6
          },
          {
            "type": "place",
            "id": "C",
            "x": 0,
            "y": 9
          },
          {
            "type": "rotate",
            "id": "D"
          },
          {
            "type": "place",
            "id": "D",
            "x": 2,
            "y": 10
          },
          {
            "type": "place",
            "id": "E",
            "x": 5,
            "y": 10
          },
          {
            "type": "place",
            "id": "F",
            "x": 0,
            "y": 12
          },
          {
            "type": "place",
            "id": "G",
            "x": 0,
            "y": 15
          },
          {
            "type": "place",
            "id": "H",
            "x": 0,
            "y": 18
          }
        ]
      }
    },
    "evidenceBoundary": "牌组里符号 3 只出现在 D 与 E 的第一格，全牌组共两处；按牌组全部九张卡、四种朝向与四类边的读序穷举，只有 D 转 90° 的右边缘与 E 保持 0° 的左边缘同时读出 (3,0)，其余带 3 的边缘只出现在一侧、无法配成接缝，因此这一处稀有接缝只有一种配法。诱例把 E 转 180° 放进同一个位置，它的左边缘改读 (0,0)，译读先报 D–E 的符号错配（接触两格、只匹配一对），把 E 转回 0° 后恢复通关。作为缓冲题，另记录了本关的可行起手数、第二步候选数与托盘翻页次数，均不高于相邻关卡；未证明这一处配法是唯一解，也未穷举全部七张组合。"
  },
  {
    "repro": {
      "preset": [],
      "steps": [
        {
          "card": "G",
          "turn": 0,
          "spot": "0,3"
        },
        {
          "card": "A",
          "turn": 0,
          "spot": "0,6"
        },
        {
          "card": "B",
          "turn": 0,
          "spot": "0,9"
        },
        {
          "card": "C",
          "turn": 0,
          "spot": "0,12"
        },
        {
          "card": "D",
          "turn": 0,
          "spot": "0,15"
        },
        {
          "card": "E",
          "turn": 0,
          "spot": "0,18"
        },
        {
          "card": "F",
          "turn": "转向",
          "spot": "-"
        },
        {
          "card": "F",
          "turn": 1,
          "spot": "2,6"
        }
      ],
      "read": "七张卡连成完整星讯；真实排布已保存。",
      "decoy": [
        {
          "card": "G",
          "turn": "转向",
          "spot": "-"
        },
        {
          "card": "G",
          "turn": "转向",
          "spot": "-"
        },
        {
          "card": "G",
          "turn": 2,
          "spot": "0,3"
        },
        {
          "card": "A",
          "turn": 0,
          "spot": "0,6"
        },
        {
          "card": "B",
          "turn": 0,
          "spot": "0,9"
        },
        {
          "card": "C",
          "turn": 0,
          "spot": "0,12"
        },
        {
          "card": "D",
          "turn": 0,
          "spot": "0,15"
        },
        {
          "card": "E",
          "turn": 0,
          "spot": "0,18"
        },
        {
          "card": "F",
          "turn": "转向",
          "spot": "-"
        },
        {
          "card": "F",
          "turn": 1,
          "spot": "2,6"
        }
      ],
      "decoyRead": "A与G：两对符号必须分别相同。",
      "recovery": [
        {
          "card": "G",
          "turn": "转向",
          "spot": "-"
        },
        {
          "card": "G",
          "turn": "转向",
          "spot": "-"
        }
      ]
    },
    "id": "signal:20",
    "localId": "S20",
    "title": "对称陷阱",
    "rulesVersion": 1,
    "levelVersion": 1,
    "source": "phase-one-authored",
    "evidence": {
      "status": "candidate",
      "solvability": "witness",
      "necessity": "unproven",
      "optimality": "unproven",
      "humanPlaytest": "not-run"
    },
    "expectedTopology": "chain",
    "difficulty": "D4",
    "teaching": "G 卡转 180° 占着同样的格子，看着一样，边缘符号的顺序却反了。",
    "claims": [
      {
        "kind": "local-legal",
        "subject": "G 卡 0° 与 180° 的占格与边缘读序",
        "basis": "replay",
        "result": "占格完全相同，下边缘读序分别是 (0,0) 与 (1,0)"
      },
      {
        "kind": "solution-exists",
        "subject": "G 卡 0° 时的见证回放",
        "basis": "replay",
        "result": "七张连通，主动译读通过"
      },
      {
        "kind": "necessary-condition",
        "subject": "必须把 G 卡转回 0°",
        "basis": "not-proven",
        "result": "未证：只验证转向可行，未枚举其他落点与卡片"
      }
    ],
    "deck": {
      "A": [
        0,
        0,
        1,
        2,
        3,
        4
      ],
      "B": [
        3,
        4,
        5,
        2,
        3,
        4
      ],
      "C": [
        3,
        4,
        5,
        0,
        1,
        2
      ],
      "D": [
        1,
        2,
        3,
        4,
        5,
        0
      ],
      "E": [
        5,
        0,
        1,
        2,
        3,
        4
      ],
      "F": [
        5,
        0,
        1,
        2,
        0,
        2
      ],
      "G": [
        0,
        1,
        3,
        4,
        0,
        0
      ],
      "H": [
        5,
        0,
        1,
        2,
        4,
        2
      ],
      "I": [
        0,
        4,
        5,
        0,
        1,
        2
      ]
    },
    "initialPoses": {},
    "witness": [
      {
        "type": "place",
        "id": "G",
        "x": 0,
        "y": 3
      },
      {
        "type": "place",
        "id": "A",
        "x": 0,
        "y": 6
      },
      {
        "type": "place",
        "id": "B",
        "x": 0,
        "y": 9
      },
      {
        "type": "place",
        "id": "C",
        "x": 0,
        "y": 12
      },
      {
        "type": "place",
        "id": "D",
        "x": 0,
        "y": 15
      },
      {
        "type": "place",
        "id": "E",
        "x": 0,
        "y": 18
      },
      {
        "type": "rotate",
        "id": "F"
      },
      {
        "type": "place",
        "id": "F",
        "x": 2,
        "y": 6
      },
      {
        "type": "read"
      }
    ],
    "extraReplays": [],
    "counterexamples": [
      {
        "id": "half-turn",
        "actions": [
          {
            "type": "rotate",
            "id": "G"
          },
          {
            "type": "rotate",
            "id": "G"
          },
          {
            "type": "place",
            "id": "G",
            "x": 0,
            "y": 3
          },
          {
            "type": "place",
            "id": "A",
            "x": 0,
            "y": 6
          },
          {
            "type": "place",
            "id": "B",
            "x": 0,
            "y": 9
          },
          {
            "type": "place",
            "id": "C",
            "x": 0,
            "y": 12
          },
          {
            "type": "place",
            "id": "D",
            "x": 0,
            "y": 15
          },
          {
            "type": "place",
            "id": "E",
            "x": 0,
            "y": 18
          },
          {
            "type": "rotate",
            "id": "F"
          },
          {
            "type": "place",
            "id": "F",
            "x": 2,
            "y": 6
          },
          {
            "type": "read"
          }
        ],
        "expected": {
          "count": 7,
          "pair": [
            "A",
            "G"
          ],
          "contacts": 2,
          "matches": 1
        },
        "recovery": [
          {
            "type": "rotate",
            "id": "G"
          },
          {
            "type": "rotate",
            "id": "G"
          },
          {
            "type": "read"
          }
        ]
      }
    ],
    "hints": {
      "observe": "把 G 卡放上去，再看它下边缘两枚符号的左右顺序。",
      "relation": "转向不等于翻面；占着同样格子，边缘符号的顺序反了就接不上。"
    },
    "hintExamples": {
      "authorPath": {
        "from": [],
        "action": {
          "type": "place",
          "id": "G",
          "x": 0,
          "y": 3
        }
      },
      "alternative": {
        "from": [
          {
            "type": "place",
            "id": "G",
            "x": 0,
            "y": 3
          },
          {
            "type": "place",
            "id": "A",
            "x": 0,
            "y": 6
          },
          {
            "type": "place",
            "id": "B",
            "x": 0,
            "y": 9
          },
          {
            "type": "place",
            "id": "C",
            "x": 0,
            "y": 12
          },
          {
            "type": "place",
            "id": "D",
            "x": 0,
            "y": 15
          }
        ],
        "action": {
          "type": "place",
          "id": "E",
          "x": 0,
          "y": 18
        }
      },
      "relationFallback": {
        "from": [
          {
            "type": "place",
            "id": "G",
            "x": 0,
            "y": 3
          },
          {
            "type": "place",
            "id": "A",
            "x": 0,
            "y": 6
          },
          {
            "type": "place",
            "id": "B",
            "x": 0,
            "y": 9
          },
          {
            "type": "place",
            "id": "C",
            "x": 0,
            "y": 12
          },
          {
            "type": "place",
            "id": "D",
            "x": 0,
            "y": 15
          },
          {
            "type": "place",
            "id": "E",
            "x": 0,
            "y": 18
          },
          {
            "type": "rotate",
            "id": "F"
          },
          {
            "type": "place",
            "id": "F",
            "x": 2,
            "y": 6
          },
          {
            "type": "rotate",
            "id": "H"
          },
          {
            "type": "place",
            "id": "H",
            "x": 2,
            "y": 9
          }
        ]
      }
    },
    "evidenceBoundary": "G 卡在 0° 与 180° 占据完全相同的六格，差别只在边缘顺序：0° 的下边缘读 (0,0)，180° 的下边缘读 (1,0)。诱例把 G 卡转 180° 放进同一个落位，与 A 卡的目标缝仍是恰好两格接触但只匹配一对，译读先报 A–G 的符号错配；转回 0° 后七张连通并译读通过。未证明只有 G 卡存在这种近似对称，也未穷举其他朝向组合。"
  },
  {
    "repro": {
      "preset": [
        "A(0,10,0°)",
        "B(0,13,0°)",
        "C(0,16,0°)"
      ],
      "steps": [
        {
          "card": "D",
          "turn": 0,
          "spot": "0,7"
        },
        {
          "card": "E",
          "turn": "转向",
          "spot": "-"
        },
        {
          "card": "E",
          "turn": 1,
          "spot": "2,10"
        },
        {
          "card": "F",
          "turn": "转向",
          "spot": "-"
        },
        {
          "card": "F",
          "turn": 1,
          "spot": "3,12"
        },
        {
          "card": "G",
          "turn": 0,
          "spot": "0,4"
        }
      ],
      "read": "七张卡连成完整星讯；真实排布已保存。",
      "decoy": [
        {
          "card": "D",
          "turn": 0,
          "spot": "0,7"
        },
        {
          "card": "E",
          "turn": "转向",
          "spot": "-"
        },
        {
          "card": "E",
          "turn": 1,
          "spot": "2,10"
        },
        {
          "card": "F",
          "turn": "转向",
          "spot": "-"
        },
        {
          "card": "F",
          "turn": 1,
          "spot": "3,12"
        },
        {
          "card": "G",
          "turn": "转向",
          "spot": "-"
        },
        {
          "card": "G",
          "turn": "转向",
          "spot": "-"
        },
        {
          "card": "G",
          "turn": "转向",
          "spot": "-"
        },
        {
          "card": "G",
          "turn": 3,
          "spot": "2,8"
        }
      ],
      "decoyRead": "E与G：接触必须恰好两格。",
      "recovery": [
        {
          "card": "G",
          "turn": 3,
          "spot": "0,4"
        },
        {
          "card": "G",
          "turn": "转向",
          "spot": "-"
        }
      ]
    },
    "id": "signal:21",
    "localId": "S21",
    "title": "三路合流",
    "rulesVersion": 1,
    "levelVersion": 1,
    "source": "phase-one-authored",
    "evidence": {
      "status": "candidate",
      "solvability": "witness",
      "necessity": "unproven",
      "optimality": "unproven",
      "humanPlaytest": "not-run"
    },
    "expectedTopology": "branched-tree",
    "difficulty": "D4",
    "teaching": "中心卡 A 分出上、右、下三路；补第三路时顺手压到 E 卡，就多出一条坏旁接。",
    "claims": [
      {
        "kind": "local-legal",
        "subject": "诱例里 D–G 的目标缝与 E–G 的旁接",
        "basis": "replay",
        "result": "目标缝两格全匹配；旁接三格全部匹配却是三格接触"
      },
      {
        "kind": "solution-exists",
        "subject": "三分支树的见证回放",
        "basis": "replay",
        "result": "七张连通，中心度数为 3，主动译读通过"
      },
      {
        "kind": "necessary-condition",
        "subject": "G 卡必须避开 E 卡",
        "basis": "not-proven",
        "result": "未证：只验证这一处落位会出错，未枚举全部第三路落位"
      }
    ],
    "deck": {
      "A": [
        0,
        1,
        2,
        3,
        4,
        5
      ],
      "B": [
        4,
        5,
        0,
        1,
        2,
        3
      ],
      "C": [
        2,
        3,
        4,
        5,
        0,
        1
      ],
      "D": [
        2,
        3,
        0,
        5,
        0,
        1
      ],
      "E": [
        2,
        0,
        1,
        2,
        1,
        3
      ],
      "F": [
        3,
        4,
        0,
        5,
        2,
        0
      ],
      "G": [
        1,
        5,
        1,
        1,
        2,
        3
      ],
      "H": [
        2,
        3,
        4,
        5,
        3,
        5
      ],
      "I": [
        1,
        1,
        2,
        3,
        4,
        5
      ]
    },
    "initialPoses": {
      "A": {
        "x": 0,
        "y": 10,
        "r": 0
      },
      "B": {
        "x": 0,
        "y": 13,
        "r": 0
      },
      "C": {
        "x": 0,
        "y": 16,
        "r": 0
      }
    },
    "witness": [
      {
        "type": "place",
        "id": "D",
        "x": 0,
        "y": 7
      },
      {
        "type": "rotate",
        "id": "E"
      },
      {
        "type": "place",
        "id": "E",
        "x": 2,
        "y": 10
      },
      {
        "type": "rotate",
        "id": "F"
      },
      {
        "type": "place",
        "id": "F",
        "x": 3,
        "y": 12
      },
      {
        "type": "place",
        "id": "G",
        "x": 0,
        "y": 4
      },
      {
        "type": "read"
      }
    ],
    "extraReplays": [],
    "counterexamples": [
      {
        "id": "branch-side-seam",
        "actions": [
          {
            "type": "place",
            "id": "D",
            "x": 0,
            "y": 7
          },
          {
            "type": "rotate",
            "id": "E"
          },
          {
            "type": "place",
            "id": "E",
            "x": 2,
            "y": 10
          },
          {
            "type": "rotate",
            "id": "F"
          },
          {
            "type": "place",
            "id": "F",
            "x": 3,
            "y": 12
          },
          {
            "type": "rotate",
            "id": "G"
          },
          {
            "type": "rotate",
            "id": "G"
          },
          {
            "type": "rotate",
            "id": "G"
          },
          {
            "type": "place",
            "id": "G",
            "x": 2,
            "y": 8
          },
          {
            "type": "read"
          }
        ],
        "expected": {
          "count": 7,
          "pair": [
            "E",
            "G"
          ],
          "contacts": 3,
          "matches": 3
        },
        "recovery": [
          {
            "type": "place",
            "id": "G",
            "x": 0,
            "y": 4
          },
          {
            "type": "rotate",
            "id": "G"
          },
          {
            "type": "read"
          }
        ]
      }
    ],
    "hints": {
      "observe": "中心卡 A 已经有上、下两路，右边再接一张就成三路。",
      "relation": "分支要同时避免多余触碰：新卡落下后，看它有没有挨到别的卡。"
    },
    "hintExamples": {
      "authorPath": {
        "from": [],
        "action": {
          "type": "place",
          "id": "D",
          "x": 0,
          "y": 7
        }
      },
      "alternative": {
        "from": [
          {
            "type": "place",
            "id": "D",
            "x": 0,
            "y": 7
          },
          {
            "type": "rotate",
            "id": "E"
          },
          {
            "type": "place",
            "id": "E",
            "x": 2,
            "y": 10
          }
        ],
        "action": {
          "type": "rotate",
          "id": "F"
        }
      },
      "relationFallback": {
        "from": [
          {
            "type": "place",
            "id": "D",
            "x": 0,
            "y": 7
          },
          {
            "type": "rotate",
            "id": "E"
          },
          {
            "type": "place",
            "id": "E",
            "x": 2,
            "y": 10
          },
          {
            "type": "rotate",
            "id": "F"
          },
          {
            "type": "place",
            "id": "F",
            "x": 3,
            "y": 12
          },
          {
            "type": "place",
            "id": "G",
            "x": 0,
            "y": 4
          },
          {
            "type": "rotate",
            "id": "H"
          },
          {
            "type": "place",
            "id": "H",
            "x": 2,
            "y": 7
          }
        ]
      }
    },
    "evidenceBoundary": "见证里中心卡 A 同时接出上（D）、右（E）、下（B）三路，另加 F、G 两张续接，七张连通后译读通过，中心卡度数为 3。诱例把第三路的 G 卡放到 (2,8)：它与 D 卡的目标缝仍是恰好两格且两对符号都匹配，却同时贴到 E 卡上，多出一条三格接触的旁接，译读按接触格数优先报 E–G；只把 G 卡挪到 (0,4) 再转回 0° 就恢复通关，其余六张一张未动。未证明三分支是唯一拓扑，也未穷举其他分支选择。"
  },
  {
    "repro": {
      "preset": [],
      "steps": [
        {
          "card": "A",
          "turn": 0,
          "spot": "0,9"
        },
        {
          "card": "D",
          "turn": 0,
          "spot": "0,6"
        },
        {
          "card": "E",
          "turn": 0,
          "spot": "0,3"
        },
        {
          "card": "F",
          "turn": 0,
          "spot": "0,12"
        },
        {
          "card": "G",
          "turn": 0,
          "spot": "0,15"
        },
        {
          "card": "H",
          "turn": "转向",
          "spot": "-"
        },
        {
          "card": "H",
          "turn": 1,
          "spot": "2,10"
        },
        {
          "card": "I",
          "turn": "转向",
          "spot": "-"
        },
        {
          "card": "I",
          "turn": 1,
          "spot": "3,12"
        }
      ],
      "read": "七张卡连成完整星讯；真实排布已保存。",
      "decoy": [
        {
          "card": "A",
          "turn": 0,
          "spot": "0,9"
        },
        {
          "card": "D",
          "turn": 0,
          "spot": "0,6"
        },
        {
          "card": "E",
          "turn": 0,
          "spot": "0,3"
        },
        {
          "card": "F",
          "turn": 0,
          "spot": "0,12"
        },
        {
          "card": "G",
          "turn": 0,
          "spot": "0,15"
        },
        {
          "card": "H",
          "turn": "转向",
          "spot": "-"
        },
        {
          "card": "H",
          "turn": 1,
          "spot": "2,10"
        },
        {
          "card": "I",
          "turn": "转向",
          "spot": "-"
        },
        {
          "card": "I",
          "turn": 1,
          "spot": "5,11"
        }
      ],
      "decoyRead": "H与I：接触必须恰好两格。",
      "recovery": [
        {
          "card": "I",
          "turn": 1,
          "spot": "3,12"
        }
      ]
    },
    "id": "signal:22",
    "localId": "S22",
    "title": "星讯终章",
    "rulesVersion": 1,
    "levelVersion": 1,
    "source": "phase-one-authored",
    "evidence": {
      "status": "candidate",
      "solvability": "witness",
      "necessity": "unproven",
      "optimality": "unproven",
      "humanPlaytest": "not-run"
    },
    "expectedTopology": "mixed",
    "difficulty": "D4",
    "teaching": "同一套九张能拼出两种拓扑：三腿等长的蛛网，和一长两短的扫帚；接缝图不一样，都算译读通过。",
    "claims": [
      {
        "kind": "local-legal",
        "subject": "两条路线的无标号接缝图",
        "basis": "replay",
        "result": "边数同为 6，度数序列同为 3,2,2,2,1,1,1，同构检查判定不同构"
      },
      {
        "kind": "solution-exists",
        "subject": "蛛网路线与扫帚路线两条见证回放",
        "basis": "replay",
        "result": "两次都是七张连通，主动译读通过"
      },
      {
        "kind": "necessary-condition",
        "subject": "只有这两种拓扑",
        "basis": "not-proven",
        "result": "未证：已证两种拓扑都合法，未穷举全部七张终局"
      }
    ],
    "deck": {
      "A": [
        0,
        1,
        2,
        3,
        4,
        5
      ],
      "B": [
        0,
        1,
        2,
        3,
        4,
        1
      ],
      "C": [
        5,
        0,
        1,
        2,
        3,
        4
      ],
      "D": [
        5,
        0,
        1,
        4,
        0,
        1
      ],
      "E": [
        4,
        5,
        2,
        3,
        5,
        0
      ],
      "F": [
        4,
        5,
        4,
        5,
        4,
        5
      ],
      "G": [
        4,
        5,
        0,
        1,
        2,
        3
      ],
      "H": [
        2,
        3,
        4,
        3,
        3,
        5
      ],
      "I": [
        5,
        0,
        3,
        1,
        3,
        5
      ]
    },
    "initialPoses": {},
    "witness": [
      {
        "type": "place",
        "id": "A",
        "x": 0,
        "y": 9
      },
      {
        "type": "place",
        "id": "D",
        "x": 0,
        "y": 6
      },
      {
        "type": "place",
        "id": "E",
        "x": 0,
        "y": 3
      },
      {
        "type": "place",
        "id": "F",
        "x": 0,
        "y": 12
      },
      {
        "type": "place",
        "id": "G",
        "x": 0,
        "y": 15
      },
      {
        "type": "rotate",
        "id": "H"
      },
      {
        "type": "place",
        "id": "H",
        "x": 2,
        "y": 10
      },
      {
        "type": "rotate",
        "id": "I"
      },
      {
        "type": "place",
        "id": "I",
        "x": 3,
        "y": 12
      },
      {
        "type": "read"
      }
    ],
    "extraReplays": [
      {
        "id": "broom-route",
        "actions": [
          {
            "type": "place",
            "id": "A",
            "x": 0,
            "y": 9
          },
          {
            "type": "place",
            "id": "D",
            "x": 0,
            "y": 6
          },
          {
            "type": "place",
            "id": "E",
            "x": 0,
            "y": 3
          },
          {
            "type": "place",
            "id": "F",
            "x": 0,
            "y": 0
          },
          {
            "type": "place",
            "id": "G",
            "x": 0,
            "y": 12
          },
          {
            "type": "place",
            "id": "H",
            "x": 0,
            "y": 15
          },
          {
            "type": "rotate",
            "id": "I"
          },
          {
            "type": "place",
            "id": "I",
            "x": 2,
            "y": 10
          },
          {
            "type": "read"
          }
        ]
      }
    ],
    "counterexamples": [
      {
        "id": "half-cell-drift",
        "actions": [
          {
            "type": "place",
            "id": "A",
            "x": 0,
            "y": 9
          },
          {
            "type": "place",
            "id": "D",
            "x": 0,
            "y": 6
          },
          {
            "type": "place",
            "id": "E",
            "x": 0,
            "y": 3
          },
          {
            "type": "place",
            "id": "F",
            "x": 0,
            "y": 12
          },
          {
            "type": "place",
            "id": "G",
            "x": 0,
            "y": 15
          },
          {
            "type": "rotate",
            "id": "H"
          },
          {
            "type": "place",
            "id": "H",
            "x": 2,
            "y": 10
          },
          {
            "type": "rotate",
            "id": "I"
          },
          {
            "type": "place",
            "id": "I",
            "x": 5,
            "y": 11
          },
          {
            "type": "read"
          }
        ],
        "expected": {
          "count": 7,
          "pair": [
            "H",
            "I"
          ],
          "contacts": 1,
          "matches": 1
        },
        "recovery": [
          {
            "type": "place",
            "id": "I",
            "x": 3,
            "y": 12
          },
          {
            "type": "read"
          }
        ]
      }
    ],
    "hints": {
      "observe": "中心卡 A 的三条腿，各能拉多长。",
      "relation": "不同的合法拓扑都能译读通过；续接卡放偏半格就会多出旁接。"
    },
    "hintExamples": {
      "authorPath": {
        "from": [],
        "action": {
          "type": "place",
          "id": "A",
          "x": 0,
          "y": 9
        }
      },
      "alternative": {
        "from": [
          {
            "type": "place",
            "id": "A",
            "x": 0,
            "y": 9
          },
          {
            "type": "place",
            "id": "D",
            "x": 0,
            "y": 6
          },
          {
            "type": "place",
            "id": "E",
            "x": 0,
            "y": 3
          }
        ],
        "action": {
          "type": "place",
          "id": "F",
          "x": 0,
          "y": 12
        }
      },
      "relationFallback": {
        "from": [
          {
            "type": "place",
            "id": "A",
            "x": 0,
            "y": 9
          },
          {
            "type": "place",
            "id": "D",
            "x": 0,
            "y": 6
          },
          {
            "type": "place",
            "id": "E",
            "x": 0,
            "y": 3
          },
          {
            "type": "place",
            "id": "F",
            "x": 0,
            "y": 12
          },
          {
            "type": "place",
            "id": "G",
            "x": 0,
            "y": 15
          },
          {
            "type": "rotate",
            "id": "H"
          },
          {
            "type": "place",
            "id": "H",
            "x": 2,
            "y": 10
          },
          {
            "type": "rotate",
            "id": "I"
          },
          {
            "type": "place",
            "id": "I",
            "x": 3,
            "y": 12
          },
          {
            "type": "rotate",
            "id": "B"
          },
          {
            "type": "place",
            "id": "B",
            "x": 2,
            "y": 7
          }
        ]
      }
    },
    "evidenceBoundary": "同一套九张交出两条七张终局。蛛网路线：中心 A 在 (0,9)，上腿 D(0,6)-E(0,3)、下腿 F(0,12)-G(0,15)、右腿 H(2,10,90°)-I(3,12,90°)，六条接缝，度数序列 3,2,2,2,1,1,1。扫帚路线：上腿拉长成 D-E-F(0,0)，下腿换成 G-H(0,15)，右腿只剩 I(2,10,90°)，六条接缝，度数序列同为 3,2,2,2,1,1,1。两者边数与度数序列都相同，因此继续做了无标号接缝图的同构检查：蛛网的中心三条腿长度都是 2，扫帚是 3、2、1，同构检查判定两者不同构，两条路线各自都经主动译读通过。诱例把右腿第二张 I 挪到 (5,11)，与 H 卡只剩一格接触，译读先报 H–I；只把 I 挪回 (3,12) 就恢复通关。两条路线在“中心三条腿怎么分长度”这一点上作了不同选择：蛛网把 F 放在下腿首位，扫帚把 F 放到上腿第三位。未证明只有这两种拓扑。"
  }
]);
const previous = freeze([
  {
    "id": "signal:01",
    "localId": "S01",
    "title": "第一道缝",
    "rulesVersion": 1,
    "levelVersion": 1,
    "source": "phase-one-authored",
    "evidence": {
      "status": "candidate",
      "solvability": "witness",
      "necessity": "unproven",
      "optimality": "unproven",
      "humanPlaytest": "not-run"
    },
    "expectedTopology": "chain",
    "teaching": "比较开放缝的两对符号，再把四张预置链延长到七张。",
    "deck": {
      "A": [
        0,
        1,
        2,
        5,
        2,
        3
      ],
      "B": [
        2,
        3,
        5,
        4,
        4,
        5
      ],
      "C": [
        4,
        5,
        0,
        2,
        0,
        2
      ],
      "D": [
        0,
        2,
        4,
        3,
        1,
        4
      ],
      "E": [
        1,
        4,
        2,
        0,
        3,
        5
      ],
      "F": [
        3,
        5,
        4,
        1,
        2,
        0
      ],
      "G": [
        2,
        0,
        5,
        3,
        4,
        1
      ],
      "H": [
        1,
        5,
        3,
        0,
        4,
        2
      ],
      "I": [
        5,
        3,
        1,
        1,
        0,
        4
      ]
    },
    "initialPoses": {
      "A": {
        "x": 0,
        "y": 0,
        "r": 0
      },
      "B": {
        "x": 0,
        "y": 3,
        "r": 0
      },
      "C": {
        "x": 0,
        "y": 6,
        "r": 0
      },
      "D": {
        "x": 0,
        "y": 9,
        "r": 0
      }
    },
    "witness": [
      {
        "type": "place",
        "id": "E",
        "x": 0,
        "y": 12
      },
      {
        "type": "place",
        "id": "F",
        "x": 0,
        "y": 15
      },
      {
        "type": "place",
        "id": "G",
        "x": 0,
        "y": 18
      },
      {
        "type": "read"
      }
    ],
    "counterexamples": [
      {
        "id": "only-first-symbol-matches",
        "actions": [
          {
            "type": "place",
            "id": "H",
            "x": 0,
            "y": 12
          },
          {
            "type": "read"
          }
        ],
        "expected": {
          "pair": [
            "D",
            "H"
          ],
          "contacts": 2,
          "matches": 1
        },
        "recovery": [
          {
            "type": "return",
            "id": "H"
          },
          {
            "type": "place",
            "id": "E",
            "x": 0,
            "y": 12
          },
          {
            "type": "place",
            "id": "F",
            "x": 0,
            "y": 15
          },
          {
            "type": "place",
            "id": "G",
            "x": 0,
            "y": 18
          },
          {
            "type": "read"
          }
        ]
      }
    ],
    "hints": {
      "observe": "看看预置链末端的两枚符号。",
      "relation": "同一条缝的两对符号都要相同，只对一格不够。"
    },
    "evidenceBoundary": "见证验证单缝匹配与七张连通；预置可拆开，未证明开放末端或某张牌必须使用。"
  },
  {
    "id": "signal:02",
    "localId": "S02",
    "title": "旋转读信",
    "rulesVersion": 1,
    "levelVersion": 1,
    "source": "phase-one-authored",
    "evidence": {
      "status": "candidate",
      "solvability": "witness",
      "necessity": "unproven",
      "optimality": "unproven",
      "humanPlaytest": "not-run"
    },
    "expectedTopology": "bent-chain",
    "teaching": "保留三张竖链，旋转横卡后比较侧缝的符号顺序，再延伸转弯。",
    "deck": {
      "A": [
        0,
        1,
        2,
        3,
        4,
        5
      ],
      "B": [
        4,
        5,
        4,
        5,
        0,
        1
      ],
      "C": [
        0,
        1,
        0,
        1,
        2,
        3
      ],
      "D": [
        0,
        1,
        2,
        3,
        1,
        3
      ],
      "E": [
        2,
        3,
        4,
        5,
        0,
        1
      ],
      "F": [
        2,
        5,
        3,
        1,
        2,
        3
      ],
      "G": [
        2,
        3,
        2,
        3,
        4,
        5
      ],
      "H": [
        3,
        0,
        2,
        1,
        5,
        4
      ],
      "I": [
        4,
        5,
        0,
        1,
        2,
        3
      ]
    },
    "initialPoses": {
      "A": {
        "x": 0,
        "y": 0,
        "r": 0
      },
      "B": {
        "x": 0,
        "y": 3,
        "r": 0
      },
      "C": {
        "x": 0,
        "y": 6,
        "r": 0
      }
    },
    "witness": [
      {
        "type": "rotate",
        "id": "D"
      },
      {
        "type": "place",
        "id": "D",
        "x": 2,
        "y": 7
      },
      {
        "type": "rotate",
        "id": "E"
      },
      {
        "type": "place",
        "id": "E",
        "x": 5,
        "y": 7
      },
      {
        "type": "place",
        "id": "F",
        "x": 8,
        "y": 7
      },
      {
        "type": "place",
        "id": "G",
        "x": 8,
        "y": 10
      },
      {
        "type": "read"
      }
    ],
    "counterexamples": [
      {
        "id": "unrotated-order",
        "actions": [
          {
            "type": "place",
            "id": "D",
            "x": 2,
            "y": 7
          },
          {
            "type": "read"
          }
        ],
        "expected": {
          "pair": [
            "C",
            "D"
          ],
          "contacts": 2,
          "matches": 0
        },
        "recovery": [
          {
            "type": "rotate",
            "id": "D"
          },
          {
            "type": "rotate",
            "id": "E"
          },
          {
            "type": "place",
            "id": "E",
            "x": 5,
            "y": 7
          },
          {
            "type": "place",
            "id": "F",
            "x": 8,
            "y": 7
          },
          {
            "type": "place",
            "id": "G",
            "x": 8,
            "y": 10
          },
          {
            "type": "read"
          }
        ]
      }
    ],
    "hints": {
      "observe": "比较纸卡D转向前后的左侧两枚符号。",
      "relation": "转向带着六枚符号一起转；同样的位置，接缝顺序可能不同。"
    },
    "evidenceBoundary": "成功回放含旋转，反例验证该侧缝未旋转时不匹配；未完备排除无旋转的其他七卡解，不能宣称旋转必要。"
  },
  {
    "id": "signal:03",
    "localId": "S03",
    "title": "七张成组",
    "rulesVersion": 1,
    "levelVersion": 1,
    "source": "phase-one-authored",
    "evidence": {
      "status": "candidate",
      "solvability": "witness",
      "necessity": "unproven",
      "optimality": "unproven",
      "humanPlaytest": "not-run"
    },
    "expectedTopology": "bent-chain",
    "teaching": "数量达到七张且每条接缝正确仍不够；把分开的两组卡接成一体。",
    "deck": {
      "A": [
        0,
        1,
        2,
        3,
        4,
        5
      ],
      "B": [
        4,
        5,
        4,
        5,
        0,
        1
      ],
      "C": [
        0,
        1,
        0,
        1,
        2,
        3
      ],
      "D": [
        0,
        1,
        2,
        3,
        1,
        3
      ],
      "E": [
        2,
        3,
        4,
        5,
        0,
        1
      ],
      "F": [
        2,
        5,
        3,
        1,
        2,
        3
      ],
      "G": [
        2,
        3,
        4,
        0,
        2,
        5
      ],
      "H": [
        3,
        0,
        2,
        1,
        5,
        4
      ],
      "I": [
        4,
        5,
        0,
        1,
        2,
        3
      ]
    },
    "initialPoses": {
      "A": {
        "x": 0,
        "y": 0,
        "r": 0
      },
      "B": {
        "x": 0,
        "y": 3,
        "r": 0
      }
    },
    "witness": [
      {
        "type": "place",
        "id": "C",
        "x": 0,
        "y": 6
      },
      {
        "type": "rotate",
        "id": "D"
      },
      {
        "type": "place",
        "id": "D",
        "x": 2,
        "y": 7
      },
      {
        "type": "rotate",
        "id": "E"
      },
      {
        "type": "place",
        "id": "E",
        "x": 5,
        "y": 7
      },
      {
        "type": "place",
        "id": "F",
        "x": 8,
        "y": 7
      },
      {
        "type": "place",
        "id": "G",
        "x": 8,
        "y": 4
      },
      {
        "type": "read"
      }
    ],
    "counterexamples": [
      {
        "id": "seven-in-two-matched-groups",
        "actions": [
          {
            "type": "place",
            "id": "C",
            "x": 0,
            "y": 6
          },
          {
            "type": "rotate",
            "id": "D"
          },
          {
            "type": "place",
            "id": "D",
            "x": 2,
            "y": 7
          },
          {
            "type": "rotate",
            "id": "E"
          },
          {
            "type": "place",
            "id": "E",
            "x": 5,
            "y": 7
          },
          {
            "type": "place",
            "id": "F",
            "x": 8,
            "y": 0
          },
          {
            "type": "place",
            "id": "G",
            "x": 8,
            "y": 3
          },
          {
            "type": "read"
          }
        ],
        "expected": {
          "count": 7,
          "components": [
            [
              "A",
              "B",
              "C",
              "D",
              "E"
            ],
            [
              "F",
              "G"
            ]
          ],
          "badSeams": 0,
          "connected": false
        },
        "recovery": [
          {
            "type": "place",
            "id": "F",
            "x": 8,
            "y": 7
          },
          {
            "type": "place",
            "id": "G",
            "x": 8,
            "y": 4
          },
          {
            "type": "read"
          }
        ]
      }
    ],
    "hints": {
      "observe": "数一数纸面上的卡，再看看它们分成几组。",
      "relation": "两组内部都接对了，仍要把七张通过正确接缝连成一体。"
    },
    "evidenceBoundary": "反例有七张、五条正确双格接缝，但分成五张与两张两组；移动两张后连通。复用已教侧缝转向以集中检查数量与连通，未证明指定卡或拓扑必要。"
  },
  {
    "id": "signal:04",
    "localId": "S04",
    "title": "分支的选择",
    "rulesVersion": 1,
    "levelVersion": 1,
    "source": "fusion-signal-deck-with-authored-preset",
    "evidence": {
      "status": "candidate",
      "solvability": "witness",
      "necessity": "unproven",
      "optimality": "unproven",
      "humanPlaytest": "not-run"
    },
    "expectedTopology": "branched-tree",
    "teaching": "从三张竖链的中间卡接出两侧分支，逐边比较候选。",
    "deck": {
      "A": [
        5,
        1,
        5,
        0,
        4,
        1
      ],
      "B": [
        1,
        2,
        3,
        3,
        1,
        0
      ],
      "C": [
        0,
        2,
        2,
        3,
        5,
        1
      ],
      "D": [
        5,
        4,
        2,
        3,
        1,
        5
      ],
      "E": [
        4,
        1,
        4,
        4,
        2,
        4
      ],
      "F": [
        5,
        4,
        1,
        4,
        1,
        2
      ],
      "G": [
        3,
        3,
        0,
        0,
        3,
        1
      ],
      "H": [
        1,
        2,
        4,
        3,
        1,
        0
      ],
      "I": [
        2,
        2,
        3,
        3,
        0,
        0
      ]
    },
    "initialPoses": {
      "C": {
        "x": 3,
        "y": 0,
        "r": 0
      },
      "A": {
        "x": 3,
        "y": 3,
        "r": 0
      },
      "E": {
        "x": 3,
        "y": 6,
        "r": 0
      }
    },
    "witness": [
      {
        "type": "rotate",
        "id": "D"
      },
      {
        "type": "place",
        "id": "D",
        "x": 0,
        "y": 4
      },
      {
        "type": "rotate",
        "id": "B"
      },
      {
        "type": "place",
        "id": "B",
        "x": 5,
        "y": 3
      },
      {
        "type": "rotate",
        "id": "F"
      },
      {
        "type": "place",
        "id": "F",
        "x": 8,
        "y": 3
      },
      {
        "type": "place",
        "id": "G",
        "x": 6,
        "y": 0
      },
      {
        "type": "read"
      }
    ],
    "counterexamples": [
      {
        "id": "wrong-side-branch",
        "actions": [
          {
            "type": "rotate",
            "id": "H"
          },
          {
            "type": "place",
            "id": "H",
            "x": 0,
            "y": 4
          },
          {
            "type": "read"
          }
        ],
        "expected": {
          "pair": [
            "A",
            "H"
          ],
          "contacts": 2,
          "matches": 0
        },
        "recovery": [
          {
            "type": "return",
            "id": "H"
          },
          {
            "type": "rotate",
            "id": "D"
          },
          {
            "type": "place",
            "id": "D",
            "x": 0,
            "y": 4
          },
          {
            "type": "rotate",
            "id": "B"
          },
          {
            "type": "place",
            "id": "B",
            "x": 5,
            "y": 3
          },
          {
            "type": "rotate",
            "id": "F"
          },
          {
            "type": "place",
            "id": "F",
            "x": 8,
            "y": 3
          },
          {
            "type": "place",
            "id": "G",
            "x": 6,
            "y": 0
          },
          {
            "type": "read"
          }
        ]
      }
    ],
    "hints": {
      "observe": "看看竖链中间的A卡两侧。",
      "relation": "中段卡可以向多边延伸，每条缝都需要独立匹配。"
    },
    "evidenceBoundary": "复用原型牌组但采用三张可移动预置；见证产生中段四分支，未证明所有解都必须分支，不限制其他合法拓扑。"
  }
]);
export function getSignalLevel(id,{version}={}){
 const current=SIGNAL_LEVELS.find(level=>level.id===id);
 if(!current)throw new Error(`Unknown signal level: ${id}`);
 if(version===undefined||version===current.levelVersion)return current;
 // Only the baseline levels own an earlier revision; batches start at their
 // own version and must not inherit that fallback.
 const legacy=previous.find(level=>level.id===id);
 if(version===1&&legacy)return legacy;
 throw new Error(`Unknown signal level: ${id}`);
}

export const SIGNAL_HINTS = freeze({
  "S01": {
    "observe": "看看链尾的两枚图案",
    "relation": "选张卡\n对上两对图案",
    "mode": "chain"
  },
  "S02": {
    "observe": "转转 D 卡，看左侧图案",
    "relation": "图案会随卡一起转",
    "preset": [
      "C"
    ],
    "tray": [
      "D"
    ],
    "target": "D"
  },
  "S03": {
    "observe": "数数现在分成几组",
    "relation": "把 {n} 组接成一组",
    "mode": "groups"
  },
  "S04": {
    "observe": "看看 A 卡两侧能接什么",
    "relation": "先接哪侧，会影响后面",
    "preset": [
      "A",
      "C",
      "E"
    ],
    "target": "A"
  },
  "S05": {
    "observe": "比比 H 卡和 I 卡",
    "relation": "第二对图案也要对上",
    "tray": [
      "H",
      "I"
    ],
    "target": "H"
  },
  "S06": {
    "observe": "数数纸面有几张",
    "relation": "九张里挑七张上纸面"
  },
  "S07": {
    "observe": "看看链尾哪条边还能接",
    "relation": "接不上就换张卡",
    "mode": "chain"
  },
  "S08": {
    "observe": "比比 B 卡右边的图案",
    "relation": "同一落点只能放一张",
    "preset": [
      "B"
    ],
    "tray": [
      "D",
      "E"
    ],
    "target": "B"
  },
  "S09": {
    "observe": "看看两组之间的边",
    "relation": "找张卡同时贴两组",
    "mode": "groups"
  },
  "S10": {
    "observe": "数数 A 卡左边贴了几格",
    "relation": "同一条缝只贴两格",
    "preset": [
      "A",
      "G"
    ],
    "target": "A"
  },
  "S11": {
    "observe": "看看 C 卡上下两边",
    "relation": "同一张卡只能接一边",
    "placed": [
      "C"
    ],
    "target": "C"
  },
  "S12": {
    "observe": "比比 D 卡和 E 卡",
    "relation": "接好后再比较空边",
    "tray": [
      "D",
      "E"
    ],
    "target": "D"
  },
  "S13": {
    "observe": "看看链尾旁边还有谁",
    "relation": "新卡贴到的缝都要对齐",
    "preset": [
      "A",
      "B",
      "C"
    ],
    "target": "C"
  },
  "S14": {
    "observe": "数数已经接好的缝",
    "relation": "接成环时也要检查旁边",
    "mode": "seams"
  },
  "S15": {
    "observe": "看看 A 卡下边的图案",
    "relation": "换中间卡，下边也会变",
    "preset": [
      "A",
      "B",
      "C"
    ],
    "tray": [
      "D"
    ],
    "target": "A"
  },
  "S16": {
    "observe": "比较链的两个末端",
    "relation": "同一张卡只能接一头",
    "mode": "chain"
  },
  "S17": {
    "observe": "看看接上 D 后还有哪条边",
    "relation": "接不下去就挪开 D 卡",
    "seam": [
      "A",
      "D"
    ],
    "target": "D"
  },
  "S18": {
    "observe": "看看两组间还有谁",
    "relation": "桥卡碰到的缝都要对齐",
    "mode": "groups"
  },
  "S19": {
    "observe": "找找重复最少的图案",
    "relation": "少见的两对图案要先对"
  },
  "S20": {
    "observe": "看看 G 卡下边的顺序",
    "relation": "转向时顺序也会改变",
    "tray": [
      "G"
    ],
    "target": "G"
  },
  "S21": {
    "observe": "看看 B 卡侧边还能接谁",
    "relation": "接新一支时避开旁边卡",
    "preset": [
      "A",
      "B",
      "C"
    ],
    "target": "B"
  },
  "S22": {
    "observe": "看看 A 卡接出了几支",
    "relation": "每条支路都要对齐旁接",
    "branch": "A",
    "target": "A"
  }
});
