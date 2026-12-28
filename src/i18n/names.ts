/**
 * 이름표 표(요청·공작·건물·병종·물자·사이·진군)의 영어 — 한국어 표는 sim·저장·시험이 쓰는 그대로 두고
 * 화면만 tn(표, 키) 로 말에 맞는 이름을 받는다. 영어에 없으면 한국어가 나간다.
 * nameTable(표, 한국어 표) 는 옛 표와 똑같이 `TABLE[key]` 로 읽히는 얇은 덮개(화면 코드가 줄마다 안 바뀐다).
 */
import { lang } from './lang.ts'

export type NameNs = 'good' | 'build' | 'unit' | 'ask' | 'askKind' | 'plot' | 'approach' | 'rel'
  | 'stat' | 'grade' | 'trait' | 'traitLine' | 'tier' | 'equip' | 'gear' | 'palace' | 'seat' | 'grp' | 'nodeKind' | 'soil' | 'tagNow'
  | 'tagLine' | 'matchup' | 'wishGrade' | 'sure' | 'endTitle' | 'endTitleLine' | 'edge' | 'meetHow' | 'conceal' | 'bow' | 'bApproach' | 'bAmbush'

const EN: Record<NameNs, Readonly<Record<string, string>>> = {
  good: { grain: 'Grain', iron: 'Iron', salt: 'Salt', wood: 'Timber', horse: 'Horses' },
  build: { palisade: 'Palisade', moat: 'Moat', earthwall: 'Earthen Wall', pit: 'Pit Traps', caltrop: 'Caltrops' },
  unit: { spear: 'Spearmen', bow: 'Archers', pike: 'Pikemen', shield: 'Shieldmen', horse: 'Cavalry', crossbow: 'Crossbowmen', boat: 'Navy', catapult: 'Catapult', axe: 'Axemen', slinger: 'Slingers', scout: 'Outriders', firebow: 'Firebows' },
  ask: {
    truce: 'Truce', trade: 'Trade', tribute: 'Vassalage', alliance: 'Alliance', gift: 'Gift', joint: 'Joint attack',
    aid: 'Aid request', troops: 'Request troops', break: 'Break pact',
  },
  askKind: {
    truce: 'Truce', alliance: 'Alliance', trade: 'Trade', tribute: 'Become vassal', demand: 'Demand vassalage', joint: 'Joint attack', aid: 'Aid request',
  },
  plot: { rumor: 'Rumor', sow: 'Sow discord', bribe: 'Bribe', burn: 'Arson', spy: 'Spy', assassin: 'Assassination', rescue: 'Rescue' },
  approach: {
    road: 'Take the main road', night: 'Sneak by night', ford: 'Cross the ford in secret', ridge: 'Circle by the foothills', cliff: 'Climb the cliff',
  },
  rel: { war: 'War', neutral: 'Neutral', truce: 'Truce', ally: 'Alliance' },
  // 첫 30분 (12-01) — 낱말은 docs/realm/I18N-GLOSSARY.md
  stat: { mu: 'Might', tong: 'Command', ryak: 'Wits', chi: 'Rule', deok: 'Charm', uiri: 'Loyalty' },
  grade: { common: 'Common', good: 'Uncommon', rare: 'Rare', precious: 'Epic', legend: 'Legendary' },
  trait: {
    farmer: 'Farmer', mountain: 'Highlander', river: 'River Pilot', glutton: 'Reveler', coward: 'Faint Heart', smith: 'Smith',
    careful: 'Cautious', drinker: 'Drinker', trader: 'Trader', nighteye: 'Night Eyes', archer: 'Master Archer', charm: 'Charmer',
    shaman: 'Shaman Blood', ironhand: 'Iron Hand', hundred: 'Name of a Hundred', traitor: 'Born Rebel', steadfast: 'Steadfast',
  },
  traitLine: {
    farmer: 'Autumn harvest in the town they govern +25%',
    mountain: 'Easier to stay hidden when ambushing by mountain passes',
    river: 'Their infantry and archers cross rivers faster on their first crossing. Easier to stay hidden when ambushing by ferry or sea.',
    glutton: 'Throws drinking feasts with the troops. The army they lead eats 20% more grain',
    coward: 'Flees first when beaten. Never captured, but army morale falls further',
    smith: 'The town they govern makes iron every season',
    careful: 'The town they govern is always on high alert. Good against ambushes',
    drinker: 'Charm +1, but the town they govern grows lax',
    trader: 'Trade envoys are more likely to be accepted',
    nighteye: 'Easier to stay hidden in every ambush',
    archer: 'Assassinations go well when sent as an assassin. Archers in their army are a bit stronger',
    charm: 'Envoys are far more likely to be accepted, and captives are won over faster',
    shaman: 'Their nation’s rites have double effect',
    ironhand: 'Troops drafted in the town they govern carry iron swords',
    hundred: 'Militia in the town they govern rise 1.5 times',
    traitor: 'Plots with the enemy when loyalty is low. Easily turned when captured',
    steadfast: 'Never betrays their old lord when captured. Almost impossible to win over',
  },
  equip: { stone: 'Stone & wood arms', bronze: 'Bronze arms', ironTip: 'Iron weapons', iron: 'Iron armor', leather: 'Bronze arms', ringSword: 'Ring swords' },
  tier: { stone: 'Stone & wood', bronze: 'Bronze', ironTip: 'Iron weapons', iron: 'Iron armor', leather: 'Bronze', ringSword: 'Ring sword' },
  gear: {
    'spear.stone': 'Stone spear', 'spear.bronze': 'Bronze spear', 'spear.ironTip': 'Iron-tipped spear', 'spear.iron': 'Iron spear and scale armor', 'spear.leather': 'Bronze spear', 'spear.ringSword': 'Ring sword and scale armor',
    'bow.stone': 'Bone-tipped arrows', 'bow.bronze': 'Bronze-tipped arrows', 'bow.ironTip': 'Iron-tipped arrows', 'bow.iron': 'Iron arrows and scale armor', 'bow.leather': 'Bronze-tipped arrows', 'bow.ringSword': 'Iron arrows and ring sword',
    'shield.stone': 'Wooden shield', 'shield.bronze': 'Bronze-studded shield and leather armor', 'shield.ironTip': 'Iron-rimmed shield', 'shield.iron': 'Iron-rimmed shield and scale armor', 'shield.leather': 'Bronze-studded shield and leather armor', 'shield.ringSword': 'Iron shield and ring sword',
    'pike.stone': 'Wooden pike', 'pike.bronze': 'Bronze pike', 'pike.ironTip': 'Iron-tipped pike', 'pike.iron': 'Iron pike and scale armor', 'pike.leather': 'Bronze pike', 'pike.ringSword': 'Iron pike and ring sword',
    'horse.stone': 'Wooden spear, bare horse', 'horse.bronze': 'Bronze spear and leather tack', 'horse.ironTip': 'Iron-tipped spear and leather tack', 'horse.iron': 'Iron spear and iron barding', 'horse.leather': 'Bronze spear and leather tack', 'horse.ringSword': 'Ring sword and iron barding',
    'crossbow.stone': 'Wooden crossbow', 'crossbow.bronze': 'Bronze-trigger crossbow', 'crossbow.ironTip': 'Iron-bolt crossbow', 'crossbow.iron': 'Iron-bolt crossbow and scale armor', 'crossbow.leather': 'Bronze-trigger crossbow', 'crossbow.ringSword': 'Iron-bolt crossbow and ring sword',
    'boat.stone': 'Stone spears and wooden boats', 'boat.bronze': 'Bronze spears and wooden boats', 'boat.ironTip': 'Iron-tipped spears and wooden boats', 'boat.iron': 'Iron spears and iron-studded boats', 'boat.leather': 'Bronze spears and wooden boats', 'boat.ringSword': 'Ring swords and iron-studded boats',
    'catapult.stone': 'Stone mauls and a wooden catapult', 'catapult.bronze': 'Bronze axes and a wooden catapult', 'catapult.ironTip': 'Iron axes and an iron-pinned catapult', 'catapult.iron': 'Iron axes and an iron-banded catapult', 'catapult.leather': 'Bronze axes and a wooden catapult', 'catapult.ringSword': 'Ring swords and an iron-banded catapult',
    'slinger.stone': 'Sling and river stones', 'slinger.bronze': 'Sling and shaped stones', 'slinger.ironTip': 'Sling and iron-edged knife', 'slinger.iron': 'Sling and scale armor', 'slinger.leather': 'Sling and shaped stones', 'slinger.ringSword': 'Sling and ring sword',
    'scout.stone': 'Stone spear and pony', 'scout.bronze': 'Bronze spear and pony', 'scout.ironTip': 'Iron-tipped spear and pony', 'scout.iron': 'Iron spear and scale armor', 'scout.leather': 'Bronze spear and pony', 'scout.ringSword': 'Iron spear and ring sword',
    'firebow.stone': 'Fire arrows with bone tips', 'firebow.bronze': 'Fire arrows with bronze tips', 'firebow.ironTip': 'Fire arrows with iron tips', 'firebow.iron': 'Fire arrows and scale armor', 'firebow.leather': 'Fire arrows with bronze tips', 'firebow.ringSword': 'Fire arrows and ring sword',
    'axe.stone': 'Stone axe', 'axe.bronze': 'Bronze axe', 'axe.ironTip': 'Iron-edged axe', 'axe.iron': 'Iron axe and scale armor', 'axe.leather': 'Bronze axe', 'axe.ringSword': 'Iron axe and ring sword',
  },
  palace: { 1: 'Chieftain’s Hall', 2: 'Great Hall', 3: 'Palisade Palace', 4: 'Earthwork Palace' },
  seat: { chancellor: 'Chancellor', general: 'Grand General', priest: 'High Priest' },
  grp: { front: 'Front Line', bows: 'Bows', horse: 'Cavalry' },
  nodeKind: { capital: 'Capital', village: 'Village', sodo: 'Sodo · sacred grove', port: 'Port', fort: 'Hill Fort', ironMine: 'Iron Mine', wild: 'Wilds' },
  // 땅의 결 (economy.soilOf 의 이름 — 한국어 이름이 키)
  soil: { '기름진 논': 'Fertile paddies', '척박한 밭': 'Poor fields', '울창한 숲': 'Dense forest', '성긴 숲': 'Sparse forest', '쇠가 묻힌 땅': 'Iron-rich ground', '너른 갯벌': 'Wide mudflats' },
  edge: { field: 'Open road', pass: 'Mountain pass', forest: 'Forest path', reeds: 'Reed shore', ford: 'Ferry crossing', sea: 'Sea lane', mudflat: 'Mudflats' },
  bow: { 0: 'Short bow', 1: 'Maek bow', 2: 'Horn bow', 3: 'Divine bow' },
  meetHow: {
    border: 'Our borders meet', envoy: 'Known through envoys', market: 'Met at the market', war: 'Met on the battlefield',
    spy: 'A spy brought word', scout: 'Found by our scouts', ally: 'Our ally told us', rumor: 'A merchant told us',
  },
  conceal: {
    forest: 'Thick forest makes it easy to hide', reeds: 'The reeds stand taller than a person', reedsWinter: 'The reeds lie flat in winter',
    field: 'The open road can be seen from afar', pass: 'Lookouts watch the only way over the pass', ford: 'A crossing leaves you in plain sight',
    sea: 'Sails can be seen from afar', mudflat: 'There is nowhere to hide on the mudflats', edgeTag: 'There is plenty of cover by the road',
    fog: 'Fog is rolling in', ice: 'The river is frozen, and the defenders are off guard', winterNight: 'Winter nights are long',
    bigArmy: 'A large force is easy to spot', smallArmy: 'A small force hides easily',
  },
  bApproach: {
    field: 'closes in across the open field.', pass: 'comes down over the mountain pass.', forest: 'comes out through the forest.', reeds: 'closes in, hidden in the reeds.',
    ford: 'crosses the ferry and splashes ashore.', sea: 'lands its boats on the shore.', mudflat: 'wades in across the mudflats.',
  },
  bAmbush: { success: 'Deep in the night, the enemy is still asleep.', caught: 'A drum beats in the dark. We are spotted, and the enemy is waiting.', none: 'The sun rises, and the two armies face each other.' },
  // 판 끝 칭호 (realm/title.ts — 키는 한국어 이름 · 옛 임금은 로마자로)
  endTitle: { '동명': 'Dongmyeong', '혁거세': 'Hyeokgeose', '수로': 'Suro', '해모수': 'Haemosu', '비류': 'Biryu' },
  endTitleLine: {
    '동명': 'Like the king who founded a nation with a single bow, you won the land by the sword.',
    '혁거세': 'Like the king raised up by six villages, you were chosen to lead them all.',
    '수로': 'Like the king who rose on iron and the sea lanes, you hold the Sea of Iron.',
    '해모수': 'Like the king who came down from the sky, you won the will of Heaven with the Grand rite.',
    '비류': 'Like the brother whose dream ended at Michuhol, your road ends here.',
  },
  tagLine: {
    reeds: 'The reeds stand taller than a person.',
    shallows: 'The water is shallow enough to show the ford.',
    pines: 'Pine woods cover the road. Horses struggle to pass.',
    high: 'It sits on a hill with only one way up.',
    palisade: 'A log palisade surrounds it.',
    moat: 'Water has been drawn into a moat in front of the palisade.',
    fog: 'Fog fills the valley every dawn.',
    iron: 'Red earth shows on the hills.',
    sodo: 'Sacred ground for rites to Heaven. Bells and a drum hang from a great tree, and no one enters with a blade. (Records of the Three Kingdoms, Mahan)',
    pasture: 'Wide grassland. Once people settle here, they can raise horses.',
    earthwall: 'A high wall of rammed earth, far stronger than a palisade.',
  },
  matchup: {
    '숲길이라 우리 궁수가 힘을 못 쓴다': 'Forest path: our archers lose much of their power',
    '들길이라 창병이 세다': 'Open road: spearmen are strong',
    '좁은 고갯길이라 창병이 창을 못 휘두른다': 'Narrow mountain pass: spearmen have no room to use their spears',
    '도끼병이 목책과 성문을 찍어 낸다': 'Axemen hack through palisades and gates',
    '불화살병이 목책과 성문을 태운다': 'Fire archers burn palisades and gates',
    '성 위에 궁수가 많다. 방패병이 화살을 막는다': 'Many archers on the walls. Shieldmen stop their arrows',
    '적은 궁수가 많다. 방패병이 화살을 막는다': 'The enemy has many archers. Shieldmen stop their arrows',
    '적은 창병이 많다. 궁수가 멀리서 잘 맞힌다': 'The enemy has many spearmen. Archers hit them well from afar',
    '적은 방패병이 많다. 창병과 도끼병이 방패 벽을 뚫는다': 'The enemy has many shieldmen. Spearmen and axemen break a shield wall',
    '성 위의 궁수는 지킬 때 세다. 정찰하면 구성이 보인다': 'Archers on the walls are strong in defense. Scouting reveals which troops are there',
  },
  wishGrade: { 1: 'Small Order', 2: 'Large Order', 3: 'Royal Order' },
  sure: { 문헌: 'Written records', 고고학: 'Archaeology', 전승: 'Legend', 땅: 'The land' },
  tagNow: { fog: 'Fog season: armies coming this way hide easily.', moat: 'The moat is frozen. It gives no protection in winter.' },
}

/** 한국어 표를 받아 현재 말의 이름을 낸다 */
export function tnFrom(ns: NameNs, key: string, koName: string): string {
  return lang() === 'en' ? (EN[ns][key] ?? koName) : koName
}

export function nameTable<K extends string>(ns: NameNs, koTable: Readonly<Record<K, string>>): Readonly<Record<K, string>> {
  return new Proxy(koTable, {
    get: (target, key) => (typeof key === 'string' && key in target ? tnFrom(ns, key, target[key as K]) : Reflect.get(target, key)),
  })
}

export function enName(ns: NameNs, key: string): string | undefined { return EN[ns][key] }

/** 겹친 표(병종마다 단계마다) — 영어 키는 `앞.키` (gear: spear.ironTip) */
export function nameTable2<K1 extends string, K2 extends string>(ns: NameNs, koTable: Readonly<Record<K1, Readonly<Record<K2, string>>>>): Readonly<Record<K1, Readonly<Record<K2, string>>>> {
  const inner = new Map<string, Readonly<Record<K2, string>>>()
  return new Proxy(koTable, {
    get: (target, k1) => {
      if (typeof k1 !== 'string' || !(k1 in target)) return Reflect.get(target, k1)
      let t = inner.get(k1)
      if (t === undefined) {
        t = new Proxy(target[k1 as K1], { get: (tt, k2) => (typeof k2 === 'string' && k2 in tt ? tnFrom(ns, `${k1}.${k2}`, tt[k2 as K2]) : Reflect.get(tt, k2)) })
        inner.set(k1, t)
      }
      return t
    },
  })
}
