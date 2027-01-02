// FILE: engine-metaphysics.js
// Description: Core Metaphysics Math, Calendars, and Precise Formulae (Including Da Yun Fix)


// BUG 17/18 FIX: Ten God (十神) engine - the single biggest missing calculation needed to match the
// reference BaZi chart template, which labels every stem (heavenly + hidden) with its Ten God relative
// to the Day Master. This was not implemented anywhere in the app before. Standard rule: compare the
// target stem's element+polarity to the Day Master's; abbreviations confirmed against the user's own
// reference chart image (RW/EG/DO/DR/IW/IR/7K/HO/DM/P).
const HIDDEN_STEMS_BY_BRANCH = [
  [9],        // Zi (子): Gui
  [5,9,7],    // Chou (丑): Ji, Gui, Xin
  [0,2,4],    // Yin (寅): Jia, Bing, Wu
  [1],        // Mao (卯): Yi
  [4,1,9],    // Chen (辰): Wu, Yi, Gui
  [2,6,4],    // Si (巳): Bing, Geng, Wu
  [3,5],      // Wu (午): Ding, Ji
  [5,3,1],    // Wei (未): Ji, Ding, Yi
  [6,8,4],    // Shen (申): Geng, Ren, Wu
  [7],        // You (酉): Xin
  [4,7,3],    // Xu (戌): Wu, Xin, Ding
  [8,0]       // Hai (亥): Ren, Jia
];
const TEN_GOD_INFO = {
  peer:      { abbr: 'P',  cn: '比肩', en: 'Peer' },
  robWealth: { abbr: 'RW', cn: '劫财', en: 'Rob Wealth' },
  eatingGod: { abbr: 'EG', cn: '食神', en: 'Eating God' },
  hurtingOfficer: { abbr: 'HO', cn: '伤官', en: 'Hurting Officer' },
  indirectWealth: { abbr: 'IW', cn: '偏财', en: 'Indirect Wealth' },
  directWealth:   { abbr: 'DW', cn: '正财', en: 'Direct Wealth' },
  sevenKillings:  { abbr: '7K', cn: '七杀', en: 'Seven Killings' },
  directOfficer:  { abbr: 'DO', cn: '正官', en: 'Direct Officer' },
  indirectResource: { abbr: 'IR', cn: '偏印', en: 'Indirect Resource' },
  directResource:   { abbr: 'DR', cn: '正印', en: 'Direct Resource' },
  dayMaster: { abbr: 'DM', cn: '日元', en: 'Day Master' }
};
// Returns the Ten God relationship of targetStemIdx relative to dmStemIdx (0-9 stem indices).
function getTenGod(dmStemIdx, targetStemIdx) {
  if (targetStemIdx === dmStemIdx) return TEN_GOD_INFO.peer; // same stem = Peer (same element, same polarity)
  const dmElem = Math.floor(dmStemIdx / 2), dmYang = (dmStemIdx % 2 === 0);
  const tElem = Math.floor(targetStemIdx / 2), tYang = (targetStemIdx % 2 === 0);
  const samePolarity = dmYang === tYang;
  if (tElem === dmElem) return samePolarity ? TEN_GOD_INFO.peer : TEN_GOD_INFO.robWealth;
  if (mod(dmElem + 1, 5) === tElem) return samePolarity ? TEN_GOD_INFO.eatingGod : TEN_GOD_INFO.hurtingOfficer; // DM generates target
  if (mod(tElem + 1, 5) === dmElem) return samePolarity ? TEN_GOD_INFO.indirectResource : TEN_GOD_INFO.directResource; // target generates DM
  if (mod(dmElem + 2, 5) === tElem) return samePolarity ? TEN_GOD_INFO.indirectWealth : TEN_GOD_INFO.directWealth; // DM controls target
  return samePolarity ? TEN_GOD_INFO.sevenKillings : TEN_GOD_INFO.directOfficer; // target controls DM
}
// Convenience: full Ten God breakdown for a given BaZi object relative to its own Day Master
// Finds the governing ZHONGQI (mid-term) specifically - Da Liu Ren's Yue Jiang changes on Zhongqi
// boundaries, not Jie boundaries. Reuses findQmdjTerm's already-precise astronomical term finder;
// since Jie and Zhongqi strictly alternate in QMDJ_24_TERMS, if the governing term is a Jie, the
// immediately preceding array entry is guaranteed to be the correct governing Zhongqi.
function findGoverningZhongqi(birthMomentUTC, dayGanzhi) {
  const governing = findQmdjTerm(birthMomentUTC, dayGanzhi);
  if (YUE_JIANG_BY_ZHONGQI[governing.name] !== undefined) return governing.name;
  const idx = QMDJ_24_TERMS.findIndex(t => t.name === governing.name);
  return QMDJ_24_TERMS[mod(idx - 1, 24)].name;
}

function computeAllTenGods(bazi) {
  const dm = bazi.dayStemIdx;
  const stemTenGod = (stemIdx, isDayPillar) => isDayPillar ? TEN_GOD_INFO.dayMaster : getTenGod(dm, stemIdx);
  const hiddenTenGods = (branchIdx) => HIDDEN_STEMS_BY_BRANCH[branchIdx].map(si => ({ stemIdx: si, tenGod: getTenGod(dm, si) }));
  return {
    yearStem: stemTenGod(bazi.yearStemIdx, false), monthStem: stemTenGod(bazi.monthStemIdx, false),
    dayStem: stemTenGod(bazi.dayStemIdx, true), hourStem: stemTenGod(bazi.hourStemIdx, false),
    yearHidden: hiddenTenGods(bazi.yearBranchIdx), monthHidden: hiddenTenGods(bazi.monthBranchIdx),
    dayHidden: hiddenTenGods(bazi.dayBranchIdx), hourHidden: hiddenTenGods(bazi.hourBranchIdx)
  };
}

// ENHANCEMENT (this round): Health Diagnosis - a traditional Wu Xing (Five Element) to body-system
// correspondence, one of the oldest and most standardised frameworks in Chinese metaphysics and
// Traditional Chinese Medicine (TCM). This is presented strictly as traditional/cultural reflection,
// NOT medical diagnosis - the UI carries this caveat prominently and this function never produces
// disease names or treatment advice, only "area traditionally associated with" framing, plus a
// standing recommendation to consult a real healthcare professional for any actual health concern.
const WUXING_BODY_SYSTEMS = [
  { en: 'Liver / Gallbladder / Tendons / Eyes', zh: '肝、胆、筋、目', elemEN: 'Wood', elemZH: '木',
    laterality: { en: 'Left side', zh: '左侧' } },
  { en: 'Heart / Small Intestine / Blood Vessels / Tongue', zh: '心、小肠、脉、舌', elemEN: 'Fire', elemZH: '火',
    laterality: null },
  { en: 'Spleen / Stomach / Muscles / Mouth-Digestion', zh: '脾、胃、肌肉、口', elemEN: 'Earth', elemZH: '土',
    laterality: null },
  { en: 'Lungs / Large Intestine / Skin / Nose-Respiratory', zh: '肺、大肠、皮毛、鼻', elemEN: 'Metal', elemZH: '金',
    laterality: { en: 'Right side', zh: '右侧' } },
  { en: 'Kidneys / Bladder / Bones / Ears', zh: '肾、膀胱、骨、耳', elemEN: 'Water', elemZH: '水',
    laterality: null }
];
// BUG 4 FIX: left/right (laterality) indication, added only where a real classical source supports
// it. Huangdi Neijing (素问·刺禁论) states "肝生於左，肺藏於右" (Liver's qi rises/generates on the
// LEFT; Lung's qi descends/stores on the RIGHT) - this is the ONLY documented left/right pairing in
// this classical framework. It describes functional qi-flow direction, NOT literal anatomical
// left/right disease location, and is itself historically debated among practitioners (some schools
// read it as a mirrored/functional model rather than physical siding). Heart, Spleen, and Kidney have
// NO equivalent left/right designation in the same source - rather than invent one to make the
// pattern "complete," this is left absent and stated as such in the UI, since fabricating a
// left/right claim for those three would not reflect any real traditional teaching.
// BODY PARTS. Outer body parts of the stems and branches: 《渊海子平·论疾病》 "天干外支所属" and the branch verse that follows
// (甲头 乙项 丙肩 丁心 戊胁 己腹 庚脐 辛股 壬胫 癸足; 子疝气 丑肚腹 寅臂肢 卯目手 辰背胸 巳面齿 午心腹 未脾胸 申咳疾 酉肝肺
// 戌背肺 亥头肝). The same chapter reads an element that is too strong or too weak as affected (五行干支太旺、不及俱病), so the
// parts are listed for the flagged elements. https://zh.wikisource.org/wiki/淵海子平
const ELEMENT_BODY_PARTS = [
  { stems: [['甲','head','头'],['乙','neck and nape','项']], branches: [['寅','arms and limbs','臂肢'],['卯','eyes and hands','目手']] },
  { stems: [['丙','shoulders','肩'],['丁','heart area','心']], branches: [['巳','face and teeth','面齿'],['午','heart area and abdomen','心腹']] },
  { stems: [['戊','sides of the ribs','胁'],['己','abdomen','腹']], branches: [['辰','back and chest','背胸'],['丑','belly and abdomen','肚腹'],['未','spleen area and chest','脾胸'],['戌','back and lungs','背肺']] },
  { stems: [['庚','navel area','脐'],['辛','thighs','股']], branches: [['申','coughing','咳疾'],['酉','liver and lungs','肝肺']] },
  { stems: [['壬','shins','胫'],['癸','feet','足']], branches: [['子','groin','疝气'],['亥','head and liver','头肝']] }
];
// Reading health from the 天芮 palace of a birth chart (终身局): https://www.guoxuezhijia.com/gxbk/44006.html (a popular guide, not a
// classic; it gives no body part or side - those come from applying the Ling Shu map below to that palace).
// LEFT AND RIGHT. Nine-palace body map of 《黄帝内经·灵枢·九针论》 "身形应九野": each palace (direction) answers one part of
// the person's own body. The centre (六腑及肝脾肾) is left out because 天芮 never stands there.
const NINE_PALACE_BODY = {
  8: { en: 'left foot', zh: '左足' }, 3: { en: 'left side of the ribs', zh: '左胁' }, 4: { en: 'left hand', zh: '左手' },
  9: { en: 'head, throat and chest', zh: '膺喉首头' }, 2: { en: 'right hand', zh: '右手' }, 7: { en: 'right side of the ribs', zh: '右胁' },
  6: { en: 'right foot', zh: '右足' }, 1: { en: 'waist, buttocks and lower body', zh: '腰尻下窍' }
};
function computeHealthDiagnosis(p) {
  const bazi = p.bazi;
  // Tally element occurrence across all 4 stems, 4 branches, AND hidden stems (the standard, more
  // complete way to gauge elemental balance in traditional BaZi practice, rather than stems/branches
  // alone).
  const elemCount = [0,0,0,0,0]; // Wood,Fire,Earth,Metal,Water
  const stemElem = (idx) => Math.floor(idx / 2);
  [bazi.yearStemIdx, bazi.monthStemIdx, bazi.dayStemIdx, bazi.hourStemIdx].forEach(s => elemCount[stemElem(s)]++);
  [bazi.yearBranchIdx, bazi.monthBranchIdx, bazi.dayBranchIdx, bazi.hourBranchIdx].forEach(b => {
    elemCount[BRANCH_ELEM_IDX[b]] += 1;
    HIDDEN_STEMS_BY_BRANCH[b].forEach(hs => elemCount[stemElem(hs)] += 0.5); // hidden stems weighted lighter than primary stems/branches
  });

  const maxCount = Math.max(...elemCount);
  const minCount = Math.min(...elemCount);
  const avgCount = elemCount.reduce((a,b) => a+b, 0) / 5;

  // Flag elements that are either critically deficient (well below average, especially near-zero) or
  // excessively dominant (well above average) - traditionally, BOTH extremes (not just deficiency)
  // are considered to put the corresponding body system under more strain.
  const deficient = [], excessive = [];
  elemCount.forEach((c, i) => {
    if (c <= avgCount * 0.4) deficient.push(i);
    if (c >= avgCount * 1.8 && c > 1) excessive.push(i);
  });

  // Light San Shi cross-check: if the natal Da Liu Ren Chu Chuan branch's element matches a
  // deficient/excessive element, note it as a secondary, corroborating (not independent) signal -
  // San Shi's traditional domain is macro/situational timing, not personal health, so this is kept
  // as a minor supplementary note rather than a primary diagnostic input.
  const chuChuanElem = p.daLiuRen ? BRANCH_ELEM_IDX[p.daLiuRen.chuChuan] : null;
  const sanShiEcho = chuChuanElem !== null && (deficient.includes(chuChuanElem) || excessive.includes(chuChuanElem)) ? chuChuanElem : null;

  // 天芮 is the illness star of Qi Men Dun Jia: the palace it stands in marks the body area.
  const illnessPalace = p.qmdj ? Number(Object.keys(p.qmdj.grid).find(k => String(p.qmdj.grid[k].star).includes('天芮')) || 0) || null : null;

  return {
    elemCount, avgCount, deficient, excessive, sanShiEcho,
    systems: WUXING_BODY_SYSTEMS, bodyParts: ELEMENT_BODY_PARTS, illnessPalace,
    illnessArea: illnessPalace ? NINE_PALACE_BODY[illnessPalace] : null, palaceMap: NINE_PALACE_BODY
  };
}

// ENHANCEMENT 5/6 FIX: Da Liu Ren (大六壬) - the "Man Disc" of the San Shi. Every table and the core
// rotation formula below were individually verified against primary-source references, including a
// complete worked example (JiaZi day, Wu hour, Xu Yue Jiang) that confirmed all 4 Si Ke classes exactly.
// San Chuan (三传) is drawn by the full Nine Methods (九宗门), see liuRenTransmissions below.
const YUE_JIANG_BY_ZHONGQI = { Yushui:11, Chunfen:10, Guyu:9, Xiaoman:8, Xiazhi:7, Dashu:6, Chushu:5, Qiufen:4, Shuangjiang:3, Xiaoxue:2, Dongzhi:1, Dahan:0 };
const DIZHI_JI_GONG = [2,4,5,7,5,7,8,10,11,1]; // Jia..Gui -> resting branch (寄宫): Yin,Chen,Si,Wei,Si,Wei,Shen,Xu,Hai,Chou
const GUIREN_DAY_NIGHT = [ [1,7],[0,8],[11,9],[11,9],[1,7],[0,8],[1,7],[6,2],[5,3],[5,3] ]; // Jia..Gui -> [dayGuiBranch, nightGuiBranch]
const TWELVE_GENERALS = ['Gui Ren (贵人)','Teng She (螣蛇)','Zhu Que (朱雀)','Liu He (六合)','Gou Chen (勾陈)','Qing Long (青龙)','Tian Kong (天空)','Bai Hu (白虎)','Tai Chang (太常)','Xuan Wu (玄武)','Tai Yin (太阴)','Tian Hou (天后)'];
const BRANCH_ELEM_IDX = [4,2,0,0,2,1,1,2,3,3,2,4]; // Zi..Hai -> Water,Earth,Wood,Wood,Earth,Fire,Fire,Earth,Metal,Metal,Earth,Water
function overcomes(elemA, elemB) { return mod(elemA + 2, 5) === elemB; } // elemA overcomes elemB

// The nine methods of drawing the Three Transmissions (九宗门), as set out in 大六壬大全 / 六壬指南.
const LIUREN_STEM_ELEM = [0,0,1,1,2,2,3,3,4,4]; // Jia..Gui on the same 0=Wood..4=Water scale as BRANCH_ELEM_IDX
const LIUREN_XING = [3,10,5,0,4,8,6,1,2,9,7,11]; // the branch each branch punishes (刑); 辰午酉亥 punish themselves
const LIUREN_METHODS = {
  zhongshen: { en: 'Zhong Shen (重审)', zh: '重审' }, yuanshou: { en: 'Yuan Shou (元首)', zh: '元首' }, zhiyi: { en: 'Zhi Yi (知一)', zh: '知一' },
  shehai: { en: 'She Hai (涉害)', zh: '涉害' }, yaoke: { en: 'Yao Ke (遥克)', zh: '遥克' }, maoxing: { en: 'Mao Xing (昴星)', zh: '昴星' },
  bieze: { en: 'Bie Ze (别责)', zh: '别责' }, bazhuan: { en: 'Ba Zhuan (八专)', zh: '八专' }, fuyin: { en: 'Fu Yin (伏吟)', zh: '伏吟' }, fanyin: { en: 'Fan Yin (返吟)', zh: '返吟' }
};
// 涉害: how many times the pair clashes as the upper branch travels from where it sits back to its own home palace,
// counting each Earth Plate branch and the stems lodged in it.
function liuRenHarmDepth(upper, sitsOn, isZei) {
  let depth = 0;
  const e = BRANCH_ELEM_IDX[upper];
  for (let pos = sitsOn; pos !== upper; pos = mod(pos + 1, 12)) {
    const there = [BRANCH_ELEM_IDX[pos], ...DIZHI_JI_GONG.map((g, stem) => (g === pos ? LIUREN_STEM_ELEM[stem] : null)).filter((x) => x !== null)];
    depth += there.filter((x) => (isZei ? overcomes(x, e) : overcomes(e, x))).length;
  }
  return depth;
}
// Chooses one class among several candidates: same polarity as the day stem (比用), else the deepest harm (涉害),
// then 孟 before 仲, then the stem side on a Yang day and the branch side on a Yin day.
function liuRenChoose(list, dayStemIdx, isZei) {
  if (list.length === 1) return { pick: list[0], by: null };
  const same = list.filter((k) => k.tian % 2 === dayStemIdx % 2);
  if (same.length === 1) return { pick: same[0], by: 'zhiyi' };
  let pool = (same.length ? same : list).map((k) => ({ ...k, depth: liuRenHarmDepth(k.tian, k.di, isZei) }));
  const deepest = Math.max(...pool.map((k) => k.depth));
  pool = pool.filter((k) => k.depth === deepest);
  for (const group of [[2, 5, 8, 11], [0, 3, 6, 9]]) {
    const hit = pool.filter((k) => group.includes(k.di));
    if (hit.length) { pool = hit; break; }
  }
  if (pool.length > 1) pool.sort((x, y) => (dayStemIdx % 2 === 0 ? x.n - y.n : y.n - x.n));
  return { pick: pool[0], by: 'shehai' };
}
function liuRenTransmissions(siKe, offset, dayStemIdx, dayBranchIdx) {
  const tianPan = (b) => mod(b + offset, 12);
  const yangDay = dayStemIdx % 2 === 0;
  const ganShang = siKe[0].tian, zhiShang = siKe[2].tian;
  const seen = new Set();
  const classes = siKe.map((k, i) => ({ ...k, n: i, lowElem: i === 0 ? LIUREN_STEM_ELEM[dayStemIdx] : BRANCH_ELEM_IDX[k.di] }))
    .filter((k) => { const key = k.tian + '/' + k.lowElem + '/' + k.di; if (seen.has(key)) return false; seen.add(key); return true; });
  const distinct = new Set(siKe.map((k) => k.tian)).size;
  const zei = classes.filter((k) => overcomes(k.lowElem, BRANCH_ELEM_IDX[k.tian]));
  const ke = classes.filter((k) => overcomes(BRANCH_ELEM_IDX[k.tian], k.lowElem));
  const chain = (chu, method) => ({ method, chuChuan: chu, zhongChuan: tianPan(chu), moChuan: tianPan(tianPan(chu)) });
  const fixed = (method, chu, zhong, mo) => ({ method, chuChuan: chu, zhongChuan: zhong, moChuan: mo });

  if (offset === 0) { // 伏吟
    const fromStem = zei.length > 0 || ke.length > 0 || yangDay;
    const chu = fromStem ? ganShang : zhiShang;
    const zhong = LIUREN_XING[chu] === chu ? (fromStem ? zhiShang : ganShang) : LIUREN_XING[chu];
    const mo = (LIUREN_XING[zhong] === zhong || LIUREN_XING[zhong] === chu) ? mod(zhong + 6, 12) : LIUREN_XING[zhong];
    return fixed('fuyin', chu, zhong, mo);
  }
  if (zei.length || ke.length) {
    const isZei = zei.length > 0;
    const { pick, by } = liuRenChoose(isZei ? zei : ke, dayStemIdx, isZei);
    return chain(pick.tian, offset === 6 ? 'fanyin' : (by || (isZei ? 'zhongshen' : 'yuanshou')));
  }
  if (offset === 6) return fixed('fanyin', calculateYiMa(dayBranchIdx), zhiShang, ganShang); // 井栏射
  if (DIZHI_JI_GONG[dayStemIdx] === dayBranchIdx) { // 八专
    const chu = yangDay ? mod(ganShang + 2, 12) : mod(siKe[3].tian - 2, 12);
    return fixed('bazhuan', chu, ganShang, ganShang);
  }
  const dmElem = LIUREN_STEM_ELEM[dayStemIdx];
  const remote = classes.filter((k) => k.n > 0);
  const hao = remote.filter((k) => overcomes(BRANCH_ELEM_IDX[k.tian], dmElem));
  const tan = remote.filter((k) => overcomes(dmElem, BRANCH_ELEM_IDX[k.tian]));
  if (hao.length || tan.length) return chain(liuRenChoose(hao.length ? hao : tan, dayStemIdx, false).pick.tian, 'yaoke');
  if (distinct < 4) { // 别责
    const chu = yangDay ? tianPan(DIZHI_JI_GONG[mod(dayStemIdx + 5, 10)]) : mod(dayBranchIdx + 4, 12);
    return fixed('bieze', chu, ganShang, ganShang);
  }
  return yangDay ? fixed('maoxing', tianPan(9), zhiShang, ganShang) : fixed('maoxing', mod(9 - offset, 12), ganShang, zhiShang); // 昴星
}

function castDaLiuRen(bazi, zhongqiName) {
  const yueJiangBranchIdx = YUE_JIANG_BY_ZHONGQI[zhongqiName] ?? YUE_JIANG_BY_ZHONGQI.Chunfen;
  const hourBranchIdx = bazi.hourBranchIdx;
  const offset = yueJiangBranchIdx - hourBranchIdx; // verified sign via worked example
  const tianPan = (b) => mod(b + offset, 12);

  // Si Ke (四课, Four Classes)
  const dmStemIdx = bazi.dayStemIdx;
  const jiGongBranch = DIZHI_JI_GONG[dmStemIdx];
  const ke1Di = jiGongBranch, ke1Tian = tianPan(ke1Di);
  const ke2Di = ke1Tian, ke2Tian = tianPan(ke2Di);
  const ke3Di = bazi.dayBranchIdx, ke3Tian = tianPan(ke3Di);
  const ke4Di = ke3Tian, ke4Tian = tianPan(ke4Di);
  const siKe = [
    { di: ke1Di, tian: ke1Tian }, { di: ke2Di, tian: ke2Tian },
    { di: ke3Di, tian: ke3Tian }, { di: ke4Di, tian: ke4Tian }
  ];

  // San Chuan (三传, Three Transmissions) by the nine methods above.
  const sc = liuRenTransmissions(siKe, mod(offset, 12), dmStemIdx, bazi.dayBranchIdx);
  const { chuChuan, zhongChuan, moChuan } = sc;
  const method = LIUREN_METHODS[sc.method];

  // 12 Heavenly Generals (十二天将): 贵人 by day stem and day/night; they run forward when the Earth Plate branch under
  // 贵人 is in 亥..辰 and backward when it is in 巳..戌.
  const isDaytime = hourBranchIdx >= 3 && hourBranchIdx <= 8; // Mao(3) through Shen(8) = daytime
  const guiRenBranch = GUIREN_DAY_NIGHT[dmStemIdx][isDaytime ? 0 : 1];
  const forward = [11,0,1,2,3,4].includes(mod(guiRenBranch - offset, 12));
  const generalAtBranch = {};
  for (let i = 0; i < 12; i++) {
    const branch = forward ? mod(guiRenBranch + i, 12) : mod(guiRenBranch - i, 12);
    generalAtBranch[branch] = TWELVE_GENERALS[i];
  }

  return {
    yueJiangBranchIdx, offset, siKe, chuChuan, zhongChuan, moChuan, method,
    guiRenBranch, forward, generalAtBranch,
    chuChuanGeneral: generalAtBranch[chuChuan], zhongChuanGeneral: generalAtBranch[zhongChuan], moChuanGeneral: generalAtBranch[moChuan]
  };
}

// Tai Yi Shen Shu (太乙神數), Yearly Cast (歲計).
// Source: 《太乙金鏡式經》 (唐 王希明), 四庫全書 text on zh.wikisource.org. Every step below was checked against that
// book's own 72-bureau 陽局 table: palace, Host Eye, Guest Eye and Guest Count agree in all 71 machine-readable
// bureaus and bureau 1 by hand; the Host Count agrees in all but two (39 and 50), where the printed figure does not
// follow the book's own counting rule.
// Second source (2026-12-31): the 陽局 72 charts of 《太乙秘書》 (attributed to 王佐), zh.wikisource.org; 71 are present
// (60 is missing). Palace and Host Eye agree in all 71, as do all Ji Shen given. The eight counts and one Guest Eye name
// that differ (局17 19 38 40 49 50 51 58 72) contradict that text's own counting rule or generals. Its count for 39
// agrees with this app where 金鏡式經 does not.
//   積年: the book counts 1,937,281 at 甲子 724 AD. year + 10,153,917 (the later, more widely quoted epoch) differs
//         from it by an exact multiple of 360, so every remainder is identical.
//   The yearly cast always uses the 陽局 table; 陰局 belongs to the hour cast.
const TAIYI_PALACE_SEQUENCE = [
  { num: 1, name: 'Qian', cn: '乾' }, { num: 2, name: 'Li', cn: '离' },
  { num: 3, name: 'Gen', cn: '艮' }, { num: 4, name: 'Zhen', cn: '震' },
  { num: 6, name: 'Dui', cn: '兑' }, { num: 7, name: 'Kun', cn: '坤' },
  { num: 8, name: 'Kan', cn: '坎' }, { num: 9, name: 'Xun', cn: '巽' }
]; // Tai Yi's own palace numbers (the centre, 5, is never entered) - not the Qi Men numbering.
const TAIYI_YEAR_PHASE_LABEL = { 1: { en: 'Heaven', zh: '理天' }, 2: { en: 'Earth', zh: '理地' }, 3: { en: 'Human', zh: '理人' } };
const TAIYI_BRANCH_NAMES_EN = ['Zi','Chou','Yin','Mao','Chen','Si','Wu','Wei','Shen','You','Xu','Hai'];
const TAIYI_BRANCH_NAMES_CN = ['子','丑','寅','卯','辰','巳','午','未','申','酉','戌','亥'];
// The 16 spirits (十六神), clockwise from 子.
const TAIYI_16_DEITIES = [
  ['Zi','子','Di Zhu','地主'], ['Chou','丑','Yang De','阳德'], ['Gen','艮','He De','和德'], ['Yin','寅','Lu Shen','呂申'],
  ['Mao','卯','Gao Cong','高丛'], ['Chen','辰','Tai Yang','太阳'], ['Xun','巽','Da Jiong','大炅'], ['Si','巳','Da Shen','大神'],
  ['Wu','午','Da Wei','大威'], ['Wei','未','Tian Dao','天道'], ['Kun','坤','Da Wu','大武'], ['Shen','申','Wu De','武德'],
  ['You','酉','Tai Cu','太簇'], ['Xu','戌','Yin Zhu','阴主'], ['Qian','乾','Yin De','阴德'], ['Hai','亥','Da Yi','大义']
].map(d => ({ sector: d[0], cn: d[1], deity: d[2], deityCN: d[3] }));
// Sector (0-15) that each branch occupies, and the sector of each of the eight palaces (the "正" positions).
const TAIYI_BRANCH_SECTOR = [0, 1, 3, 4, 5, 7, 8, 9, 11, 12, 13, 15];
const TAIYI_PALACE_SECTOR = { 8: 0, 3: 2, 4: 4, 9: 6, 2: 8, 7: 10, 6: 12, 1: 14 };
const TAIYI_SECTOR_PALACE = Object.keys(TAIYI_PALACE_SECTOR).reduce((o, p) => { o[TAIYI_PALACE_SECTOR[p]] = Number(p); return o; }, {});
// 天目: from 武德 (申) forward through the 16 spirits, staying two counts at 陰德 and at 大武 - an 18-year round.
const TAIYI_HOST_EYE_ROUND = (() => { const r = []; for (let k = 0; k < 16; k++) { const s = (11 + k) % 16; r.push(s); if (s === 14 || s === 10) r.push(s); } return r; })();

// 主算／客算: walk clockwise from the eye and stop before Tai Yi's palace. A start on a palace counts that palace's
// number; a start between palaces (間神) counts 1; then each palace passed adds its number.
function computeTaiYiHostGuestCount(eyeSector, taiYiPalaceNum) {
  const start = TAIYI_SECTOR_PALACE[eyeSector];
  let total = start || 1;
  if (start === taiYiPalaceNum) return total;
  for (let i = (eyeSector + 1) % 16, n = 0; n < 16; i = (i + 1) % 16, n++) {
    const p = TAIYI_SECTOR_PALACE[i];
    if (p === undefined) continue;
    if (p === taiYiPalaceNum) break;
    total += p;
  }
  return total;
}

// 三才: 「筭中無十者無天…無五者無地…一十二十三十四十為無人」.
function classifyTaiYiHarmony(count) {
  if (typeof count !== 'number' || !isFinite(count) || count < 1) return null;
  const units = count % 10, missing = [];
  if (count < 10) missing.push(['Heaven', '天']);
  if (units >= 1 && units <= 4) missing.push(['Earth', '地']);
  if (count >= 10 && units === 0) missing.push(['Human', '人']);
  if (!missing.length) return { code: 'complete', en: 'no power missing (三才具)', zh: '三才具' };
  return { code: 'missing', en: 'lacks ' + missing.map(m => m[0]).join(' and '), zh: missing.map(m => '无' + m[1]).join('、') };
}

// 三基 (君基／臣基／民基): counted from 戌, 30, 3 and 1 years per branch (推君基／臣基／民基太乙法).
function computeTaiYiThreeFoundations(accumulatedYears) {
  const step = (cycle, years) => (10 + Math.floor(((accumulatedYears - 1) % cycle) / years)) % 12;
  const mk = idx => ({ branchIdx: idx, name: TAIYI_BRANCH_NAMES_EN[idx], cn: TAIYI_BRANCH_NAMES_CN[idx] });
  return { junJi: mk(step(360, 30)), chenJi: mk(step(36, 3)), minJi: mk(step(12, 1)) };
}

// The book's conditions between Tai Yi, the two eyes and the four generals (推掩／擊／迫／囚／關／格／對法).
const TAIYI_CONDITIONS = {
  yan: { cn: '掩', en: 'Cover (掩): the Guest Eye stands on Tai Yi\'s own palace - read as overreach against the one in authority.', zh: '掩：始击临太乙宫，主纲纪失序、下凌上。' },
  ji: { cn: '击', en: 'Strike (击): the Guest Eye is next to Tai Yi - read as pressure from below or from rivals.', zh: '击：客目在太乙前后一辰或一宫，主臣凌君、卑凌尊。' },
  qiu: { cn: '囚', en: 'Confinement (囚): the Host Eye or a general shares Tai Yi\'s palace - read as constraint and struggle for control.', zh: '囚：文昌或主客大小将与太乙同宫，主篡戮拘制。' },
  ge: { cn: '格', en: 'Obstruction (格): the Guest Eye or a guest general stands opposite Tai Yi - read as plans being blocked or overturned.', zh: '格：客目或客将与太乙对宫，主政事格易阻隔。' },
  dui: { cn: '对', en: 'Opposition (对): the Host Eye stands opposite Tai Yi - read as divided loyalty.', zh: '对：文昌与太乙冲对，主下臣懷二心。' },
  po: { cn: '迫', en: 'Crowding (迫): the Host Eye or a general is next to Tai Yi - read as milder, slower pressure.', zh: '迫：文昌或主客将在太乙左右，主逼迫。' },
  guan: { cn: '关', en: 'Lock (关): a host and a guest general share one palace - read as two sides checking each other.', zh: '关：主客大小将同宫，主将相忌憚、不及于君。' }
};
function taiYiConditions(taiYiPalace, hostEye, guestEye, hostGeneral, guestGeneral) {
  const t = TAIYI_PALACE_SECTOR[taiYiPalace];
  const gap = s => { const d = ((s - t) % 16 + 16) % 16; return Math.min(d, 16 - d); }; // 0 same, 8 opposite
  const sectorOf = g => TAIYI_PALACE_SECTOR[g.num]; // a general in the centre has no sector
  const gaps = gen => [gen.primary, gen.vice].map(sectorOf).filter(x => x !== undefined).map(gap);
  const hostGaps = gaps(hostGeneral), guestGaps = gaps(guestGeneral);
  const all = hostGaps.concat(guestGaps);
  const found = [];
  const has = (k, cond) => { if (cond) found.push(Object.assign({ key: k }, TAIYI_CONDITIONS[k])); };
  has('yan', gap(guestEye) === 0);
  has('ji', gap(guestEye) === 1 || gap(guestEye) === 2);
  has('qiu', gap(hostEye) === 0 || all.includes(0));
  has('ge', gap(guestEye) === 8 || guestGaps.includes(8));
  has('dui', gap(hostEye) === 8);
  has('po', gap(hostEye) === 1 || gap(hostEye) === 2 || all.includes(2));
  has('guan', [hostGeneral.primary, hostGeneral.vice].some(h => h.num !== 5 && (h.num === guestGeneral.primary.num || h.num === guestGeneral.vice.num)));
  return found;
}
// The book names the conditions a year forms; it gives no overall score, so none is made up here.
function taiYiVerdict(conditions) {
  if (!conditions.length) return { themeEN: 'No condition (掩击囚格对迫关) is formed.', themeZH: '掩击囚格对迫关皆不成。' };
  return { themeEN: `Conditions formed: ${conditions.map(c => c.en.split(':')[0]).join(', ')}.`, themeZH: `成格：${conditions.map(c => c.cn).join('、')}。` };
}

function computeTaiYiYearlyCast(gregorianYear) {
  const accumulatedYears = gregorianYear + 10153917;
  const cycle = n => (accumulatedYears % n) || n;
  const r72 = cycle(72), r24 = cycle(24);
  const bureauNumber = r72;
  // 太乙: 3 years a palace, always forward from palace 1 (命起一宮順行八宮不遊中五).
  const palaceOffset = Math.floor((r24 - 1) / 3), yearInPalace = ((r24 - 1) % 3) + 1;
  const palace = TAIYI_PALACE_SEQUENCE[palaceOffset];
  const phase = TAIYI_YEAR_PHASE_LABEL[yearInPalace];
  // 計神: from 寅 in a 子 year, moving backwards one branch a year.
  const jiIdx = (2 - mod(gregorianYear - 4, 12) + 12) % 12;
  const jiShen = { branchIdx: jiIdx, name: TAIYI_BRANCH_NAMES_EN[jiIdx], cn: TAIYI_BRANCH_NAMES_CN[jiIdx], sectorIdx: TAIYI_BRANCH_SECTOR[jiIdx] };
  // 天目 (主目 / 文昌), then 始擊 (客目): carry 計神 round to 和德 (艮) and move 文昌 by the same distance.
  const hostEye = TAIYI_HOST_EYE_ROUND[(r72 - 1) % 18];
  const guestEye = (hostEye + 2 - jiShen.sectorIdx + 16) % 16;
  const wenChang = { sectorIdx: hostEye, sector: TAIYI_16_DEITIES[hostEye] };
  const shiJi = { sectorIdx: guestEye, sector: TAIYI_16_DEITIES[guestEye] };
  const hostCount = computeTaiYiHostGuestCount(hostEye, palace.num);
  const guestCount = computeTaiYiHostGuestCount(guestEye, palace.num);
  const hostGeneral = computeTaiYiGeneral(hostCount), guestGeneral = computeTaiYiGeneral(guestCount);
  const conditions = taiYiConditions(palace.num, hostEye, guestEye, hostGeneral, guestGeneral);
  return {
    gregorianYear, accumulatedYears, bureauNumber, remainder72: r72,
    palace, palaceOffset, yearInPalace, phase, remainder24: r24,
    jiShen, // 卷五 counts from its own epoch, stated just above its three rules: 上元甲寅 to 开元十二年甲子 (724) = 285011.
    threeFoundations: computeTaiYiThreeFoundations(gregorianYear - 724 + 285011),
    wenChang, shiJi, hostCount, guestCount,
    hostHarmony: classifyTaiYiHarmony(hostCount), guestHarmony: classifyTaiYiHarmony(guestCount),
    hostGeneral, guestGeneral, conditions, verdict: taiYiVerdict(conditions)
  };
}

// Palace name lookup INCLUDING Center (5) - unlike TAIYI_PALACE_SEQUENCE (which Tai Yi's own
// orbit never enters), the Primary/Vice Generals CAN and do land in the Center, per the user's
// explicit note, so this is a separate, deliberately wider lookup used only for the Generals.
const TAIYI_PALACE_NAMES_WITH_CENTER = {
  1: { num: 1, name: 'Qian', cn: '乾' }, 2: { num: 2, name: 'Li', cn: '离' },
  3: { num: 3, name: 'Gen', cn: '艮' }, 4: { num: 4, name: 'Zhen', cn: '震' },
  5: { num: 5, name: 'Center', cn: '中' },
  6: { num: 6, name: 'Dui', cn: '兑' }, 7: { num: 7, name: 'Kun', cn: '坤' },
  8: { num: 8, name: 'Kan', cn: '坎' }, 9: { num: 9, name: 'Xun', cn: '巽' }
};

// Primary General (大将/Da Jiang) and Vice General (参将/Can Jiang), per user-supplied formula:
//   Primary Palace = Count MOD 10 (the "Earth"/units digit), EXCEPT when the count is an exact
//     multiple of 10 (units digit is 0, "No Heaven"/无天) - then Primary Palace = Count MOD 9
//     instead (which conveniently reproduces the tens digit itself for 10/20/30/40).
//   Vice Palace = (Primary Palace x 3) MOD 10.
// A Primary landing on Center (5) always sends the Vice to Center too (5x3=15 -> 5), which the
// user's own note calls "besieged" (入中) - lacking geographic maneuverability.
function computeTaiYiGeneral(count) {
  if (typeof count !== 'number' || !isFinite(count) || count < 1) return null;
  const units = count % 10;
  const primaryNum = units === 0 ? (count % 9) : units;
  const viceNum = (primaryNum * 3) % 10;
  const primary = TAIYI_PALACE_NAMES_WITH_CENTER[primaryNum] || { num: primaryNum, name: '?', cn: '?' };
  const vice = TAIYI_PALACE_NAMES_WITH_CENTER[viceNum] || { num: viceNum, name: '?', cn: '?' };
  return {
    primary, vice,
    besieged: primaryNum === 5, // 入中 - both Primary and Vice fall in the Center
    usedZeroException: units === 0
  };
}

// Chinese names are read by the Five Grids below; English names by Cheiro's method (computeCheiroName).
// Western name numerology (Expression, Soul Urge, Personality) below uses the Pythagorean letter values.
const PYTHAGOREAN_LETTER_VALUES = { A:1,J:1,S:1, B:2,K:2,T:2, C:3,L:3,U:3, D:4,M:4,V:4, E:5,N:5,W:5, F:6,O:6,X:6, G:7,P:7,Y:7, H:8,Q:8,Z:8, I:9,R:9 };
function getLetterValues(str) { return [...(str || '').toUpperCase().replace(/[^A-Z]/g, '')].map(ch => PYTHAGOREAN_LETTER_VALUES[ch] || 1); }

// ENHANCEMENT (this round): genuine Western Name Numerology (Expression/Destiny, Soul Urge, and
// Personality Numbers) - a real system BUILT for alphabetic names, unlike the Five Grids substitution
// above (which borrows a Chinese-calligraphy-specific system with no basis for English letters, as
// its own honesty note already states). Reuses the SAME Pythagorean letter-value table already in
// this file, since Expression/Soul Urge/Personality are simply different LETTER SUBSETS of that same
// table (all letters / vowels only / consonants only respectively) - confirmed identically across
// 6+ independent numerology sources during research for this feature.
//
// SYSTEM CHOICE: Pythagorean was used rather than the competing Chaldean system, since Chaldean uses
// entirely different (sound-based) letter values with no letter mapped to 9, and sources disagree on
// which is more "accurate" for names - there is no single settled answer. Pythagorean is used here as
// the more standard, widely-cited default; this is a real choice between two legitimate traditions,
// not a hidden one, and is stated in the rendered output.
//
// SCOPE: implements the three most commonly-cited core numbers (Expression, Soul Urge, Personality).
// Does NOT implement the Maturity Number (Life Path + Expression, relevant from roughly age 35-40) -
// less universally cited across sources than the core three, and treated as a further refinement
// rather than part of the baseline system.
// Y is treated as a consonant only (not the more advanced "sometimes a vowel" rule some sources use
// when Y functions as the only vowel sound in a syllable) - stated as a scope limit, not glossed over.
const VOWEL_LETTERS = ['A','E','I','O','U'];
function computeWesternNameNumerology(fullName) {
  const letters = [...(fullName || '').toUpperCase().replace(/[^A-Z]/g, '')];
  if (!letters.length) return null;
  const vowels = letters.filter(ch => VOWEL_LETTERS.includes(ch));
  const consonants = letters.filter(ch => !VOWEL_LETTERS.includes(ch));
  const sumValues = (arr) => arr.reduce((sum, ch) => sum + (PYTHAGOREAN_LETTER_VALUES[ch] || 0), 0);
  const expressionRaw = sumValues(letters);
  const soulUrgeRaw = sumValues(vowels);
  const personalityRaw = sumValues(consonants);
  return {
    expression: reduceNum(expressionRaw), expressionIsMaster: [11,22,33].includes(reduceNum(expressionRaw)),
    soulUrge: soulUrgeRaw > 0 ? reduceNum(soulUrgeRaw) : null, soulUrgeIsMaster: soulUrgeRaw > 0 && [11,22,33].includes(reduceNum(soulUrgeRaw)),
    personality: personalityRaw > 0 ? reduceNum(personalityRaw) : null, personalityIsMaster: personalityRaw > 0 && [11,22,33].includes(reduceNum(personalityRaw))
  };
}

// English names by Cheiro's method (Cheiro, "Cheiro's Book of Numbers", 1926;
// archive.org/details/cheirosbookofnumbers): the Chaldean letter values; each word reduced to a single digit and the
// digits added to give the name's "compound" number (10-52), whose meaning Cheiro lists; and the single digit compared
// with the birth number (day of the month). The meanings below are summaries of Cheiro's text. It gives a verdict, not
// a score, and has no link to BaZi elements.
const CHALDEAN_VALUES = { A:1,I:1,J:1,Q:1,Y:1, B:2,K:2,R:2, C:3,G:3,L:3,S:3, D:4,M:4,T:4, E:5,H:5,N:5,X:5, U:6,V:6,W:6, O:7,Z:7, F:8,P:8 };
// [verdict: 1 fortunate, -1 unfortunate, 0 mixed, English, Chinese]
const CHEIRO_COMPOUND = {
  10: [1,"the Wheel of Fortune - honour, faith and self-confidence; plans are likely to be carried out","命运之轮——荣誉、信念与自信，所谋易成"],
  11: [-1,"a warning of hidden dangers, trial and treachery from others","警示暗藏危机、考验与他人背信"],
  12: [-1,"suffering and anxiety of mind; being sacrificed to the plans of others","心神忧苦，易为他人计谋所牺牲"],
  13: [0,"change of plans and place; power that destroys if wrongly used","计划与居处多变；权力用之不当则招毁"],
  14: [0,"movement and dealings with people; good for money and change, with risk attached","变动与往来；利财利变，但带风险"],
  15: [0,"magic, eloquence and magnetism; fortunate for obtaining money, gifts and favours","口才与吸引力；利于得财、得赠与助力"],
  16: [-1,"the Shattered Citadel - a warning of accidents and defeated plans","倾覆之塔——警示意外与计划受挫"],
  17: [1,"the Star of the Magi - rising above trials; peace and love","贤者之星——超越困境，和平与仁爱"],
  18: [-1,"bitter quarrels, treachery and deception, danger from the elements","激烈争执、欺诈背信，防水火风雨之险"],
  19: [1,"the Sun - happiness, success, esteem and honour","太阳——喜乐、成功、受人敬重"],
  20: [0,"the Awakening - a call to duty; doubtful for worldly success","觉醒——使命召唤；世俗成就难定"],
  21: [1,"the Crown of the Magi - advancement and victory after a long fight","贤者之冠——久经磨炼而后胜利、晋升"],
  22: [-1,"illusion and false judgement; awakening only when in danger","幻想与误判，临危方醒"],
  23: [1,"the Royal Star of the Lion - success, help from superiors, protection","狮子王星——成功、得上级扶助与庇护"],
  24: [1,"assistance of people of rank; gain through affection","得贵人之助；因情缘得益"],
  25: [0,"strength gained through experience; success after early trials","经历练而得力；先苦后成"],
  26: [-1,"grave warnings - losses through association with others, bad advice or speculation","严重警示——因合伙、劝言或投机而受损"],
  27: [1,"the Sceptre - authority, power and reward from a creative mind","权杖——权威，才思得报"],
  28: [-1,"great promise likely to be lost through trust in others, competition or law","前景虽好，易因轻信、竞争或诉讼而失"],
  29: [-1,"uncertainty, deception, unreliable friends and unexpected dangers","多疑难定、受欺、友不可靠、意外之险"],
  30: [0,"thought and mental superiority; neither fortunate nor unfortunate","深思与才智；非吉非凶"],
  31: [-1,"self-contained and isolated; not fortunate for worldly matters","孤独自守；于世俗事务不利"],
  32: [1,"a magical number of combinations of people - fortunate if one holds to one's own judgement","众缘和合之数——坚持己见则吉"],
  37: [1,"good and fortunate friendships and partnerships","友情与合伙皆吉"],
  43: [-1,"revolution, upheaval, strife and failure","变乱、冲突与失败"],
  51: [0,"the warrior - sudden advancement, together with enemies and danger","武士——骤然晋升，但树敌招险"],
};
// Numbers Cheiro says carry the same meaning as an earlier one.
const CHEIRO_SAME_AS = {"33":24,"34":25,"35":26,"36":27,"38":29,"39":30,"40":31,"41":32,"42":24,"44":26,"45":27,"46":37,"47":29,"48":30,"49":31,"50":32,"52":43};
const CHEIRO_SINGLE_VERDICT_EN = { 1: 'fortunate', 0: 'mixed', '-1': 'unfortunate' };
const CHEIRO_SINGLE_VERDICT_ZH = { 1: '吉', 0: '吉凶参半', '-1': '凶' };
function cheiroDigit(n) { while (n > 9) n = String(n).split('').reduce((t, d) => t + Number(d), 0); return n; }
// Birth and name numbers agree when equal, or within Cheiro's sympathetic series 1-2-4-7 or 3-6-9. A 4 against an 8
// (either way) is the pairing he advises changing.
function cheiroHarmony(nameNum, birthNum) {
  if (nameNum === birthNum) return 'same';
  if ([4, 8].includes(nameNum) && [4, 8].includes(birthNum)) return 'clash';
  if ([[1, 2, 4, 7], [3, 6, 9]].some((g) => g.includes(nameNum) && g.includes(birthNum))) return 'series';
  return 'none';
}
function computeCheiroName(firstName, lastName, birthdate) {
  const words = `${firstName || ''} ${lastName || ''}`.toUpperCase().split(/[^A-Z]+/).filter(Boolean);
  if (!words.length) return null;
  const parts = words.map((word) => {
    const total = [...word].reduce((t, ch) => t + CHALDEAN_VALUES[ch], 0);
    return { word, total, digit: cheiroDigit(total) };
  });
  let compound = parts.length === 1 ? parts[0].total : parts.reduce((t, p) => t + p.digit, 0);
  while (compound > 52) compound = String(compound).split('').reduce((t, d) => t + Number(d), 0);
  const number = cheiroDigit(compound);
  const entry = compound >= 10 ? CHEIRO_COMPOUND[CHEIRO_SAME_AS[compound] || compound] : null;
  const day = Number(String(birthdate || '').split('-')[2]) || null;
  const birthNumber = day ? cheiroDigit(day) : null;
  return {
    parts, compound, number, verdict: entry ? entry[0] : null,
    meaning: entry ? { en: entry[1], zh: entry[2] } : null,
    birthNumber, harmony: birthNumber ? cheiroHarmony(number, birthNumber) : null
  };
}
function getKua(yy, isMale) { let sum = [...String(yy)].reduce((a, b) => a + +b, 0); while (sum > 9) sum = [...String(sum)].reduce((a, b) => a + +b, 0); let kua = isMale ? 11 - sum : 4 + sum; while (kua > 9) kua -= 9; if (kua === 5) kua = isMale ? 2 : 8; return kua; }

// ============================================================================
// REAL PLANETARY POSITION ENGINE (this round - replaces the numerological-seed
// "Yearly Theme" placeholder with genuine astronomical transit calculations).
//
// Implements the van Flandern & Pulkkinen (1979) low-precision planetary position
// formulae, as documented and popularised by Paul Schlyter (stjarnhimlen.se) - a
// widely-used, standard reference for exactly this kind of calculation. Accuracy
// is approximately 1 arc-minute for the Sun and inner planets, about 1 arc-minute
// for the outer planets (with the Jupiter/Saturn/Uranus mutual perturbation terms
// included), which is far more than sufficient for identifying which zodiac sign
// or aspect a slow-moving outer planet occupies - the actual use here.
//
// VERIFICATION: every stage of this pipeline was checked against the reference's
// own fully-worked numerical example (19 April 1990, 0h UT) before being trusted:
// day-number computation, the Sun's position (w, M, E, longitude, distance all
// matched to the source's own precision), each planet's orbital elements, the
// Kepler-equation solver, unperturbed heliocentric longitude for Mercury/Jupiter/
// Saturn/Uranus/Neptune (all matched), the Jupiter-Saturn-Uranus mutual
// perturbation corrections (matched to within 0.0001 degrees), and the
// heliocentric-to-geocentric conversion (verified via the source's own
// intermediate rectangular x/y/z coordinates for Mercury, which matched to 6
// decimal places). Pluto's curve-fit formula was transcribed directly from the
// source but has no worked example to check against in this reference - treated
// as slightly lower-confidence than the other bodies, consistent with the
// source's own note that "no analytical theory has ever been constructed" for
// Pluto and this is a fit to numerical integration, valid ~1800-2100.
//
// SCOPE: computes TRANSITING (current) positions for the Sun, and the slow outer
// planets Jupiter, Saturn, Uranus, Neptune, and Pluto - the bodies conventionally
// used for stable "yearly" astrological themes, since Mercury/Venus/Mars/Moon
// move too fast to represent a coherent yearly period. The NATAL reference point
// used for aspects is the person's natal Sun position (also computed for real,
// from their actual birth date/time/location).
//
// UPDATE (requested directly: "There should be 12 houses to plot out" -> user then explicitly chose
// "Real Ascendant-based houses (Placidus/Equal from true Ascendant)" over a no-new-data shortcut): a
// full natal chart (Moon sign, other natal planets, AND now the Ascendant/houses) IS computed - see
// computeFullNatalChart and computeAscendant/computeEqualHouseCusps further below. The Ascendant genuinely
// does need precise sidereal time (computed here via GMST0/RAMC, from a REAL UTC birth moment - see
// computeRealBirthUTCMoment, deliberately NOT the true-solar-time birthMomentUTC used elsewhere in this
// file) and geographic latitude (now collected as an optional `birthLatitude` field per profile - see
// autoPopulateLonTz/readLatitude in app.js). For any profile without a latitude on file (older profiles
// saved before this field existed, or one where a country/city was never (re)selected), the Ascendant/
// houses are honestly reported as unavailable rather than guessed at.
function astroDayNumber(y, m, dd, ut) {
  // Valid March 1900 to February 2100 - covers every realistic birth date and
  // transit date this app would compute (living people and near-future years).
  let d = 367*y - Math.floor(7 * ( y + Math.floor((m+9)/12) ) / 4) + Math.floor(275*m/9) + dd - 730530;
  return d + (ut || 0) / 24.0;
}
function astroSind(x) { return Math.sin(x * Math.PI / 180); }
function astroCosd(x) { return Math.cos(x * Math.PI / 180); }
function astroAtan2d(y, x) { return Math.atan2(y, x) * 180 / Math.PI; }
function astroRev(x) { return x - Math.floor(x / 360) * 360; }
function astroTand(x) { return Math.tan(x * Math.PI / 180); }
function computeSunEclipticPosition(d) {
  const w = 282.9404 + 4.70935E-5 * d;
  const e = 0.016709 - 1.151E-9 * d;
  const M = astroRev(356.0470 + 0.9856002585 * d);
  const E = M + (180/Math.PI) * e * astroSind(M) * (1.0 + e * astroCosd(M));
  const x = astroCosd(E) - e;
  const y = Math.sqrt(1 - e*e) * astroSind(E);
  const r = Math.sqrt(x*x + y*y);
  const v = astroAtan2d(y, x);
  return { lon: astroRev(v + w), r };
}
const PLANET_ORBITAL_ELEMENTS = {
  jupiter: d => ({ N: 100.4542+2.76854E-5*d, i: 1.3030-1.557E-7*d, w: 273.8777+1.64505E-5*d, a: 5.20256, e: 0.048498+4.469E-9*d, M: astroRev(19.8950+0.0830853001*d) }),
  saturn: d => ({ N: 113.6634+2.38980E-5*d, i: 2.4886-1.081E-7*d, w: 339.3939+2.97661E-5*d, a: 9.55475, e: 0.055546-9.499E-9*d, M: astroRev(316.9670+0.0334442282*d) }),
  uranus: d => ({ N: 74.0005+1.3978E-5*d, i: 0.7733+1.9E-8*d, w: 96.6612+3.0565E-5*d, a: 19.18171-1.55E-8*d, e: 0.047318+7.45E-9*d, M: astroRev(142.5905+0.011725806*d) }),
  neptune: d => ({ N: 131.7806+3.0173E-5*d, i: 1.7700-2.55E-7*d, w: 272.8461-6.027E-6*d, a: 30.05826+3.313E-8*d, e: 0.008606+2.15E-9*d, M: astroRev(260.2471+0.005995147*d) })
};
function solveKeplerEquation(M, e) {
  let E0 = M + (180/Math.PI) * e * astroSind(M) * (1.0 + e*astroCosd(M));
  for (let iter = 0; iter < 10; iter++) {
    const E1 = E0 - (E0 - (180/Math.PI)*e*astroSind(E0) - M) / (1 - e*astroCosd(E0));
    if (Math.abs(E1 - E0) < 0.0000001) { E0 = E1; break; }
    E0 = E1;
  }
  return E0;
}
function computeHeliocentricPosition(elems) {
  const { N, i, w, a, e, M } = elems;
  const E = solveKeplerEquation(M, e);
  const xv = a * (astroCosd(E) - e);
  const yv = a * (Math.sqrt(1-e*e) * astroSind(E));
  const v = astroAtan2d(yv, xv);
  const r = Math.sqrt(xv*xv + yv*yv);
  const xh = r*(astroCosd(N)*astroCosd(v+w) - astroSind(N)*astroSind(v+w)*astroCosd(i));
  const yh = r*(astroSind(N)*astroCosd(v+w) + astroCosd(N)*astroSind(v+w)*astroCosd(i));
  const zh = r*(astroSind(v+w)*astroSind(i));
  return { lon: astroRev(astroAtan2d(yh, xh)), lat: astroAtan2d(zh, Math.sqrt(xh*xh+yh*yh)), r };
}
function applyOuterPlanetPerturbations(planetName, lon, lat, Mj, Ms, Mu) {
  if (planetName === 'jupiter') {
    lon += -0.332*astroSind(2*Mj-5*Ms-67.6) - 0.056*astroSind(2*Mj-2*Ms+21) + 0.042*astroSind(3*Mj-5*Ms+21)
         - 0.036*astroSind(Mj-2*Ms) + 0.022*astroCosd(Mj-Ms) + 0.023*astroSind(2*Mj-3*Ms+52) - 0.016*astroSind(Mj-5*Ms-69);
  } else if (planetName === 'saturn') {
    lon += 0.812*astroSind(2*Mj-5*Ms-67.6) - 0.229*astroCosd(2*Mj-4*Ms-2) + 0.119*astroSind(Mj-2*Ms-3)
         + 0.046*astroSind(2*Mj-6*Ms-69) + 0.014*astroSind(Mj-3*Ms+32);
    lat += -0.020*astroCosd(2*Mj-4*Ms-2) + 0.018*astroSind(2*Mj-6*Ms-49);
  } else if (planetName === 'uranus') {
    lon += 0.040*astroSind(Ms-2*Mu+6) + 0.035*astroSind(Ms-3*Mu+33) - 0.015*astroSind(Mj-Mu+20);
  }
  return { lon: astroRev(lon), lat };
}
function computePlutoPosition(d) {
  const S = 50.03 + 0.033459652*d, P = 238.95 + 0.003968789*d;
  const lon = astroRev(238.9508 + 0.00400703*d
    - 19.799*astroSind(P) + 19.848*astroCosd(P) + 0.897*astroSind(2*P) - 4.956*astroCosd(2*P)
    + 0.610*astroSind(3*P) + 1.211*astroCosd(3*P) - 0.341*astroSind(4*P) - 0.190*astroCosd(4*P)
    + 0.128*astroSind(5*P) - 0.034*astroCosd(5*P) - 0.038*astroSind(6*P) + 0.031*astroCosd(6*P)
    + 0.020*astroSind(S-P) - 0.010*astroCosd(S-P));
  const r = 40.72 + 6.68*astroSind(P) + 6.90*astroCosd(P) - 1.18*astroSind(2*P) - 0.03*astroCosd(2*P) + 0.15*astroSind(3*P) - 0.14*astroCosd(3*P);
  return { lon, lat: 0, r }; // latitude omitted - not needed for longitude-based aspect calculation
}
function heliocentricToGeocentricLongitude(helioLon, helioLat, helioR, sunLon, sunR) {
  const xh = helioR*astroCosd(helioLon)*astroCosd(helioLat);
  const yh = helioR*astroSind(helioLon)*astroCosd(helioLat);
  const xs = sunR*astroCosd(sunLon), ys = sunR*astroSind(sunLon);
  return astroRev(astroAtan2d(yh+ys, xh+xs));
}
// Computes the CURRENT geocentric ecliptic longitude of the Sun and each of the
// 5 outer planets, for any given calendar date/time (UTC).
function computeTransitingPositions(y, m, dd, ut) {
  const d = astroDayNumber(y, m, dd, ut);
  const sun = computeSunEclipticPosition(d);
  const Mj = PLANET_ORBITAL_ELEMENTS.jupiter(d).M, Ms = PLANET_ORBITAL_ELEMENTS.saturn(d).M, Mu = PLANET_ORBITAL_ELEMENTS.uranus(d).M;
  const positions = { sun: sun.lon };
  ['jupiter','saturn','uranus','neptune'].forEach(name => {
    const helio = computeHeliocentricPosition(PLANET_ORBITAL_ELEMENTS[name](d));
    const pert = ['jupiter','saturn','uranus'].includes(name) ? applyOuterPlanetPerturbations(name, helio.lon, helio.lat, Mj, Ms, Mu) : helio;
    positions[name] = heliocentricToGeocentricLongitude(pert.lon, pert.lat, helio.r, sun.lon, sun.r);
  });
  const pluto = computePlutoPosition(d);
  positions.pluto = heliocentricToGeocentricLongitude(pluto.lon, pluto.lat, pluto.r, sun.lon, sun.r);
  return positions;
}
// Standard major aspects and their conventional orbs (tolerance) - a specific,
// commonly-used choice (moderate orbs suitable for slow outer-planet transits to
// a natal point), not the only convention in use among astrologers; disclosed as
// such in the rendered output rather than presented as an unambiguous standard.
const MAJOR_ASPECTS = [
  { name: 'Conjunction', nameZh: '合相', angle: 0, orb: 8 },
  { name: 'Sextile', nameZh: '六分相', angle: 60, orb: 4 },
  { name: 'Square', nameZh: '四分相', angle: 90, orb: 6 },
  { name: 'Trine', nameZh: '三分相', angle: 120, orb: 6 },
  { name: 'Opposition', nameZh: '对分相', angle: 180, orb: 8 }
];
function findAspect(lon1, lon2) {
  let diff = Math.abs(astroRev(lon1 - lon2));
  if (diff > 180) diff = 360 - diff;
  for (const asp of MAJOR_ASPECTS) {
    if (Math.abs(diff - asp.angle) <= asp.orb) return { ...asp, exactDiff: diff, orbUsed: Math.abs(diff - asp.angle) };
  }
  return null;
}
function computeNatalSunLongitude(birthMomentUTC) {
  const d = astroDayNumber(birthMomentUTC.getUTCFullYear(), birthMomentUTC.getUTCMonth() + 1, birthMomentUTC.getUTCDate(),
    birthMomentUTC.getUTCHours() + birthMomentUTC.getUTCMinutes() / 60);
  return computeSunEclipticPosition(d).lon;
}
// The 12 zodiac signs in ecliptic-longitude order, each occupying an exact 30-degree slice starting
// at 0=Aries - the same convention astroSind/astroRev's 0-360 range already uses throughout this file.
const ZODIAC_SIGN_ORDER = ['Aries','Taurus','Gemini','Cancer','Leo','Virgo','Libra','Scorpio','Sagittarius','Capricorn','Aquarius','Pisces'];
function zodiacSignForLongitude(lon) {
  const idx = Math.floor(astroRev(lon) / 30) % 12;
  const key = ZODIAC_SIGN_ORDER[idx];
  return ASTRO_SIGNS_DETAILS[key] || { en: key, zh: key };
}
// ENHANCEMENT (requested directly: "continue with the western astrology chart" - real additional chart
// information beyond the single natal Sun-position marker): computeTransitingPositions already
// computes a real geocentric ecliptic longitude for the Sun and the 5 outer planets (Jupiter, Saturn,
// Uranus, Neptune, Pluto) for ANY given date/time - it was only ever being called with TODAY's date
// for the yearly transit forecast. Calling it with the person's own birth date/time instead gives their
// real NATAL positions for those same 5 planets, using the exact same verified math, with no new
// orbital-mechanics code needed. Mercury/Venus/Mars/Moon and the Ascendant remain out of scope (see the
// honesty note above computeTransitingPositions) - those move too fast for this app's daily-snapshot
// approach, and the Ascendant specifically needs precise sidereal time and geographic latitude, neither
// of which this app currently tracks.
function computeNatalOuterPlanetPositions(birthMomentUTC) {
  const y = birthMomentUTC.getUTCFullYear(), m = birthMomentUTC.getUTCMonth() + 1, dd = birthMomentUTC.getUTCDate();
  const ut = birthMomentUTC.getUTCHours() + birthMomentUTC.getUTCMinutes() / 60;
  const positions = computeTransitingPositions(y, m, dd, ut);
  const result = {};
  ['jupiter', 'saturn', 'uranus', 'neptune', 'pluto'].forEach(planet => {
    const lon = positions[planet];
    result[planet] = { lon, sign: zodiacSignForLongitude(lon) };
  });
  return result;
}
const OUTER_PLANET_INFO = {
  jupiter: { en: 'Jupiter', zh: '木星', themeEN: 'growth, opportunity, and expansion', themeZH: '成长、机会与扩展' },
  saturn: { en: 'Saturn', zh: '土星', themeEN: 'structure, responsibility, and long-term discipline', themeZH: '结构、责任与长期自律' },
  uranus: { en: 'Uranus', zh: '天王星', themeEN: 'sudden change, disruption, and innovation', themeZH: '突发变化、颠覆与创新' },
  neptune: { en: 'Neptune', zh: '海王星', themeEN: 'intuition, dissolution of boundaries, and idealism', themeZH: '直觉、界限消融与理想主义' },
  pluto: { en: 'Pluto', zh: '冥王星', themeEN: 'transformation, power dynamics, and deep change', themeZH: '转化、权力动态与深层变革' }
};
// Computes a REAL yearly transit report for a given year: current geocentric positions of the 5
// outer planets (evaluated at a representative mid-year moment, since these move slowly enough that
// a single yearly snapshot is a reasonable representative point), checked for genuine major aspects
// to the person's actual natal Sun longitude. Reports plainly when NO aspect is found within orb for
// a given planet, rather than forcing a result - most planet/year combinations will show no aspect,
// since exact aspects are relatively rare events, and that absence is itself accurate information.
function computeYearlyTransitReport(natalSunLon, year) {
  const positions = computeTransitingPositions(year, 7, 1, 0); // July 1 as representative mid-year snapshot
  const aspects = [];
  ['jupiter', 'saturn', 'uranus', 'neptune', 'pluto'].forEach(planet => {
    const aspect = findAspect(positions[planet], natalSunLon);
    if (aspect) aspects.push({ planet, ...aspect });
  });
  return { year, positions, aspects };
}

function getAstrologySign(mm, dd) {
  if ((mm === 1 && dd >= 20) || (mm === 2 && dd <= 18)) return ASTRO_SIGNS_DETAILS['Aquarius'];
  if ((mm === 2 && dd >= 19) || (mm === 3 && dd <= 20)) return ASTRO_SIGNS_DETAILS['Pisces'];
  if ((mm === 3 && dd >= 21) || (mm === 4 && dd <= 19)) return ASTRO_SIGNS_DETAILS['Aries'];
  if ((mm === 4 && dd >= 20) || (mm === 5 && dd <= 20)) return ASTRO_SIGNS_DETAILS['Taurus'];
  if ((mm === 5 && dd >= 21) || (mm === 6 && dd <= 20)) return ASTRO_SIGNS_DETAILS['Gemini'];
  if ((mm === 6 && dd >= 21) || (mm === 7 && dd <= 22)) return ASTRO_SIGNS_DETAILS['Cancer'];
  if ((mm === 7 && dd >= 23) || (mm === 8 && dd <= 22)) return ASTRO_SIGNS_DETAILS['Leo'];
  if ((mm === 8 && dd >= 23) || (mm === 9 && dd <= 22)) return ASTRO_SIGNS_DETAILS['Virgo'];
  if ((mm === 9 && dd >= 23) || (mm === 10 && dd <= 22)) return ASTRO_SIGNS_DETAILS['Libra'];
  if ((mm === 10 && dd >= 23) || (mm === 11 && dd <= 21)) return ASTRO_SIGNS_DETAILS['Scorpio'];
  if ((mm === 11 && dd >= 22) || (mm === 12 && dd <= 21)) return ASTRO_SIGNS_DETAILS['Sagittarius'];
  return ASTRO_SIGNS_DETAILS['Capricorn'];
}

// ============================================================
// SIX CLASH / SIX HARMONY branch relationship tables (used by Ze Ri and Compatibility)
// Branch order matches `branches`: Rat0,Ox1,Tiger2,Rabbit3,Dragon4,Snake5,Horse6,Goat7,Monkey8,Rooster9,Dog10,Pig11
// ============================================================
const SIX_CLASH = {0:6,1:7,2:8,3:9,4:10,5:11,6:0,7:1,8:2,9:3,10:4,11:5};
const SIX_HARMONY = {0:1,1:0,2:11,11:2,3:10,10:3,4:9,9:4,5:8,8:5,6:7,7:6};

// ENHANCEMENT 4 FIX: 7-tier Da Yun cycle rating (Extremely Good..Extremely Bad). This is a SIMPLIFIED
// heuristic, not full "Useful God" (用神) analysis - a rigorous rating requires determining whether the
// Day Master is chart-strong or chart-weak (a whole separate BaZi sub-discipline), which changes whether
// an "outflow" element like Wealth or Officer is actually helpful or harmful for a given person. This
// heuristic instead uses the widely-cited simplification that Resource/Peer elements (support the Day
// Master) skew favourable and Officer/Pressure elements skew more mixed, plus the Da Yun branch's Six
// Clash/Harmony against the natal Day Branch (a traditionally strong, chart-independent signal).
const DAYUN_TIER_LABELS = [
  { min: 5, en: 'Extremely Good', zh: '极好', abbr: 'EG', abbrZh: '极好', color: '#1b5e20' },
  { min: 3, en: 'Very Good', zh: '很好', abbr: 'VG', abbrZh: '很好', color: '#2e7d32' },
  { min: 1, en: 'Good', zh: '好', abbr: 'G', abbrZh: '好', color: '#66bb6a' },
  { min: 0, en: 'Neutral', zh: '平和', abbr: 'N', abbrZh: '平和', color: '#9e9e9e' },
  { min: -2, en: 'Bad', zh: '差', abbr: 'B', abbrZh: '差', color: '#ef6c00' },
  { min: -4, en: 'Very Bad', zh: '很差', abbr: 'VB', abbrZh: '很差', color: '#d84315' },
  { min: -Infinity, en: 'Extremely Bad', zh: '极差', abbr: 'EB', abbrZh: '极差', color: '#b71c1c' }
];
// One verdict for luck cycles, years and months. The Useful God (用神) decides the direction: the pillar's stem counts
// 2 and its branch 1, for or against. A Six Clash (-2) or Six Harmony (+2) with the natal day branch, and a clash (-1)
// or harmony (+1) with the pillar above it, adjust the strength but never turn a favourable stem into an unfavourable
// rating or the reverse. The points are this app's own.
// A Six Harmony or same-trine pair counts +1, or -1 when the element it forms is not a favourable one (滴天髓·战合论
// 合有宜不宜). 午未 has no agreed element and stays +1.
function combineSign(a, b, favElems) {
  const bond = branchBondElem(a, b), trine = !bond && a !== b && TRINE_GROUPS.find(g => g.slice(0, 3).includes(a) && g.slice(0, 3).includes(b));
  const elem = bond ? bond.elem : (trine ? trine[3] : null);
  return elem === null || !favElems || favElems.includes(elem) ? 1 : -1;
}
function usefulPillarScore(favElems, stemIdx, branchIdx, dayBranchIdx, upperBranchIdx) {
  const favourable = favElems.includes(Math.floor(stemIdx / 2));
  let score = (favourable ? 2 : -2) + (favElems.includes(BRANCH_ELEM_IDX[branchIdx]) ? 1 : -1);
  let relation = null;
  if (SIX_CLASH[dayBranchIdx] === branchIdx) { score -= 2; relation = 'clash'; } else if (SIX_HARMONY[dayBranchIdx] === branchIdx) { const sg = combineSign(dayBranchIdx, branchIdx, favElems); score += 2 * sg; relation = sg > 0 ? 'harmony' : 'harmony-unfav'; }
  if (upperBranchIdx !== undefined) { if (SIX_CLASH[upperBranchIdx] === branchIdx) score -= 1; else if (SIX_HARMONY[upperBranchIdx] === branchIdx) score += combineSign(upperBranchIdx, branchIdx, favElems); }
  return { score: favourable ? Math.max(0, score) : Math.min(0, score), favourable, relation };
}
function rateDaYunCycle(stemIdx, branchIdx, dayBranchIdx, favElems) {
  const { score } = usefulPillarScore(favElems, stemIdx, branchIdx, dayBranchIdx);
  const tier = DAYUN_TIER_LABELS.find(t => score >= t.min);
  return { score, tierEN: tier.en, tierZH: tier.zh, tierColor: tier.color, tierAbbr: tier.abbr, tierAbbrZh: tier.abbrZh };
}
// Rating for a bare Earthly Branch, as in Da Liu Ren's Three Transmissions. As with a pillar, the Useful God (用神)
// decides the direction from the branch's element (2 for or against); a Six Clash (-2) or Six Harmony (+2) with the
// natal day branch changes the strength and never turns it the other way. The points are this app's own.
function rateBranchOnly(branchIdx, favElems, dayBranchIdx) {
  const favourable = favElems.includes(BRANCH_ELEM_IDX[branchIdx]);
  let score = favourable ? 2 : -2;
  if (SIX_CLASH[dayBranchIdx] === branchIdx) score -= 2; else if (SIX_HARMONY[dayBranchIdx] === branchIdx) score += 2 * combineSign(dayBranchIdx, branchIdx, favElems);
  score = favourable ? Math.max(0, score) : Math.min(0, score);
  const tier = DAYUN_TIER_LABELS.find(t => score >= t.min);
  return { score, tierEN: tier.en, tierZH: tier.zh, tierColor: tier.color, tierAbbr: tier.abbr, tierAbbrZh: tier.abbrZh };
}

// CLOCK HISTORY. A birth time is what the clock said, and clocks have not always matched today's offset (summer
// time, wartime changes, old local times). When the birth place is one chosen from the country and region lists,
// the offset in force on that date and time comes from the browser's copy of the IANA time zone database. Before
// 1970 that database records some places by a neighbouring city's history, so very old births may differ.
// An offset that does not match the place's own (entered by hand) is left as it is.
function birthPlaceZone(location, tz) {
  const place = String(location || '').trim();
  let entry = COUNTRY_LONGITUDE_TIMEZONE[place];
  if (!entry) {
    for (const [country, regions] of Object.entries(MULTI_TIMEZONE_COUNTRY_CITIES)) {
      if (!place.endsWith(`, ${country}`)) continue;
      const saved = place.slice(0, -country.length - 2), name = LEGACY_CITY_NAMES[saved] || saved;
      entry = regions.find(r => r.city === name);
      break;
    }
  }
  return entry && entry.tz === tz ? entry.zone || null : null;
}

const zoneFormats = new Map();
function zoneOffsetHours(zone, utcMs) {
  if (!zoneFormats.has(zone)) zoneFormats.set(zone, new Intl.DateTimeFormat('en-US', { timeZone: zone, hourCycle: 'h23', year: 'numeric', month: 'numeric', day: 'numeric', hour: 'numeric', minute: 'numeric', second: 'numeric' }));
  const p = {};
  zoneFormats.get(zone).formatToParts(utcMs).forEach(x => { p[x.type] = Number(x.value); });
  return (Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute, p.second) - Math.floor(utcMs / 1000) * 1000) / 3600000;
}

// Singapore and Peninsular Malaysia typed as free text (or an unknown browser zone) still follow their history:
// IANA zone Asia/Singapore, +7:00 from June 1905, +7:20 from 1933, +7:30 from September 1941, +9:00 (Japanese
// occupation) 16 February 1942 to 11 September 1945, +7:30 again, and +8:00 from 1982.
const SINGAPORE_OFFSETS = [[19820101, 8], [19450912, 7.5], [19420216, 9], [19410901, 7.5], [19330101, 22 / 3], [19050601, 7]];
function resolveHistoricalTz(yy, mm, dd, enteredTz, location, hh = 12, min = 0) {
  const tz = Number(enteredTz);
  const zone = birthPlaceZone(location, tz);
  if (zone) {
    try {
      const clock = Date.UTC(Number(yy), Number(mm) - 1, Number(dd), Number(hh) || 0, Number(min) || 0);
      const first = zoneOffsetHours(zone, clock - tz * 3600000);
      return zoneOffsetHours(zone, clock - first * 3600000);
    } catch (e) { /* a zone this browser does not know: fall through */ }
  }
  const isSGish = !location || /singapore|malaysia|kuala|johor|s'pore/i.test(location);
  if (tz !== 8 || !isSGish || /sabah|sarawak|kuching|kinabalu/i.test(location || '')) return tz;
  const date = Number(yy) * 10000 + Number(mm) * 100 + Number(dd);
  const period = SINGAPORE_OFFSETS.find(p => date >= p[0]);
  return period ? period[1] : tz;
}

// A blank or missing number falls back to the default; zero is a real value (GMT+0, the Greenwich meridian).
function numberOr(value, fallback) {
  return value === '' || value === null || value === undefined || !Number.isFinite(Number(value)) ? fallback : Number(value);
}

// ============================================================
// PRECISION FIX: replaces multi-year AVERAGED solar term dates with a real astronomical calculation
// of the Sun's apparent ecliptic longitude (VSOP87, below; solar terms come out to well within a minute),
// root-found against each term's exact target longitude for the SPECIFIC birth year. This is what
// actually fixes Da Yun / QMDJ / BaZi boundary precision - averaged tables can be off by up to ~1-2
// days for any given year, which is large enough to flip a Da Yun start age or a Ju Shu lookup.
// ============================================================
function toJulianDay(utcMs) { return utcMs / 86400000 + 2440587.5; }
// Earth's heliocentric longitude from VSOP87 (Bretagnon & Francou 1988, version D: ecliptic and equinox of
// date), taken from the authors' file VSOP87D.ear at ftp.imcce.fr, keeping the terms of 1e-7 radian and more.
// One row per power of t (Julian millennia from J2000); each term is amplitude * cos(phase + frequency * t).
const VSOP87_EARTH_L = [
  [[1.7534704567,0,0],[0.03341656456,4.6692568042,6283.07585],[0.00034894275,4.6261024176,12566.1517],[0.00003417571,2.8288657961,3.523118349],[0.00003497056,2.7441180097,5753.3848849],[0.00003135896,3.6276704176,77713.771468],[0.00002676218,4.418083514,7860.4193924],[0.00002342687,6.1351623763,3930.2096962],[0.00001273166,2.0370965577,529.69096509],[0.00001324292,0.74246356352,11506.76977],[0.00000901855,2.0450544351,26.2983198],[0.00001199167,1.1096294432,1577.3435424],[0.00000857223,3.5084915696,398.14900341],[0.00000779786,1.1788265211,5223.6939198],[0.0000099025,5.2326812959,5884.9268466],[0.00000753141,2.5333905382,5507.5532387],[0.00000505264,4.5829256305,18849.22755],[0.00000492379,4.2050663986,775.52261132],[0.00000356655,2.9195411687,0.0673103028],[0.00000284125,1.8986903419,796.29800682],[0.0000024281,0.34481140906,5486.7778432],[0.00000317087,5.8490195222,11790.629089],[0.00000271039,0.31488607649,10977.078805],[0.0000020616,4.8064660606,2544.3144199],[0.00000205385,1.8694781369,5573.1428014],[0.00000202261,2.4576779546,6069.7767546],[0.00000126184,1.0830263021,20.775395492],[0.00000155516,0.83306073807,213.29909544],[0.00000115132,0.64544911683,0.9803210682],[0.00000102851,0.63599846727,4694.0029547],[0.00000101724,4.2667982136,7.1135470008],[9.9206e-7,6.2099294026,2146.1654165],[0.00000132212,3.4111827556,2942.4634233],[9.7607e-7,0.6810127227,155.42039943],[8.5128e-7,1.2987074302,6275.962303],[7.4651e-7,1.7550891616,5088.6288398],[0.00000101895,0.97569221824,15720.838785],[8.4711e-7,3.6708009302,71430.695618],[7.3547e-7,4.6792656548,801.82093112],[7.3874e-7,3.5031944317,3154.6870849],[7.8756e-7,3.0369831314,12036.460735],[7.9637e-7,1.807913307,17260.154655],[8.5803e-7,5.9832263126,161000.68574],[5.6963e-7,2.7843039804,6286.5989683],[6.1148e-7,1.8183981102,7084.8967811],[6.9627e-7,0.83297596966,9437.7629349],[5.6116e-7,4.3869488078,14143.495242],[6.2449e-7,3.9776388059,8827.3902699],[5.1145e-7,0.28306864501,5856.4776591],[5.5577e-7,3.4700600906,6279.5527316],[4.1036e-7,5.368173514,8429.2412665],[5.1605e-7,1.3328274698,1748.0164131],[5.1992e-7,0.18914945834,12139.553509],[4.9e-7,0.48735065033,1194.4470102],[3.92e-7,6.1683299502,10447.38784],[3.5566e-7,1.7759731469,6812.7668151],[3.677e-7,6.0413385935,10213.285546],[3.6596e-7,2.5695523863,1059.3819302],[3.3291e-7,0.59309499459,17789.84562],[3.5954e-7,1.708761119,2352.8661538],[4.0938e-7,2.3985088171,19651.048481],[3.0047e-7,2.7397512393,1349.8674097],[3.0412e-7,0.44294464135,83996.847318],[2.3663e-7,0.48473567763,8031.0922631],[2.3574e-7,2.0652772005,3340.6124267],[2.1089e-7,4.148254641,951.71840625],[2.4738e-7,0.21484762138,3.5904286518],[2.5352e-7,3.164709534,4690.4798364],[2.282e-7,5.2219788803,4705.7323075],[2.1419e-7,1.4256373552,16730.46369],[2.1891e-7,5.5559430256,553.56940284],[1.7481e-7,4.5605290036,135.06508004],[1.9925e-7,5.2220847127,12168.002697],[1.986e-7,5.7747016765,6309.3741698],[2.03e-7,0.37133792946,283.85931887],[1.4421e-7,4.1931533255,242.72860397],[1.6225e-7,5.9883772256,11769.853693],[1.5077e-7,4.1956718107,6256.7775302],[1.9124e-7,3.8221999695,23581.258177],[1.8888e-7,5.3862688097,149854.40013],[1.4346e-7,3.7235508442,38.027672636],[1.7898e-7,2.2149073565,13367.972631],[1.2054e-7,2.6222958835,955.59974161],[1.1287e-7,0.17739328092,4164.3119896],[1.3971e-7,4.4013814,6681.2248534],[1.3621e-7,1.8893447141,7632.9432597],[1.2503e-7,1.1305241221,5.5229243074],[1.0498e-7,5.3590951867,1592.5960136],[1.0327e-7,6.1998256613,6438.4962494],[1.2003e-7,1.003514567,632.78373931],[1.0827e-7,0.32734520222,103.09277422],[1.0005e-7,6.0291496328,5746.2713379],[1.0523e-7,0.93871805506,11926.254414]],
  [[6283.3196675,0,0],[0.00206058863,2.6782345558,6283.07585],[0.0000430343,2.6351265041,12566.1517],[0.00000425264,1.5904698073,3.523118349],[0.00000108977,2.9661800199,1577.3435424],[9.3478e-7,2.5921283537,18849.22755],[0.00000119261,5.795574878,26.2983198],[7.2122e-7,1.138461582,529.69096509],[6.7768e-7,1.8747230479,398.14900341],[6.7327e-7,4.4091823517,5507.5532387],[5.9027e-7,2.8879703846,5223.6939198],[5.5976e-7,2.1747168026,155.42039943],[4.5407e-7,0.39803079805,796.29800682],[3.6369e-7,0.46624739835,775.52261132],[2.8958e-7,2.6470738388,7.1135470008],[1.9097e-7,1.8462833258,5486.7778432],[2.0844e-7,5.3413827515,0.9803210682],[1.8508e-7,4.9685512458,213.29909544],[1.6233e-7,0.03216483047,2544.3144199],[1.7293e-7,2.9911686495,6275.962303],[1.5832e-7,1.4304928533,2146.1654165],[1.4615e-7,1.2053236632,10977.078805],[1.1877e-7,3.2580481561,5088.6288398],[1.1514e-7,2.0750241815,4694.0029547],[1.2461e-7,2.8343228551,1748.0164131],[1.1808e-7,5.2737979048,1194.4470102],[1.0641e-7,0.76614199202,553.56940284]],
  [[0.0005291887,0,0],[0.00008719837,1.0720966524,6283.07585],[0.00000309125,0.86728818832,12566.1517],[2.7339e-7,0.05297871691,3.523118349],[1.6334e-7,5.1882669104,26.2983198],[1.5752e-7,3.6845788943,155.42039943]],
  [[0.00000289226,5.8438419872,6283.07585],[3.4955e-7,0,0],[1.6819e-7,5.4876691235,12566.1517]],
  [[0.00000114084,3.1415926536,0]]
];

// Seconds by which Terrestrial Time (which the theory uses) runs ahead of clock time (UT), from Espenak &
// Meeus, "Five Millennium Canon of Solar Eclipses" (NASA), polynomial expressions for delta T.
function deltaTSeconds(year) {
  const poly = (t, c) => c.reduce((sum, k, i) => sum + k * Math.pow(t, i), 0);
  if (year >= 1860 && year < 1900) return poly(year - 1860, [7.62, 0.5737, -0.251754, 0.01680668, -0.0004473624, 1 / 233174]);
  if (year >= 1900 && year < 1920) return poly(year - 1900, [-2.79, 1.494119, -0.0598939, 0.0061966, -0.000197]);
  if (year >= 1920 && year < 1941) return poly(year - 1920, [21.20, 0.84493, -0.076100, 0.0020936]);
  if (year >= 1941 && year < 1961) return poly(year - 1950, [29.07, 0.407, -1 / 233, 1 / 2547]);
  if (year >= 1961 && year < 1986) return poly(year - 1975, [45.45, 1.067, -1 / 260, -1 / 718]);
  if (year >= 1986 && year < 2005) return poly(year - 2000, [63.86, 0.3345, -0.060374, 0.0017275, 0.000651814, 0.00002373599]);
  if (year >= 2005 && year < 2050) return poly(year - 2000, [62.92, 0.32217, 0.005589]);
  const u = (year - 1820) / 100;
  if (year >= 2050 && year < 2150) return -20 + 32 * u * u - 0.5628 * (2150 - year);
  return -20 + 32 * u * u;
}

// The Sun's apparent ecliptic longitude: the Earth's longitude turned half a circle, then the FK5, nutation and
// aberration corrections (Meeus, "Astronomical Algorithms", ch.22 and ch.25). `jd` is in clock time (UT).
function sunApparentLongitudeDeg(jd) {
  const jde = jd + deltaTSeconds(2000 + (jd - 2451545.0) / 365.25) / 86400;
  const t = (jde - 2451545.0) / 365250, T = t * 10, rad = Math.PI / 180;
  let L = 0, power = 1;
  for (const terms of VSOP87_EARTH_L) {
    let sum = 0;
    for (const [amplitude, phase, frequency] of terms) sum += amplitude * Math.cos(phase + frequency * t);
    L += sum * power;
    power *= t;
  }
  const node = (125.04452 - 1934.136261 * T) * rad, sunLong = (280.4665 + 36000.7698 * T) * rad, moonLong = (218.3165 + 481267.8813 * T) * rad;
  const nutation = -17.20 * Math.sin(node) - 1.32 * Math.sin(2 * sunLong) - 0.23 * Math.sin(2 * moonLong) + 0.21 * Math.sin(2 * node);
  const anomaly = (357.52911 + 35999.05029 * T) * rad;
  const distance = 1.00014 - 0.01671 * Math.cos(anomaly) - 0.00014 * Math.cos(2 * anomaly); // astronomical units
  return mod(L / rad + 180 + (-0.09033 + nutation - 20.4898 / distance) / 3600, 360);
}
// Root-find the UTC instant nearest `approxUtcMs` where the Sun's longitude equals targetDeg.
function findSolarLongitudeCrossing(approxUtcMs, targetDeg) {
  const angDiff = (ms) => { let d = sunApparentLongitudeDeg(toJulianDay(ms)) - targetDeg; return ((d + 180) % 360 + 360) % 360 - 180; };
  let lo = approxUtcMs - 4 * 86400000, hi = approxUtcMs + 4 * 86400000;
  let dlo = angDiff(lo);
  for (let i = 0; i < 50; i++) {
    const mid = (lo + hi) / 2, dmid = angDiff(mid);
    if ((dlo < 0 && dmid >= 0) || (dlo > 0 && dmid <= 0)) { hi = mid; } else { lo = mid; dlo = dmid; }
  }
  return (lo + hi) / 2;
}

// BUG 3 FIX: Long-run average Jie (节, the 12 "month-opening" solar terms) moments used for the
// BaZi Month Pillar boundary and Da Yun. Index = Gregorian month (1-12) the Jie typically opens in.
const JIE_TABLE = {
  1:  { name: 'Xiaohan',  d: 5,  h: 22, m: 49, deg: 285 },
  2:  { name: 'Lichun',   d: 4,  h: 10, m: 31, deg: 315 },
  3:  { name: 'Jingzhe',  d: 5,  h: 22, m: 33, deg: 345 },
  4:  { name: 'Qingming', d: 4,  h: 20, m: 2,  deg: 15  },
  5:  { name: 'Lixia',    d: 5,  h: 13, m: 22, deg: 45  },
  6:  { name: 'Mangzhong',d: 5,  h: 17, m: 31, deg: 75  },
  7:  { name: 'Xiaoshu',  d: 7,  h: 3,  m: 41, deg: 105 },
  8:  { name: 'Liqiu',    d: 7,  h: 13, m: 29, deg: 135 },
  9:  { name: 'Bailu',    d: 7,  h: 20, m: 28, deg: 165 },
  10: { name: 'Hanlu',    d: 8,  h: 8,  m: 15, deg: 195 },
  11: { name: 'Lidong',   d: 7,  h: 11, m: 35, deg: 225 },
  12: { name: 'Daxue',    d: 7,  h: 4,  m: 25, deg: 255 }
};
// Earthly Branch that BEGINS at each Jie (keyed by JIE_TABLE month key). Branch indices per `branches`.
const JIE_MONTH_BRANCH = {1:1, 2:2, 3:3, 4:4, 5:5, 6:6, 7:7, 8:8, 9:9, 10:10, 11:11, 12:0};

// PERFORMANCE FIX (reported: hourly tab taking 15-25 seconds to switch days on a real device, even
// after the day-switch computation was already chunked across ticks in an earlier round - chunking
// only keeps the page responsive WHILE computing, it doesn't reduce the actual computation time). The
// real cost turned out to be here: jieMoment root-finds the exact astronomical crossing moment for a
// given (year, Jie) pair via a 50-iteration bisection search - that's fine once, but getBaZiPillars
// calls it 2-3 times per hour block, and the 12 two-hour blocks of a single Hourly-tab day all fall on
// the SAME calendar day, so the SAME (year, Jie) pairs get root-found from scratch, redundantly, up to
// 12 times over for a single day-switch. A small in-memory cache, keyed by the exact (ry, rm) pair,
// turns every call after the first (for that pair) into an instant lookup - the moment for a given Jie
// in a given year is a pure function of astronomical constants, never changes within a session, so this
// is always safe to reuse. Un-bounded but tiny in practice (a session only ever touches a handful of
// distinct years).
const __jieMomentCache = new Map();
function jieMoment(y, m) {
  // m may be 0 (=> Dec of y-1) or 13 (=> Jan of y+1)
  let ry = y, rm = m;
  if (rm === 0) { rm = 12; ry -= 1; }
  if (rm === 13) { rm = 1; ry += 1; }
  const cacheKey = `${ry}-${rm}`;
  const cached = __jieMomentCache.get(cacheKey);
  if (cached) return new Date(cached.getTime());
  const t = JIE_TABLE[rm];
  // PRECISION FIX: use the averaged date only as a search anchor, then root-find the exact
  // astronomical crossing for THIS specific year - fixes the "off by up to ~2 days" error that a
  // fixed multi-year average carries, which is large enough to flip a Da Yun start age or Ju Shu.
  const approx = Date.UTC(ry, rm - 1, t.d, t.h, t.m);
  const result = new Date(findSolarLongitudeCrossing(approx, t.deg));
  __jieMomentCache.set(cacheKey, result);
  // Return a defensive copy here too (not just on cache hits) - the first, cache-populating call
  // must not hand out the SAME object stored in the cache, or a caller mutating its returned Date
  // would silently corrupt the cached value for every later call with this key.
  return new Date(result.getTime());
}

// ============================================================
// BUG 2 FIX (round 3): Full 24 Solar Terms (Jie Qi) with Yang/Yin Dun flag and the traditional
// Bureau Number (Ju Shu) reference for the Shang/Zhong/Xia Yuan (San Yuan) three-day-cycle split.
// This is the standard "定局表" reference used to look up a QMDJ chart's Bureau Number.
// ============================================================
const QMDJ_24_TERMS = [
  { name:'Xiaohan',     m:1,  d:5,  dun:'yang', ju:[2,8,5], deg:285 },
  { name:'Dahan',       m:1,  d:20, dun:'yang', ju:[3,9,6], deg:300 },
  { name:'Lichun',      m:2,  d:4,  dun:'yang', ju:[8,5,2], deg:315 },
  { name:'Yushui',      m:2,  d:19, dun:'yang', ju:[9,6,3], deg:330 },
  { name:'Jingzhe',     m:3,  d:5,  dun:'yang', ju:[1,7,4], deg:345 },
  { name:'Chunfen',     m:3,  d:20, dun:'yang', ju:[3,9,6], deg:0   },
  { name:'Qingming',    m:4,  d:5,  dun:'yang', ju:[4,1,7], deg:15  },
  { name:'Guyu',        m:4,  d:20, dun:'yang', ju:[5,2,8], deg:30  },
  { name:'Lixia',       m:5,  d:5,  dun:'yang', ju:[4,1,7], deg:45  },
  { name:'Xiaoman',     m:5,  d:21, dun:'yang', ju:[5,2,8], deg:60  },
  { name:'Mangzhong',   m:6,  d:5,  dun:'yang', ju:[6,3,9], deg:75  },
  { name:'Xiazhi',      m:6,  d:21, dun:'yin',  ju:[9,3,6], deg:90  },
  { name:'Xiaoshu',     m:7,  d:7,  dun:'yin',  ju:[8,2,5], deg:105 },
  { name:'Dashu',       m:7,  d:23, dun:'yin',  ju:[7,1,4], deg:120 },
  { name:'Liqiu',       m:8,  d:7,  dun:'yin',  ju:[2,5,8], deg:135 },
  { name:'Chushu',      m:8,  d:23, dun:'yin',  ju:[1,4,7], deg:150 },
  { name:'Bailu',       m:9,  d:7,  dun:'yin',  ju:[9,3,6], deg:165 },
  { name:'Qiufen',      m:9,  d:23, dun:'yin',  ju:[7,1,4], deg:180 },
  { name:'Hanlu',       m:10, d:8,  dun:'yin',  ju:[6,9,3], deg:195 },
  { name:'Shuangjiang', m:10, d:23, dun:'yin',  ju:[5,8,2], deg:210 },
  { name:'Lidong',      m:11, d:7,  dun:'yin',  ju:[6,9,3], deg:225 },
  { name:'Xiaoxue',     m:11, d:22, dun:'yin',  ju:[5,8,2], deg:240 },
  { name:'Daxue',       m:12, d:7,  dun:'yin',  ju:[4,7,1], deg:255 },
  { name:'Dongzhi',     m:12, d:21, dun:'yang', ju:[1,7,4], deg:270 }
];
// Earth Plate casting order: the 6 Instruments + 3 Wonders, placed in this stem-index sequence.
// Jia (甲, idx 0) never appears directly - it always "hides" and rides on Wu's (戊) palace.
const QMDJ_STEM_CAST_ORDER = [4,5,6,7,8,9,3,2,1]; // Wu,Ji,Geng,Xin,Ren,Gui,Ding,Bing,Yi
const QMDJ_STEM_NAMES_CN = {4:'戊',5:'己',6:'庚',7:'辛',8:'壬',9:'癸',3:'丁',2:'丙',1:'乙',0:'甲'};
// Home palace of each of the Nine Stars (九星) and Eight Doors (八门) - where they sit before the hour rotates them.
const QMDJ_PALACE_REF = {
  1: { star:'Tian Peng (天蓬)', door:'Xiu Men - Rest (休门)' },
  2: { star:'Tian Rui (天芮)',  door:'Si Men - Death (死门)' },
  3: { star:'Tian Chong (天冲)',door:'Shang Men - Harm (伤门)' },
  4: { star:'Tian Fu (天辅)',   door:'Du Men - Block (杜门)' },
  5: { star:'Tian Qin (天禽)',  door:'— (Center)' },
  6: { star:'Tian Xin (天心)',  door:'Kai Men - Open (开门)' },
  7: { star:'Tian Zhu (天柱)',  door:'Jing Men - Alarm (惊门)' },
  8: { star:'Tian Ren (天任)',  door:'Sheng Men - Life (生门)' },
  9: { star:'Tian Ying (天英)', door:'Jing Men - View (景门)' }
};
// The Eight Deities (八神), laid out from the 值符 palace: clockwise in a Yang Dun, anticlockwise in a Yin Dun.
const QMDJ_DEITIES = ['Zhi Fu (值符)','Teng She (螣蛇)','Tai Yin (太阴)','Liu He (六合)','Bai Hu (白虎)','Xuan Wu (玄武)','Jiu Di (九地)','Jiu Tian (九天)'];
// ENHANCEMENT 9 FIX: the traditional 8 Doors (八门) classification - 3 Auspicious Doors (三吉门),
// 2 Neutral, and 3 Caution Doors (凶门).
const QMDJ_DOOR_RATING = {
  'Kai Men - Open (开门)': 'Auspicious', 'Xiu Men - Rest (休门)': 'Auspicious', 'Sheng Men - Life (生门)': 'Auspicious',
  'Du Men - Block (杜门)': 'Neutral', 'Jing Men - View (景门)': 'Neutral',
  'Shang Men - Harm (伤门)': 'Caution', 'Si Men - Death (死门)': 'Caution', 'Jing Men - Alarm (惊门)': 'Caution',
  '— (Center)': 'Neutral'
};
// The eight outer palaces in clockwise compass order (1 N, 8 NE, 3 E, 4 SE, 9 S, 2 SW, 7 W, 6 NW). The centre (5) is
// not on the ring: its stem, star and door lodge with Kun, palace 2 (中五寄坤二, used here for both Dun).
const LUOSHU_RING = [1,8,3,4,9,2,7,6];
// The six Xun (旬, ten-day/ten-hour decades) of the JiaZi cycle and the Six-Instrument stem the hidden Jia rides on.
const XUN_HIDDEN_JIA_RIDES = [4, 5, 6, 7, 8, 9]; // Wu,Ji,Geng,Xin,Ren,Gui, for decades 0-5 (JiaZi..JiaYin)
// Earthly Branch -> its fixed Luoshu palace (the 12 branches map onto the 8 outer palaces, with
// two branches sharing each of the 4 "corner" palaces).
const BRANCH_TO_PALACE = {0:1, 1:8, 2:8, 3:3, 4:4, 5:4, 6:9, 7:2, 8:2, 9:7, 10:6, 11:6};

// BUG 9 FIX: 驿马 (Yi Ma, "Traveling Horse") - derived from the Sanhe (Three Harmony) group of the
// Day Branch. Each of the 3 Sanhe groups of 4 branches shares one fixed Yi Ma branch.
const YIMA_BY_SANHE_GROUP = {
  // Shen-Zi-Chen (申子辰) group -> Yi Ma at Yin (寅, idx2); Yin-Wu-Xu (寅午戌) -> Shen (申, idx8);
  // Si-You-Chou (巳酉丑) -> Hai (亥, idx11); Hai-Mao-Wei (亥卯未) -> Si (巳, idx5)
  8:2, 0:2, 4:2,   // Shen(8), Zi(0), Chen(4) -> Yin(2)
  2:8, 6:8, 10:8,  // Yin(2), Wu(6), Xu(10) -> Shen(8)
  5:11, 9:11, 1:11,// Si(5), You(9), Chou(1) -> Hai(11)
  11:5, 3:5, 7:5   // Hai(11), Mao(3), Wei(7) -> Si(5)
};
function calculateYiMa(dayBranchIdx) { return YIMA_BY_SANHE_GROUP[dayBranchIdx]; }

// BUG 9 FIX: 空亡 (Kong Wang, "Void") - the 2 Earthly Branches NOT paired with any stem in the
// governing 10-day Xun (decade), derived from the same Xun-decade lookup used elsewhere in this file.
const XUN_HEAD_BRANCH = [0, 10, 8, 6, 4, 2]; // head branch of each of the 6 decades (JiaZi..JiaYin)
function calculateKongWang(dayGanzhi) {
  const xunDecadeIdx = Math.floor(mod(dayGanzhi, 60) / 10);
  const head = XUN_HEAD_BRANCH[xunDecadeIdx];
  return [mod(head + 10, 12), mod(head + 11, 12)];
}

// ENHANCEMENT (this round): Karmic Debt / Past-Life analysis, following the standard Bazi + Zi Wei Dou
// Shu framework requested - reuses the EXISTING, already-verified Ten God engine (Seven Killings /
// Indirect Resource counts), Six Clash table (Day-Year Pillar clash), and Kong Wang/Void calculation
// (checking whether the person's OWN pillar branches fall into their Void), rather than inventing new
// calculations. Each finding is only reported if it genuinely applies to THIS chart - this is not a
// generic checklist shown to everyone regardless of relevance.
//
// HONESTY LIMIT, stated plainly rather than glossed over: the Zi Wei Dou Shu side of this analysis
// (Table 2 in the reference material - Hua Ji/Hua Lu and other Si Hua transformations, and which of
// the 14 main stars sit in the Fude Gong) requires a full 14-star Zi Wei chart with the Four
// Transformations algorithm, which this app's Zi Wei module does not implement (it only derives a
// correct Life/Body Palace location - see calculateZiWeiLifePalace's own comment). The Fude Gong
// (Palace of Karma)'s LOCATION can still be correctly derived, since it's a fixed offset from Life
// Palace in the standard 12-palace sequence (verified against two independently well-known
// relationships before relying on it: Parents/Health palaces are always opposite each other, and
// Fude/Wealth palaces are always opposite each other - both check out with this exact offset), but
// which STARS sit there, and any Hua Ji/Hua Lu reading, cannot be honestly stated without that engine.
function computeKarmicDebtAnalysis(p) {
  const bazi = p.bazi;
  const tg = computeAllTenGods(bazi);

  // Every non-Day-Master Ten God across the chart: the 3 other heavenly stems, plus every hidden stem
  // in all 4 branches (the Day Master's own hidden stems are included too - only the Day Master's own
  // HEAVENLY stem is excluded, since that's the reference point, not a "target" Ten God itself).
  const allTenGods = [
    tg.yearStem, tg.monthStem, tg.hourStem,
    ...tg.yearHidden.map(h => h.tenGod), ...tg.monthHidden.map(h => h.tenGod),
    ...tg.dayHidden.map(h => h.tenGod), ...tg.hourHidden.map(h => h.tenGod)
  ];
  const sevenKillingsCount = allTenGods.filter(g => g.abbr === '7K').length;
  const indirectResourceCount = allTenGods.filter(g => g.abbr === 'IR').length;

  const dayYearClash = SIX_CLASH[bazi.yearBranchIdx] === bazi.dayBranchIdx;

  const kongWangBranches = calculateKongWang(bazi.dayGanzhi);
  const pillarDefs = [
    { key: 'year', branchIdx: bazi.yearBranchIdx, labelEN: 'Year Pillar (ancestors, early life)', labelZH: '年柱（祖辈、早年）' },
    { key: 'month', branchIdx: bazi.monthBranchIdx, labelEN: 'Month Pillar (parents, career foundation)', labelZH: '月柱（父母、事业根基）' },
    { key: 'day', branchIdx: bazi.dayBranchIdx, labelEN: 'Day Pillar (self, spouse)', labelZH: '日柱（自身、配偶）' },
    { key: 'hour', branchIdx: bazi.hourBranchIdx, labelEN: 'Hour Pillar (children, later life)', labelZH: '时柱（子女、晚年）' }
  ];
  const voidPillars = pillarDefs.filter(pl => kongWangBranches.includes(pl.branchIdx));

  const fudeGongBranchIdx = mod(p.ziwei.lifePalaceBranchIdx + 2, 12);

  return {
    sevenKillingsCount, sevenKillingsOverwhelming: sevenKillingsCount >= 2,
    indirectResourceCount, indirectResourceStrong: indirectResourceCount >= 2,
    dayYearClash,
    voidPillars,
    fudeGongBranchIdx, fudeGongName: `${branches[fudeGongBranchIdx]} (${branchCN[fudeGongBranchIdx]})`
  };
}

// ENHANCEMENT (this round): core computation engine for the new Detailed Reading tab. Reuses the
// existing Ten God engine and Da Yun cycle data rather than inventing a parallel calculation. Every
// number here is genuinely computed from the person's own chart - nothing in this function is
// hardcoded to any specific sample reading; it's designed to produce sensible, chart-derived inputs
// for any BaZi chart the app can already compute.
//
// HONESTY LIMIT, stated plainly: "Day Master strength" (the single most consequential judgment in a
// real BaZi reading - it determines whether Wealth/Officer help or harm the person) traditionally
// requires weighing seasonal command (which month the Day Master was born in matters far more than
// other factors), root strength, and combination/clash interactions together - a full treatment this
// app does not implement. What follows is a simplified count-based heuristic (support vs drain across
// all 8 stem positions, heaven and hidden), clearly exposed as such in the output rather than
// presented as a definitive strength verdict.
function computeElementIdxFromStemIdx(stemIdx) { return Math.floor(stemIdx / 2); } // 0 Wood,1 Fire,2 Earth,3 Metal,4 Water
function computeYearPillar(year) { return { stemIdx: mod(year - 4, 10), branchIdx: mod(year - 4, 12) }; }
// One rule for "which year is it" and "which luck cycle is it", used by every section. The BaZi and Flying Star
// year turns at Li Chun (立春), the Zi Wei year at Chinese New Year, and a luck cycle at its exact 交运 instant.
function currentBaZiYear(now = new Date()) {
  const y = now.getUTCFullYear();
  return now.getTime() < jieMoment(y, 2).getTime() ? y - 1 : y;
}
function currentLunarYear(now = new Date()) {
  const lunar = convertGregorianToLunar(now.getFullYear(), now.getMonth() + 1, now.getDate());
  return lunar.outOfRange ? now.getFullYear() : lunar.year;
}
function daYunEndMs(cycle) {
  const d = new Date(cycle.startISO);
  d.setUTCFullYear(d.getUTCFullYear() + 10);
  return d.getTime();
}
function daYunCycleAt(p, ms = Date.now()) {
  return (p.daYunPillars || []).find((c) => Date.parse(c.startISO) <= ms && ms < daYunEndMs(c)) || null;
}
// The Li Chun year a cycle starting at this instant mostly covers: year 1 of 10.
function daYunFirstYear(start) {
  const y = currentBaZiYear(start), from = jieMoment(y, 2).getTime(), to = jieMoment(y + 1, 2).getTime();
  return start.getTime() - from < (to - from) / 2 ? y : y + 1;
}

// Natal hexagram by Mei Hua Yi Shu (梅花易数) Year-Month-Day-Hour casting (年月日时起卦) from the birth data:
// the year counts by its BRANCH number (子=1 ... 亥=12), then lunar month, lunar day and, for the lower trigram
// and moving line, the hour branch number. The pair is then mapped to its King Wen number and name.
const TRIGRAMS = [
  null, // trigram numbers are 1-indexed in the classical system; index 0 unused
  { key: 'qian', cn: '乾', en: 'Qian (Heaven)', symbol: '☰', elemEN: 'Metal', elemZH: '金', lines: [1,1,1] },
  { key: 'dui', cn: '兑', en: 'Dui (Lake)', symbol: '☱', elemEN: 'Metal', elemZH: '金', lines: [1,1,0] },
  { key: 'li', cn: '离', en: 'Li (Fire)', symbol: '☲', elemEN: 'Fire', elemZH: '火', lines: [1,0,1] },
  { key: 'zhen', cn: '震', en: 'Zhen (Thunder)', symbol: '☳', elemEN: 'Wood', elemZH: '木', lines: [1,0,0] },
  { key: 'xun', cn: '巽', en: 'Xun (Wind)', symbol: '☴', elemEN: 'Wood', elemZH: '木', lines: [0,1,1] },
  { key: 'kan', cn: '坎', en: 'Kan (Water)', symbol: '☵', elemEN: 'Water', elemZH: '水', lines: [0,1,0] },
  { key: 'gen', cn: '艮', en: 'Gen (Mountain)', symbol: '☶', elemEN: 'Earth', elemZH: '土', lines: [0,0,1] },
  { key: 'kun', cn: '坤', en: 'Kun (Earth)', symbol: '☷', elemEN: 'Earth', elemZH: '土', lines: [0,0,0] }
];
function castMeiHuaNatalHexagram(yearBranchIdx, lunarMonth, lunarDay, hourBranchIdx) {
  const yearNum = yearBranchIdx + 1; // 1-12 (子=1...亥=12), the lunar year's branch (梅花易数 年月日起卦)
  const monthNum = lunarMonth;       // 1-12
  const dayNum = lunarDay;           // 1-30
  const hourNum = hourBranchIdx + 1; // 1-12 (Zi=1...Hai=12)
  const upperTrigramNum = mod(yearNum + monthNum + dayNum, 8) || 8;
  const lowerTrigramNum = mod(yearNum + monthNum + dayNum + hourNum, 8) || 8;
  const movingLine = mod(yearNum + monthNum + dayNum + hourNum, 6) || 6;
  const hexNo = KING_WEN_LOOKUP[upperTrigramNum][lowerTrigramNum];
  return { upperTrigramNum, lowerTrigramNum, movingLine, hexNo, hexInfo: KING_WEN_HEXAGRAMS[hexNo], upperTrigram: TRIGRAMS[upperTrigramNum], lowerTrigram: TRIGRAMS[lowerTrigramNum] };
}

// ENHANCEMENT (this round): King Wen sequence mapping, built after explicitly deferring it earlier
// (a wrong 64-entry table is worse than none) - extracted directly from Wikipedia's "List of
// hexagrams of the I Ching", which states each hexagram's inner (lower) and outer (upper) trigram
// explicitly for all 64 entries, rather than trusting a table from memory. Before being used, this
// was independently self-verified in three ways: (1) mathematically - the 64 (upper,lower) pairs are
// confirmed to be unique and to map onto exactly 1-64 with no gaps or duplicates, which a
// transcription error would almost certainly have broken; (2) against well-known reference pairs -
// hexagram 11 (Tai/Peace, Qian below Kun above) and 12 (Pi/Obstruction, its exact reverse) are among
// the most commonly cited hexagrams in any I Ching text, as are 63/64 (Ji Ji / Wei Ji, the traditional
// final pair) - all four checked out against the extracted table; (3) hexagrams 1, 2, 29, 30, 51, 52,
// 57, 58 (the 8 "pure" hexagrams where upper=lower) were checked to each map to a single trigram
// doubled, as they must.
const KING_WEN_LOOKUP = (() => {
  const raw = [
    [1,1,1],[8,8,2],[6,4,3],[7,6,4],[6,1,5],[1,6,6],[8,6,7],[6,8,8],
    [5,1,9],[1,2,10],[8,1,11],[1,8,12],[1,3,13],[3,1,14],[8,7,15],[4,8,16],
    [2,4,17],[7,5,18],[8,2,19],[5,8,20],[3,4,21],[7,3,22],[7,8,23],[8,4,24],
    [1,4,25],[7,1,26],[7,4,27],[2,5,28],[6,6,29],[3,3,30],[2,7,31],[4,5,32],
    [1,7,33],[4,1,34],[3,8,35],[8,3,36],[5,3,37],[3,2,38],[6,7,39],[4,6,40],
    [7,2,41],[5,4,42],[2,1,43],[1,5,44],[2,8,45],[8,5,46],[2,6,47],[6,5,48],
    [2,3,49],[3,5,50],[4,4,51],[7,7,52],[5,7,53],[4,2,54],[4,3,55],[3,7,56],
    [5,5,57],[2,2,58],[5,6,59],[6,2,60],[5,2,61],[4,7,62],[6,3,63],[3,6,64]
  ];
  const table = Array.from({ length: 9 }, () => new Array(9).fill(null));
  raw.forEach(([u, l, kw]) => { table[u][l] = kw; });
  return table;
})();
// Hexagram names, indexed 1-64 by King Wen number - Chinese name (traditional), pinyin, and a short
// English gloss, taken from the same Wikipedia source as the trigram table above.
const KING_WEN_HEXAGRAMS = [null,
  {cn:'乾',py:'qián',en:'The Creative (Force)'}, {cn:'坤',py:'kūn',en:'The Receptive (Field)'},
  {cn:'屯',py:'zhūn',en:'Difficulty at the Beginning (Sprouting)'}, {cn:'蒙',py:'méng',en:'Youthful Folly (Enveloping)'},
  {cn:'需',py:'xū',en:'Waiting (Attending)'}, {cn:'讼',py:'sòng',en:'Conflict'},
  {cn:'师',py:'shī',en:'The Army (Leading)'}, {cn:'比',py:'bǐ',en:'Holding Together (Grouping)'},
  {cn:'小畜',py:'xiǎo xù',en:'Small Taming (Small Accumulating)'}, {cn:'履',py:'lǚ',en:'Treading'},
  {cn:'泰',py:'tài',en:'Peace (Pervading)'}, {cn:'否',py:'pǐ',en:'Standstill (Obstruction)'},
  {cn:'同人',py:'tóng rén',en:'Fellowship (Concording People)'}, {cn:'大有',py:'dà yǒu',en:'Great Possession'},
  {cn:'谦',py:'qiān',en:'Modesty (Humbling)'}, {cn:'豫',py:'yù',en:'Enthusiasm (Providing-For)'},
  {cn:'随',py:'suí',en:'Following'}, {cn:'蛊',py:'gǔ',en:'Work on the Decayed (Correcting)'},
  {cn:'临',py:'lín',en:'Approach (Nearing)'}, {cn:'观',py:'guān',en:'Contemplation (Viewing)'},
  {cn:'噬嗑',py:'shì kè',en:'Biting Through (Gnawing Bite)'}, {cn:'贲',py:'bì',en:'Grace (Adorning)'},
  {cn:'剥',py:'bō',en:'Splitting Apart (Stripping)'}, {cn:'复',py:'fù',en:'Return (Returning)'},
  {cn:'无妄',py:'wú wàng',en:'Innocence (Without Embroiling)'}, {cn:'大畜',py:'dà xù',en:'Great Taming (Great Accumulating)'},
  {cn:'颐',py:'yí',en:'Mouth Corners (Swallowing)'}, {cn:'大过',py:'dà guò',en:'Great Preponderance (Great Exceeding)'},
  {cn:'坎',py:'kǎn',en:'The Abysmal (Gorge)'}, {cn:'离',py:'lí',en:'The Clinging (Radiance)'},
  {cn:'咸',py:'xián',en:'Influence (Conjoining)'}, {cn:'恒',py:'héng',en:'Duration (Persevering)'},
  {cn:'遁',py:'dùn',en:'Retreat (Retiring)'}, {cn:'大壮',py:'dà zhuàng',en:'Great Power (Great Invigorating)'},
  {cn:'晋',py:'jìn',en:'Progress (Prospering)'}, {cn:'明夷',py:'míng yí',en:'Darkening of the Light'},
  {cn:'家人',py:'jiā rén',en:'The Family (Dwelling People)'}, {cn:'睽',py:'kuí',en:'Opposition (Polarising)'},
  {cn:'蹇',py:'jiǎn',en:'Obstruction (Limping)'}, {cn:'解',py:'jiě',en:'Deliverance (Taking-Apart)'},
  {cn:'损',py:'sǔn',en:'Decrease (Diminishing)'}, {cn:'益',py:'yì',en:'Increase (Augmenting)'},
  {cn:'夬',py:'guài',en:'Breakthrough (Displacement)'}, {cn:'姤',py:'gòu',en:'Coming to Meet (Coupling)'},
  {cn:'萃',py:'cuì',en:'Gathering Together (Clustering)'}, {cn:'升',py:'shēng',en:'Pushing Upward (Ascending)'},
  {cn:'困',py:'kùn',en:'Oppression (Confining)'}, {cn:'井',py:'jǐng',en:'The Well (Welling)'},
  {cn:'革',py:'gé',en:'Revolution (Skinning)'}, {cn:'鼎',py:'dǐng',en:'The Cauldron (Holding)'},
  {cn:'震',py:'zhèn',en:'The Arousing (Shake)'}, {cn:'艮',py:'gèn',en:'Keeping Still (Bound)'},
  {cn:'渐',py:'jiàn',en:'Development (Infiltrating)'}, {cn:'归妹',py:'guī mèi',en:'The Marrying Maiden'},
  {cn:'丰',py:'fēng',en:'Abundance (Abounding)'}, {cn:'旅',py:'lǚ',en:'The Wanderer (Sojourning)'},
  {cn:'巽',py:'xùn',en:'The Gentle (Ground/Wind)'}, {cn:'兑',py:'duì',en:'The Joyous (Open)'},
  {cn:'涣',py:'huàn',en:'Dispersion (Dispersing)'}, {cn:'节',py:'jié',en:'Limitation (Articulating)'},
  {cn:'中孚',py:'zhōng fú',en:'Inner Truth (Center Returning)'}, {cn:'小过',py:'xiǎo guò',en:'Small Preponderance (Small Exceeding)'},
  {cn:'既济',py:'jì jì',en:'After Completion (Already Fording)'}, {cn:'未济',py:'wèi jì',en:'Before Completion (Not Yet Fording)'}
];

// ENHANCEMENT (this round): Day Master strength now weighs seasonal command (月令) as the dominant
// factor, replacing the earlier pure support-vs-drain count. Research into standard BaZi methodology
// confirms seasonal command is the single largest factor (commonly cited as ~40% of the overall
// determination, vs ~30% root support, ~20% heavenly stem support, ~10% resource conditions) - this
// was previously not weighed AT ALL, which is a real gap since the same support/drain count can
// describe a genuinely strong or genuinely weak Day Master depending entirely on the season.
//
// The five states (旺相休囚死 - Wang/Xiang/Xiu/Qiu/Si) follow the standard classical rule, verified
// by reproducing a full worked example (a Wood Day Master's stated state across all 4 seasons) from
// an independent source and confirming all 4 matched: given the month's commanding element S and a
// target element E, E is Wang if E=S, Xiang if S generates E, Xiu if E generates S, Qiu if E controls
// S, and Si if S controls E.
const MONTH_COMMANDING_ELEMENT = [4,2,0,0,2,1,1,2,3,3,2,4]; // Zi..Hai -> Water,Earth,Wood,Wood,Earth,Fire,Fire,Earth,Metal,Metal,Earth,Water
const SEASONAL_STATE_INFO = [
  { key: 'wang', en: 'Wang (旺) - at its commanding season', zh: '旺——当令之时', weight: 4 },
  { key: 'xiang', en: 'Xiang (相) - supported by the season', zh: '相——得令气所生', weight: 2 },
  { key: 'si', en: 'Si (死) - controlled by the season', zh: '死——被令气所克', weight: -3 },
  { key: 'qiu', en: 'Qiu (囚) - controlling the season, at a cost', zh: '囚——克令气而耗力', weight: -2 },
  { key: 'xiu', en: 'Xiu (休) - feeding the season, resting', zh: '休——生令气而泄气', weight: -1 }
];
function computeSeasonalState(monthBranchIdx, elemIdx) {
  const s = MONTH_COMMANDING_ELEMENT[monthBranchIdx];
  const diff = mod(elemIdx - s, 5);
  return SEASONAL_STATE_INFO[diff]; // diff 0=wang,1=xiang,2=si,3=qiu,4=xiu (matches array order above)
}

// Root check (通根): does the Day Master's element appear among the hidden stems of any of the 4
// branches? A rooted Day Master draws real, physically-grounded support beyond just visible stems.
function computeRootCount(bazi, dmElemIdx) {
  const allBranches = [bazi.yearBranchIdx, bazi.monthBranchIdx, bazi.dayBranchIdx, bazi.hourBranchIdx];
  return allBranches.reduce((count, branchIdx) => {
    const hasRoot = ROOT_HEAVY[dmElemIdx].includes(branchIdx) || ROOT_LEFTOVER[dmElemIdx] === branchIdx || ROOT_STORE[dmElemIdx] === branchIdx;
    return count + (hasRoot ? 1 : 0);
  }, 0);
}

// ENHANCEMENT (this round): Useful God (用神) selection - the step that actually determines whether
// Wealth/Officer/Output read as an asset or a drain for a SPECIFIC chart, rather than treating them as
// generically "good" or "generically pressuring" regardless of the Day Master's condition. Implements
// the "Support and Suppress" (扶抑法) method, confirmed across 6+ independent sources as the most
// fundamental and widely-used approach: a weak Day Master is helped by whatever supports/generates it
// (Companion, Resource); a strong Day Master is helped by whatever drains/controls it (Output, Wealth,
// Officer). For a "balanced" chart (per this app's strengthScore), the same logic is applied using
// which side of zero the underlying score actually falls on, since "balanced" here means "close to the
// dividing line," not "perfectly centred" - genuinely mixed charts do lean one way or the other.
//
// HONESTY LIMIT, stated plainly: this is the baseline method, not the complete picture. Two real
// refinements are NOT implemented: (1) special "Follow the Structure" (从格) patterns, where an
// extremely one-sided chart with no real opposition is read with the OPPOSITE logic (follow the
// dominant force rather than balance it) - a genuine, if less common, pattern this app does not
// detect; (2) "Climate Adjustment" (调候), which can override the pure support/suppress verdict for
// charts born into extreme seasonal cold, heat, dryness, or dampness. Both require judgement beyond
// what a chart-wide heuristic can safely automate, so this reports the standard baseline method only,
// not a claim of covering every classical nuance.
function computeUsefulGod(dmElemIdx, dmStrength, strengthScore) {
  const leansStrong = dmStrength === 'strong' || (dmStrength === 'balanced' && strengthScore > 0);
  const sameElem = dmElemIdx;
  const generatesElem = mod(dmElemIdx - 1, 5); // what generates the Day Master (Resource)
  const drainsElem = mod(dmElemIdx + 1, 5);    // what the Day Master generates (Output)
  const controlledElem = mod(dmElemIdx + 2, 5); // what the Day Master controls (Wealth)
  const controllingElem = mod(dmElemIdx + 3, 5); // what controls the Day Master (Officer/Killings)
  const favourable = leansStrong ? [drainsElem, controlledElem, controllingElem] : [sameElem, generatesElem];
  const unfavourable = leansStrong ? [sameElem, generatesElem] : [drainsElem, controlledElem, controllingElem];
  return { leansStrong, favourable, unfavourable };
}

// ENHANCEMENT (this round): Feng Shui Flying Star (玄空飞星), the other major Feng Shui school beyond
// the existing 8 Mansions (Kua-number based) system already in this app. Flying Star asks a
// fundamentally different question - not about the PERSON's Kua number, but about a SPECIFIC
// PROPERTY's construction period and facing direction - so this is offered as a separate, optional
// calculation, not a replacement for the existing Ba Zhai reading.
//
// HONESTY LIMITS, stated plainly rather than glossed over:
// (1) SCOPE: this implements the 8 primary compass directions only (N/NE/E/SE/S/SW/W/NW, each on its
//     "Tian Yuan Long" - the central mountain of its trigram), not the full 24-mountain system a
//     professional practitioner would use with a precise compass reading. A facing direction that
//     falls near a boundary between two of the 24 mountains needs a professional, degree-precise
//     reading - this tool assumes the facing is close to one of the 8 primary directions.
// (2) THE "SUBSTITUTE STAR" (替卦) TECHNIQUE for borderline-degree facings is not implemented at all.
// (3) THE "SEED = 5" EDGE CASE: when the number that flies to the sitting or facing palace is 5
//     itself, 5 has no trigram position in the original Luoshu arrangement to derive Yin/Yang from,
//     and documented sources show DIFFERENT schools handle this differently (some use the sitting/
//     facing mountain's own Yin/Yang directly; others have 5 "borrow" a neighbouring palace's identity
//     for the first vs second half of the 20-year period). This implementation uses the simpler,
//     explicitly-documented convention (the mountain/facing direction's own Yin/Yang) - a real,
//     acknowledged school of thought, but not the only one, and this is called out wherever it
//     actually applies to a specific chart rather than silently picking one convention.
// (4) This chart identifies the NUMBERS in each palace only - reading what those numbers mean
//     (auspicious/inauspicious combinations, "Wang Shan Wang Xiang" 旺山旺向 and similar named
//     patterns, annual/monthly flying star overlays) is a further layer of interpretation not
//     attempted here.
//
// VERIFICATION: every non-5-seed case in this implementation was checked against the worked example
// used consistently across multiple independent sources (Period 8, Zi mountain/Wu facing: seed 4 at
// the sitting palace correctly identified as Xun/Yang/forward-flying; seed 3 at the facing palace
// correctly identified as Zhen's Mao/Yin/backward-flying) - both derivations matched what the sources
// state. Internal mathematical self-consistency (detailed further where the chart is built) was also
// checked directly against the generated chart, not just asserted.

const FLYING_STAR_DIRECTIONS = ['N','NE','E','SE','S','SW','W','NW']; // index 0-7
// Original Luoshu (元旦盘) base number for each of the 8 directions, center=5 handled separately.
const LUOSHU_BASE_BY_DIRECTION = { N:1, SW:2, E:3, SE:4, NW:6, W:7, NE:8, S:9 };
// Reverse lookup: which direction does a given Luoshu number (1-9, excluding 5) originally belong to.
const LUOSHU_DIRECTION_BY_NUMBER = { 1:'N', 2:'SW', 3:'E', 4:'SE', 6:'NW', 7:'W', 8:'NE', 9:'S' };
// Tian Yuan Long Yin/Yang per direction - confirmed identically by multiple independent sources
// ("子午卯酉为阴，乾坤艮巽为阳" - Zi/Wu/Mao/You are Yin, Qian/Kun/Gen/Xun are Yang).
const TIAN_YUAN_LONG_YANG = { N:false, S:false, E:false, W:false, NE:true, SE:true, SW:true, NW:true };
// The forward-flying (顺飞) visiting order used for ALL flying-star charts in this system, confirmed
// identically by multiple independent sources: Center -> NW -> W -> NE -> S -> N -> SW -> E -> SE.
const FLYING_ORDER = ['NW','W','NE','S','N','SW','E','SE'];

// The Flying Star year runs from Li Chun (about 4 February), so a property completed before it counts to the year before.
function flyingStarYear(constructionYear, beforeLiChun) { return constructionYear && beforeLiChun ? Number(constructionYear) - 1 : constructionYear; }
function computeFlyingStarPeriod(constructionYear) {
  // Period 1 begins 1864 (start of the current 180-year Great Cycle per the standard reference
  // table), each period spanning exactly 20 years, cycling 1-9 continuously.
  const periodIndex = Math.floor(mod(constructionYear - 1864, 180) / 20);
  return periodIndex + 1; // 1-9
}
function buildFlyingChart(seed, flyForward) {
  // BUG FIX: backward flying (逆飞) keeps the SAME direction-visiting sequence as forward flying -
  // only the number progression reverses (decreasing instead of increasing) - it does NOT mean
  // reversing which direction is visited first. Caught this by tracing the code's own output against
  // the same cross-source worked example used to verify the mountain/period charts: the mountain
  // chart (forward-flying) matched every expected value immediately, but the facing chart (backward-
  // flying) did not, at every single direction - reversing the visiting order and re-testing against
  // all four independently-expected values (N, S, NW, W) confirmed this fix exactly.
  const chart = { center: seed };
  let current = seed;
  FLYING_ORDER.forEach(dir => {
    current = flyForward ? mod(current, 9) + 1 : mod(current - 2, 9) + 1;
    chart[dir] = current;
  });
  return chart;
}
function determineFlightDirection(seedNumber, fallbackDirection) {
  // Standard case: look up which direction this seed number originally occupies in the fixed Luoshu,
  // then use THAT direction's own Tian Yuan Long Yin/Yang to decide the flight direction.
  if (seedNumber !== 5) {
    const originalDir = LUOSHU_DIRECTION_BY_NUMBER[seedNumber];
    return { forward: TIAN_YUAN_LONG_YANG[originalDir], usedFallback: false };
  }
  // Seed = 5 edge case (see honesty note above): uses the sitting/facing direction's OWN Yin/Yang
  // directly, one of several documented conventions for this specific situation.
  return { forward: TIAN_YUAN_LONG_YANG[fallbackDirection], usedFallback: true };
}
function computeFlyingStarChart(constructionYear, facingDirection) {
  const period = computeFlyingStarPeriod(constructionYear);
  const sittingDirection = FLYING_STAR_DIRECTIONS[mod(FLYING_STAR_DIRECTIONS.indexOf(facingDirection) + 4, 8)];

  const periodChart = buildFlyingChart(period, true); // period stars always fly forward

  const mountainSeed = periodChart[sittingDirection];
  const mountainDir = determineFlightDirection(mountainSeed, sittingDirection);
  const mountainChart = buildFlyingChart(mountainSeed, mountainDir.forward);

  const facingSeed = periodChart[facingDirection];
  const facingDir = determineFlightDirection(facingSeed, facingDirection);
  const facingChart = buildFlyingChart(facingSeed, facingDir.forward);

  const palaces = {};
  [...FLYING_STAR_DIRECTIONS, 'center'].forEach(dir => {
    palaces[dir] = { period: periodChart[dir], mountain: mountainChart[dir], facing: facingChart[dir] };
  });

  return {
    period, facingDirection, sittingDirection, palaces,
    mountainUsedFallback: mountainDir.usedFallback, facingUsedFallback: facingDir.usedFallback
  };
}

// Annual, monthly and daily flying-star overlays. Annual and monthly stars fly forward. The daily star flies forward
// from the winter-solstice 甲子 and backward from the summer-solstice 甲子 (see computeDailyFlyingStar).
//
// CONFIDENCE:
// - ANNUAL: matches two worked examples from an independent source (2006 -> 3, 2007 -> 2).
// - MONTHLY: from a documented mnemonic, consistent with the classical branch groups; no external worked example.
// - DAILY: follows the 甲子 counting rule as published by practitioner sites; the least certain of the three.
function computeAnnualFlyingStar(year) {
  const lastTwoDigits = mod(year, 100);
  const digitSum = reduceNumFull(Math.floor(lastTwoDigits / 10) + mod(lastTwoDigits, 10));
  const base = year >= 2000 ? 9 - digitSum : 10 - digitSum;
  const seed = base <= 0 ? base + 9 : (base > 9 ? mod(base - 1, 9) + 1 : base);
  return buildFlyingChart(seed, true);
}
// Zodiac-branch grouping for the Monthly star's starting point - Rat/Rabbit/Horse/Rooster (子卯午酉)
// start January at 8; Ox/Dragon/Goat/Dog (丑辰未戌) start at 5; Tiger/Snake/Monkey/Pig (寅巳申亥)
// start at 2 - derived from a documented mnemonic and confirmed to align with this real classical
// branch grouping (not an arbitrary split of the 12 zodiac signs).
// 月紫白: 子午卯酉年寅月起八白，辰戌丑未年起五黄，寅申巳亥年起二黑; one star back each solar month (changing at the Jie).
const MONTHLY_STAR_YIN_SEED = [8, 5, 2]; // by year branch mod 3
function computeMonthlyFlyingStar(monthBranchIdx, yearBranchIdx) {
  const seed = mod(MONTHLY_STAR_YIN_SEED[yearBranchIdx % 3] - mod(monthBranchIdx - 2, 12) - 1, 9) + 1;
  return buildFlyingChart(seed, true);
}
// 日紫白: the count starts at the 甲子 day nearest each solstice. From the winter one it starts at 1 and runs forward
// with the stars flown forward (阳遁顺飞); from the summer one it starts at 9 and runs backward with the stars flown
// backward (阴遁逆飞). The count is unbroken for the whole half year. A half is usually 180 days; about every eleven
// years it is 240 (置闰), and the count then jumps once at the change. Practitioner sources; some almanacs differ.
const JIAZI_EPOCH_DAY = 43; // epoch day (from 1 January 1970) of a 甲子 day: (43 + 17) % 60 = 0
function jiaZiNearestSolstice(year, winter) {
  const approx = Date.UTC(year, winter ? 11 : 5, 21, 12);
  const solsticeDay = Math.floor((findSolarLongitudeCrossing(approx, winter ? 270 : 90) + 8 * 3600000) / 86400000); // China date
  return JIAZI_EPOCH_DAY + Math.round((solsticeDay - JIAZI_EPOCH_DAY) / 60) * 60;
}
function computeDailyFlyingStar(dateUTC) {
  const y = dateUTC.getUTCFullYear();
  const epochDay = Math.floor(Date.UTC(y, dateUTC.getUTCMonth(), dateUTC.getUTCDate()) / 86400000);
  let anchor = null;
  [y - 1, y, y + 1].forEach((year) => [false, true].forEach((winter) => {
    const day = jiaZiNearestSolstice(year, winter);
    if (day <= epochDay && (!anchor || day > anchor.day)) anchor = { day, winter };
  }));
  const n = epochDay - anchor.day;
  const forward = anchor.winter;
  const seed = forward ? mod(n, 9) + 1 : 9 - mod(n, 9);
  return { chart: buildFlyingChart(seed, forward), seed, forward, anchorDate: new Date(anchor.day * 86400000).toISOString().slice(0, 10) };
}
// The pillars of a calendar day: the day pillar from its noon, the solar month and year from its last minute, so a
// day on which a solar term falls (even after 11.30 pm) counts wholly to the new month, as the almanacs do.
function calendarDayPillars(year, month, day) {
  const noon = getBaZiPillars(year, month, day, 12, 0, 120, 8), end = getBaZiPillars(year, month, day, 23, 59, 120, 8);
  return { dayBranchIdx: noon.dayBranchIdx, dayStemIdx: noon.dayStemIdx, monthBranchIdx: end.monthBranchIdx, yearBranchIdx: end.yearBranchIdx, yearForPillar: end.yearForPillar };
}
function computeFlyingStarTemporalOverlay(now) {
  const year = now.getFullYear(), month = now.getMonth() + 1, day = now.getDate(); // the device's calendar day
  // Reuses the app's own already-verified Li Chun boundary correction (via getBaZiPillars) to
  // determine which zodiac year currently governs, rather than a naive calendar-year assumption -
  // the Monthly star's zodiac grouping needs the true solar year, not the Jan 1 calendar year.
  const todayBazi = calendarDayPillars(year, month, day);
  return {
    annual: { chart: computeAnnualFlyingStar(todayBazi.yearForPillar), year: todayBazi.yearForPillar },
    monthly: { chart: computeMonthlyFlyingStar(todayBazi.monthBranchIdx, todayBazi.yearBranchIdx), year, month, monthBranchIdx: todayBazi.monthBranchIdx },
    daily: computeDailyFlyingStar(new Date(Date.UTC(year, month - 1, day, 12)))
  };
}

const ELEMENT_COLOURS = [
  { en: 'Green', zh: '绿色、青色' }, { en: 'Red & Purple', zh: '红色、紫色' }, { en: 'Yellow & Brown', zh: '黄色、棕色' },
  { en: 'White & Gold', zh: '白色、金色' }, { en: 'Black & Blue', zh: '黑色、蓝色' }
]; // Wood, Fire, Earth, Metal, Water
// Day Master strength, after 《子平真诠》 论十干得时不旺失时不弱 with 徐乐吾's notes: the season (月令) counts most,
// then roots in the branches (通根), then the other stems (党众); a chart can be in season yet not strong, or out of
// season yet not weak. Root grades follow the text: 长生/禄/刃 are heavy, 余气 lighter, 墓库 lightest. The classics
// give this order but no numbers: the percentages below are this app's own. Special 从格 charts are not detected.
const ROOT_HEAVY = [[11, 2, 3], [2, 5, 6], [2, 5, 6, 4, 10, 1, 7], [5, 8, 9], [8, 11, 0]]; // Wood, Fire, Earth (火土同宫), Metal, Water
const ROOT_LEFTOVER = [4, 7, null, 10, 1];
const ROOT_STORE = [7, 10, null, 1, 4];
function branchSupport(branchIdx, dmElemIdx) {
  const root = ROOT_HEAVY[dmElemIdx].includes(branchIdx) ? 1 : ROOT_LEFTOVER[dmElemIdx] === branchIdx ? 0.5 : ROOT_STORE[dmElemIdx] === branchIdx ? 0.3 : 0;
  const resource = mod(dmElemIdx - 1, 5), hidden = HIDDEN_STEMS_BY_BRANCH[branchIdx].map(computeElementIdxFromStemIdx);
  const fed = hidden[0] === resource ? 1 : hidden.includes(resource) ? 0.2 : 0;
  return Math.min(1, root + fed);
}
function computeSupportShare(bazi, dmElemIdx) {
  const supports = e => e === dmElemIdx || e === mod(dmElemIdx - 1, 5);
  let got = 0, all = 0;
  const add = (part, weight) => { got += part * weight; all += weight; };
  [bazi.yearStemIdx, bazi.monthStemIdx, bazi.hourStemIdx].forEach(x => add(supports(computeElementIdxFromStemIdx(x)) ? 1 : 0, 10));
  [[bazi.yearBranchIdx, 15], [bazi.monthBranchIdx, 40], [bazi.dayBranchIdx, 20], [bazi.hourBranchIdx, 15]].forEach(([br, w]) => add(branchSupport(br, dmElemIdx), w));
  return got / all;
}

function assessDayMaster(bazi, tg = computeAllTenGods(bazi)) {
  const dmElemIdx = computeElementIdxFromStemIdx(bazi.dayStemIdx);
  // --- Day Master strength: weighted composite (see honesty note above and the one further below) ---
  const supportAbbrs = ['P', 'RW', 'DR', 'IR']; // same element or generates the Day Master
  const drainAbbrs = ['EG', 'HO', 'DW', 'IW', 'DO', '7K']; // Day Master generates/controls, or is controlled by
  const allNonDMGods = [
    tg.yearStem, tg.monthStem, tg.hourStem,
    ...tg.yearHidden.map(h => h.tenGod), ...tg.monthHidden.map(h => h.tenGod),
    ...tg.dayHidden.map(h => h.tenGod), ...tg.hourHidden.map(h => h.tenGod)
  ];
  const supportCount = allNonDMGods.filter(g => supportAbbrs.includes(g.abbr)).length;
  const drainCount = allNonDMGods.filter(g => drainAbbrs.includes(g.abbr)).length;

  const seasonalState = computeSeasonalState(bazi.monthBranchIdx, dmElemIdx);
  const rootCount = computeRootCount(bazi, dmElemIdx);
  const heavenlyStemSupportCount = [tg.yearStem, tg.monthStem, tg.hourStem].filter(g => supportAbbrs.includes(g.abbr)).length;

  const strengthShare = computeSupportShare(bazi, dmElemIdx);
  // Two of the five elements support a Day Master, so 40% is the even point. Strong from 50%, weak to 30%.
  const strengthScore = Math.round((strengthShare - 0.4) * 200) / 10;
  const dmStrength = strengthShare >= 0.5 - 1e-9 ? 'strong' : (strengthShare <= 0.3 + 1e-9 ? 'weak' : 'balanced');

  return { allNonDMGods, supportCount, drainCount, seasonalState, rootCount, heavenlyStemSupportCount, strengthScore, dmStrength };
}

function computeDetailedReadingAnalysis(p) {
  const bazi = p.bazi;
  const tg = computeAllTenGods(bazi);
  const dmElemIdx = computeElementIdxFromStemIdx(bazi.dayStemIdx);

  const { allNonDMGods, supportCount, drainCount, seasonalState, rootCount, heavenlyStemSupportCount, strengthScore, dmStrength } = assessDayMaster(bazi, tg);

  // --- Dominant Ten God (excluding Peer, which is just "self-element" and less narratively useful) ---
  const godCounts = {};
  allNonDMGods.forEach(g => { godCounts[g.abbr] = (godCounts[g.abbr] || 0) + 1; });
  const dominantAbbr = Object.keys(godCounts).filter(a => a !== 'P').sort((a, b) => godCounts[b] - godCounts[a])[0] || 'P';
  const dominantGod = Object.values(TEN_GOD_INFO).find(g => g.abbr === dominantAbbr) || TEN_GOD_INFO.peer;
  const dominantGods = [dominantGod, ...Object.keys(godCounts).filter(a => a !== 'P' && a !== dominantAbbr && godCounts[a] === godCounts[dominantAbbr]).map(a => Object.values(TEN_GOD_INFO).find(g => g.abbr === a)).filter(Boolean)];

  // --- Wealth type balance (for the Luck / Direct vs Indirect vs Windfall section) ---
  const directWealthCount = allNonDMGods.filter(g => g.abbr === 'DW').length;
  const indirectWealthCount = allNonDMGods.filter(g => g.abbr === 'IW').length;

  // --- Output ("release valve") and Authority presence ---
  const hasHurtingOfficer = allNonDMGods.some(g => g.abbr === 'HO');
  const hasEatingGod = allNonDMGods.some(g => g.abbr === 'EG');
  const hasSevenKillings = allNonDMGods.some(g => g.abbr === '7K');
  const hasDirectOfficer = allNonDMGods.some(g => g.abbr === 'DO');
  const hasRobWealth = allNonDMGods.some(g => g.abbr === 'RW');

  // --- Career palace (Month) and Spouse palace (Day) hidden-stem detail ---
  const careerPalaceGods = tg.monthHidden.map(h => h.tenGod);
  const spousePalaceGods = tg.dayHidden.map(h => h.tenGod);

  // --- Current / next calendar year pillars, with their Ten God relationship to the Day Master ---
  const nowYear = currentBaZiYear();
  const curYearPillar = computeYearPillar(nowYear);
  const nextYearPillar = computeYearPillar(nowYear + 1);
  const curYearGod = getTenGod(bazi.dayStemIdx, curYearPillar.stemIdx);
  const nextYearGod = getTenGod(bazi.dayStemIdx, nextYearPillar.stemIdx);
  const curYearBranchHiddenGods = HIDDEN_STEMS_BY_BRANCH[curYearPillar.branchIdx].map(si => getTenGod(bazi.dayStemIdx, si));
  const nextYearBranchHiddenGods = HIDDEN_STEMS_BY_BRANCH[nextYearPillar.branchIdx].map(si => getTenGod(bazi.dayStemIdx, si));

  // --- Current / next Da Yun (10-year Luck Pillar) cycle ---
  const currentAge = computeCurrentAge(p.birthdate);
  // Before the first Jiao Yun instant there is no current cycle: the first one is the next cycle, never the current one.
  const curCycle = daYunCycleAt(p);
  const nextCycle = (p.daYunPillars || []).find(dy => Date.parse(dy.startISO) > Date.now()) || null;
  const cycleGod = (cy) => cy ? getTenGod(bazi.dayStemIdx, cy.stemIdx) : null;
  const cycleBranchHiddenGods = (cy) => cy ? HIDDEN_STEMS_BY_BRANCH[cy.branchIdx].map(si => getTenGod(bazi.dayStemIdx, si)) : [];
  // Is this cycle the very first one covering "now" a transition (i.e. currentAge is within its first year)?
  const isCycleTransitionNow = curCycle ? nowYear === curCycle.calendarYearStart : false;

  const usefulGod = computeUsefulGod(dmElemIdx, dmStrength, strengthScore);
  // Whether the CURRENT and NEXT year/cycle each fall on the favourable or unfavourable side, per the
  // Useful God verdict just computed - lets the Year/Cycle sections say something genuinely evaluative
  // ("this year's energy works in your favour" / "leans against you") instead of only naming a Ten God.
  const yearElemFavourable = (pillar) => usefulGod.favourable.includes(computeElementIdxFromStemIdx(pillar.stemIdx));
  const cycleElemFavourable = (cy) => cy ? usefulGod.favourable.includes(computeElementIdxFromStemIdx(cy.stemIdx)) : null;

  return {
    dmElemIdx, dmStemIdx: bazi.dayStemIdx,
    dmStrength, supportCount, drainCount, seasonalState, rootCount, heavenlyStemSupportCount, strengthScore,
    usefulGod, curYearFavourable: yearElemFavourable(curYearPillar), nextYearFavourable: yearElemFavourable(nextYearPillar),
    curCycleFavourable: cycleElemFavourable(curCycle), nextCycleFavourable: cycleElemFavourable(nextCycle),
    dominantGod, dominantGods,
    directWealthCount, indirectWealthCount,
    hasHurtingOfficer, hasEatingGod, hasSevenKillings, hasDirectOfficer, hasRobWealth,
    careerPalaceGods, spousePalaceGods,
    nowYear, curYearPillar, nextYearPillar, curYearGod, nextYearGod, curYearBranchHiddenGods, nextYearBranchHiddenGods,
    currentAge, curCycle, nextCycle, curCycleGod: cycleGod(curCycle), nextCycleGod: cycleGod(nextCycle),
    curCycleBranchHiddenGods: cycleBranchHiddenGods(curCycle), nextCycleBranchHiddenGods: cycleBranchHiddenGods(nextCycle),
    isCycleTransitionNow
  };
}

// Locate the governing 24-term window and San Yuan (Shang/Zhong/Xia) segment for a given UTC birth moment.
// The San Yuan segment is determined from the birth DAY's own position in the 60 JiaZi cycle (the
// traditional method ties San Yuan to which 5-day "Fu Tou" block the day pillar falls in), not merely
// how many raw calendar days have elapsed since the term opened.
// PERFORMANCE FIX (see jieMoment's own cache comment above for the full story - this is the much
// bigger half of the same fix). Building `spans` here root-finds 3 years x 24 terms = 72 astronomical
// crossings (each its own 50-iteration bisection) EVERY call - and unlike jieMoment (2-3 calls per
// hour block), this runs once per castQmdjChart call, i.e. once per hour block, so a single 12-block
// Hourly-tab day-switch was root-finding 12 x 72 = 864 crossings from scratch, the overwhelming majority
// of them for the exact same (year, term) pairs as the block right before it. Cached by center year `y`
// (all 3 years of that window at once, since QMDJ_24_TERMS is a plain array so per-entry keying would
// need year+index anyway) - a repeat call for the same `y` becomes an array lookup instead of 72 root-
// finds.
const __qmdjTermSpansCache = new Map();
function computeQmdjTermSpansForYear(y) {
  const cached = __qmdjTermSpansCache.get(y);
  if (cached) return cached;
  const spans = [];
  [y - 1, y, y + 1].forEach(yr => {
    QMDJ_24_TERMS.forEach((t, idx) => {
      const approx = Date.UTC(yr, t.m - 1, t.d, 12, 0);
      spans.push({ ...t, idx, moment: new Date(findSolarLongitudeCrossing(approx, t.deg)) });
    });
  });
  spans.sort((a, b) => a.moment - b.moment);
  __qmdjTermSpansCache.set(y, spans);
  return spans;
}
function findQmdjTerm(birthMomentUTC, dayGanzhi) {
  const y = birthMomentUTC.getUTCFullYear();
  // Build ordered term moments spanning prev-Dec .. this year .. next-Jan for boundary safety.
  // PRECISION FIX: each term's moment is root-found astronomically for the SPECIFIC year (same fix as
  // jieMoment) instead of read off a fixed multi-year average date.
  const spans = computeQmdjTermSpansForYear(y);
  let governing = spans[0];
  for (const s of spans) { if (s.moment <= birthMomentUTC) governing = s; else break; }
  const yuanIdx = Math.floor(mod(dayGanzhi, 15) / 5);
  const ju = governing.ju[yuanIdx];
  const daysSince = Math.floor((birthMomentUTC - governing.moment) / 86400000);
  return { name: governing.name, dun: governing.dun, ju, yuanIdx, daysSince };
}

// Equation of Time (EoT): the difference between apparent (sundial) solar time and mean solar time,
// caused by Earth's elliptical orbit and axial tilt. Standard NOAA approximation, accurate to ~1 minute.
// Needed for a fully precise True Solar Time correction (longitude alone is not enough near hour
// boundaries), consistent with the traditional method's own use of EoT.
function equationOfTimeMinutes(y, m, d) {
  const N = Math.floor((Date.UTC(y, m - 1, d) - Date.UTC(y, 0, 1)) / 86400000) + 1;
  const B = (2 * Math.PI / 365) * (N - 81);
  return 9.87 * Math.sin(2 * B) - 7.53 * Math.cos(B) - 1.5 * Math.sin(B);
}

function getBaZiPillars(yy, mm, dd, hh, min, lon, tz) {
  const y = Number(yy), m = Number(mm), d = Number(dd);

  // True solar time correction (longitude + timezone + Equation of Time), consistently used for
  // Year/Month/Hour boundaries and for Da Yun.
  let totalMinutes = (hh * 60) + min + ((lon * 4) - (tz * 60)) + equationOfTimeMinutes(y, m, d);
  let adjHh = Math.floor(totalMinutes / 60);
  let adjMin = totalMinutes - (adjHh * 60);
  let dayOffset = 0;
  if (adjHh < 0) { adjHh += 24; dayOffset = -1; } else if (adjHh >= 24) { adjHh -= 24; dayOffset = 1; }

  let birthMoment = new Date(Date.UTC(y, m - 1, d, adjHh, adjMin));
  birthMoment.setUTCDate(birthMoment.getUTCDate() + dayOffset);
  // A solar term (jieMoment) is a real instant in UTC, so it must be compared with the real instant of birth.
  // True solar time (birthMoment) still decides the Day and Hour pillars below. Comparing the two directly
  // moved every year/month changeover early by the birthplace's UTC offset (8 hours for Singapore).
  const realBirthMomentUTC = computeRealBirthUTCMoment(y, m, d, hh, min, tz);
  const by = realBirthMomentUTC.getUTCFullYear(), bm = realBirthMomentUTC.getUTCMonth() + 1;

  // BUG (Year Pillar) FIX: the BaZi year switches at Li Chun (~Feb 4), not 1 January.
  const lichunThisY = jieMoment(by, 2);
  const yearForPillar = (realBirthMomentUTC < lichunThisY) ? by - 1 : by;
  const yearStemIdx = mod(yearForPillar - 4, 10); const yearBranchIdx = mod(yearForPillar - 4, 12);

  // BUG (Month Pillar) FIX: the BaZi month switches at each of the 12 Jie, not the 1st of the
  // Gregorian month. Find the most recent Jie at/before the true-solar birth moment.
  let candidateKey = bm;
  let candidateMoment = jieMoment(by, candidateKey);
  if (realBirthMomentUTC < candidateMoment) { candidateKey = bm - 1; candidateMoment = jieMoment(by, candidateKey); }
  const govKey = ((candidateKey - 1) % 12 + 12) % 12 + 1;
  const monthBranchIdx = JIE_MONTH_BRANCH[govKey];
  const solarMonthNumber = mod(monthBranchIdx - 2 + 12, 12) + 1; // 1 = Yin/Tiger month (starts at Lichun)
  const month1Stem = mod(2 * ((yearStemIdx % 5) + 1), 10); // Five Tiger Escape (五虎遁) rule
  const monthStemIdx = mod(month1Stem + (solarMonthNumber - 1), 10);

  // Day Pillar - a continuous 60-day cycle, unaffected by solar terms
  const epochDay = Math.floor(Date.UTC(y, m - 1, d) / 86400000) + dayOffset;
  const dayGanzhi = mod(epochDay + 17, 60);
  const dayStemIdx = mod(dayGanzhi, 10); const dayBranchIdx = mod(dayGanzhi, 12);
  const hourBranchIdx = mod(Math.floor(mod(adjHh + 1, 24) / 2), 12);
  // 晚子时: from 23:00 the day pillar stays, but the Zi hour's stem is reckoned from the following day.
  const hourStemIdx = mod(((dayStemIdx + (adjHh === 23 ? 1 : 0)) * 2) + hourBranchIdx, 10);

  // birthMomentUTC is the real UTC instant: planets, the Ascendant and solar terms are all positioned by it.
  // trueSolarMoment is the local true-solar clock reading written in UTC fields - for the calendar day/hour only.

  return { dayGanzhi, dayStemIdx, dayBranchIdx, yearStemIdx, yearBranchIdx, yearForPillar, monthStemIdx, monthBranchIdx, hourStemIdx, hourBranchIdx, adjHh, birthMomentUTC: realBirthMomentUTC, trueSolarMoment: birthMoment, realBirthMomentUTC, solarMonthNumber };
}

// ENHANCEMENT (requested directly: real Ascendant-based houses) - see the note above getBaZiPillars'
// return statement for why this must be a separate function from the true-solar-time birthMoment above.
function computeRealBirthUTCMoment(yy, mm, dd, hh, min, tz) {
  const y = Number(yy), m = Number(mm), d = Number(dd);
  const naive = new Date(Date.UTC(y, m - 1, d, Number(hh) || 0, Number(min) || 0));
  naive.setUTCMinutes(naive.getUTCMinutes() - Math.round(Number(tz) * 60));
  return naive;
}

// BUG (Da Yun) FIX: Exact Da Yun Calculation based on the 3-day time-scaling ratio, driven off the
// nearest Jie (solar term) to the real instant of birth (consistent with the BaZi month pillar), per the
// JiaZi-derived forward/backward direction.
// Fully dynamic per-profile: every input (date, time, gender, longitude, timezone) changes the result.
// Exact Jiao Yun (交运) instant from the REAL birth instant (realBirthMomentUTC) against the real astronomical Jie moments, with the
// same 3-days-per-year / 1-hour-of-gap-per-5-days conversion used above. calculateExactDaYun above deliberately works on
// true-solar-time relabelled as UTC (a documented app convention that also drives the pillars and the Da Yun table's ages); the
// yearly reading needs the decade to change at a real instant relative to the real month boundaries, so it uses this instead.
// Unrounded: the start is the exact moment, not the whole-year age shown in the Da Yun table.
// Life span of the gap to the Jie as years (360 days), months (30 days) and days, rounded to the nearest whole day.
function daYunSpan(dLife) {
  const total = Math.round(dLife), rem = total % 360;
  return { y: Math.floor(total / 360), mo: Math.floor(rem / 30), d: rem % 30 };
}
function computeRealJiaoYunStart(realBirthUTC, forward) {
  const refY = realBirthUTC.getUTCFullYear(), refM = realBirthUTC.getUTCMonth() + 1;
  const cands = [jieMoment(refY, refM - 1), jieMoment(refY, refM), jieMoment(refY, refM + 1)].sort((a, b) => a - b);
  const target = forward ? cands.find(c => c > realBirthUTC) : cands.slice().reverse().find(c => c <= realBirthUTC);
  const dLife = (Math.abs(target.getTime() - realBirthUTC.getTime()) / 3600000) * 5; // life days
  const { y, mo, d } = daYunSpan(dLife);
  const start = new Date(realBirthUTC.getTime());
  start.setUTCFullYear(start.getUTCFullYear() + y); start.setUTCMonth(start.getUTCMonth() + mo); start.setUTCDate(start.getUTCDate() + d);
  return start;
}
function calculateExactDaYun(yy, mm, dd, hh, min, isMale, isYangYear, lon = 103.8, tz = 8) {
    const forward = (isYangYear && isMale) || (!isYangYear && !isMale);

    // True solar time correction (mirrors getBaZiPillars so Da Yun and the Hour Pillar always agree)
    let totalMinutes = (hh * 60) + min + ((lon * 4) - (tz * 60)) + equationOfTimeMinutes(yy, mm, dd);
    let adjHh = Math.floor(totalMinutes / 60);
    let adjMin = totalMinutes - (adjHh * 60);
    let dayOffset = 0;
    if (adjHh < 0) { adjHh += 24; dayOffset = -1; } else if (adjHh >= 24) { adjHh -= 24; dayOffset = 1; }

    // The gap to a solar term is measured between two real instants (see getBaZiPillars)
    const realBirth = computeRealBirthUTCMoment(yy, mm, dd, hh, min, tz);
    const refY = realBirth.getUTCFullYear(), refM = realBirth.getUTCMonth() + 1;
    const thisMonthJie = jieMoment(refY, refM);

    let targetMoment;
    if (forward) {
        // Next Jie at or after birth
        targetMoment = (realBirth <= thisMonthJie) ? thisMonthJie : jieMoment(refY, refM + 1);
    } else {
        // Previous Jie at or before birth
        targetMoment = (realBirth >= thisMonthJie) ? thisMonthJie : jieMoment(refY, refM - 1);
    }

    // Step A: Total Time Gap in Hours (Ghours)
    const gapMs = Math.abs(targetMoment.getTime() - realBirth.getTime());
    const gapHours = gapMs / 3600000;

    // Step B: Convert Time Gap to "Life Days" (1 Hour of Gap = 5 Days of Life)
    const dLife = gapHours * 5;

    // Step C: Breakdown into Years, Months, Days - the same rounding as the Jiao Yun moment, so the two agree
    const { y: dyYears, mo: dyMonths, d: dyDays } = daYunSpan(dLife);

    const exactStr = `${dyYears} Yrs, ${dyMonths} Mths, ${dyDays} Days`;
    return { startAge: dyYears, exactStr, dyYears, dyMonths, dyDays, forward };
}

// Chinese name strokes (姓名学 Kangxi convention): a character counts as its Kangxi radical written in full plus its
// remaining strokes (氵 counts as 水, 4; 艹 as 艸, 6), numerals 一-十 count as their value, and a simplified character
// is counted in its traditional form. Source: Unicode Unihan database (kRSUnicode, kTraditionalVariant), used under
// the Unicode License, https://www.unicode.org/terms_of_use.html . One character per code point U+4E00-U+9FFF;
// stroke count = charCode - 35, 0 = not available. A traditional character outside this range is reported, never guessed.
const CN_STROKE_TABLE = "$%%*%%%&&&&&&'''''''((('(((((()))))***++$%&&'''''(*+,-$%&''((*,$$$%%%&&&&&&''(((())))*+,-$$$%,&&&&'''''()))))))))**++++++,,,,-.../000$%&')*+%&&&&'''(''()))**+++%&''))))***++,,,,,,-//0038%%&&&&''''''''''''''''''''(((((((((((((((((((((((((()))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))************************************************************+++++++++++++++++++++++++++++++++++++++++++++++++++++++++++++++++++++,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,-----------------------------------------------------------------------------.----................................................................//////////////////////////////////////////000000000000000000000000000000000000111111111111111111111111111111111111211222222222222222222222222222333333333333333444444444444345555556667888899:;%&'''())))))*******+++++,,,--...//0138%&')+,+')''())))*+++,-,-.0035%''''''(((())*+,,--.%''(())*+,,-------.13%(((()))))*******+++++,,,-----------.../////012222334%&&&'((())))*+++.//11%'((((()+,/%%%&&''''((((())))))))))))))******************+++++++++++++++++++++,,,,,,,,,,,,,,,----------------------./........////.0000000001111122222222222333334688::%&''(((())))))**********+*+++++++++++,,,,,,,,,,,,------.........////00000000011111122222344467%&''''''''((((()*+++,-..//02%'(..%(((())))***+,,,--...011123467%''*+,...-&&&''''(()())))++++++,,./8%''((((**+++.%&&'((())****+++++,,,.-00%''''((())))****++++,,,,,,----..../////.00111012246A%'''((())*+++../12%&'''''((()*+++++,,,,,--035&((((((((((((((((((((((((((()))))))))))))))))))))))))*********************************************************************+++++++++++++++++++++++++++++++++++++++++++++++++++++++++++++++++,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,------------------------------------------------------------------------................................................./................./..............///////////////////0/////////////////////////////////////////////////00000000000000000000000000000000000000000000000000000001111111111111111111111111111111111111111122111111122222222222222222222222222222222222222222121222222222233333333333333333333332333333334444444444444444444444455555555555555555666666666666777777777488888888889999999:89::;;;<<?&((('()))))))******************+++++++++,,------.....///./0000011112339=&''(((((()))))))))))))))))))**************************************++++++++++++++++++++++++++++++++++++++++++,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,------------------------,-------------............../..........................................////////////////////////////////////////0/////0/////00000000000000000000000000000000000000000111111111111111111111111111111111111111111222222222222222222222222222222333333333333333333344444444444556666666667778::;<&'()*****,,-..///011223&'()*+,,&*+,--15659&((()))++-../11112&&'''''((((((())))))))******+++++++-+++,,,,,,+,,----.....//////000111123359;&((())))))))))))))))))****,******************************++++++++++++++++++++++++++++++++++++++++++++,,,,,,,,,,,,,,,,,,,,-,,,,,,,,,,,,,,,,,,,,,,,,,,,,-----------------------------------.--------........-........................................................./////////////////////////0///////////////////////////////0000000000000000000000000000000/00000111111111111111111111111111111222222222222222222222222222223333333333333333333444444444444444443444565555667777777888999:;;&&&&'())))*****+++++++++,,,---.../.0011133446779&(((()))))*********+++++++++++++++,,,,,-,,,,-------------------...........////////////00000000111111111112/2222334466678&()))***+,,---,...///12&''(((()))++,,,/001&&')))*****+,,//000244&''(()******+++++++,,,,,---------.....////11222245568;&')&'((((())))))))))))*********,***************+++++++++++++++++++++++++++++++++++++++++,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,------------------------------.........................................../////////////////////////0///////////////////000000000000000000000000011111111111111111111111122222222222222222222222333333333333333334444644445556667777777898899999:9:::&%&))**..2&((())*,,-/0&&&'*+,,,,,-/&'''(((()))********++++++++++++,,,,,,,,,,,----------...........///////////1/0000002111111111212222222222333344455567&())+++0&'(,/&(((()))**************+++*+++++++,,,,,,,---------.............///////100000/0011111111111122222222222233333356677789<&)**++,,,-&''()***+,,-2&'()))/0&'''(())))****++++++++++,,,,,----....../////0000111222233459:&&()++,./0033556=&***,,--..../01129&))******+++++++++,,,,,,,,,------,-..../.........////////00000121122222233446778''(())))******************++++++++++++++++++++++++++++++++++++++++++,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,--------------------------------------------------------------..................................................////////////////////////////////////////////////////////////////00000000000000000000000000000000000000000000000000000001111111111111111111111111111111111111111111222222222222222222222202222222222222222222222222222222233333333333333333333333333333333333333333334444444544444444444444444444444445555555555555555555566666666666677778889999:::;;<<?'((()))))***++++,-....//000000/111111222324549'''(***++++,,,----.//'''(*)))))))********+*************+++++++++++,+++++++++++++++++++++++++++++++++++++++++++++,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,--------------------------------------------------------------............................................................./////////////////////////////////////////////////////////////////////////////0///////////0000000200000000000000000000000000000000000000000000000000000000000000001111111111111111111111011111111111111111111311111111111111111111111112222222222232222222222222222222222222222222222222222222222332333333333333333333333333333333333333333333333333333444444444443444444444444444444444444555555655555555555566666666666666666666677777777778788888888999:::::::;::;;;;<<='),/3''))*****+++,,,,,,-------...............///////////////00/0001112222222233334445677'*+--....//0368:'*--../001134'(++++,,..//00123445<'+++,,,,------...-.....//00001133456667'(,.0'(())))))))*********+++++++++++++++++++++++++++++++++,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,-----------------------...................//////////////////////////0000000000000/0000000011111111111111122222222222222233333333333333333333334444444444554556666667777778:::;;<'())**+,-.-.../////01138')++++,,,.----......////00133557''((((((()))))))))))))))))))**************************************+++++++++++++++++++++++*++++++++++++++++++++++++++++++++++++++++++++,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,-----------------------------------------------------------------------------------------........................................................................................////////////////////////////////////////////////////////////////////////////////////////////////////////////000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000010011111110111011111111111111111111111111111111111111111111111111111111111111111111111112222222122222222222222222222222222222222222222222222222222222222222222222222122233333333333333333333333333333333333333333333333333323333333333333323333333344444444444444444444444444444444444444444444445555555555555555555555555555555566666666666666666666666666667777676777777777988888888888888999999899::::;;;<<<<<<==??'))+*+++,,,-------.......///////0000000001111122222233333334445569'()*++++,,--//000012235'()*+++++,,,,,,----........///////001111122222333334445668'+,,-....//000001122336:''()**++0'),,,-4'**++,,---------....////////00000001222233333444569='(()+'()))**+++,,,,,-------../////011''((((')))))))))))))))***************************++++++++++++++++++*+++++++++++++++++++++++++++++++++++++++++++++++++++,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,-,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,--------------.--------.---------------------------------------------------------------.................................................................../................/////////////////////////////////////////////////////////////////////////////////////////0////////////////////00/00000000000000000000000000000000000000000000000000000000000000000000000000000000000000000/00000000000010000000000011111111111111111111111111111111111111111111111111111111111111021111111111111211101111111111112222222222222222222222222222222232222222122222222222222222222222222222222222222222322222222222222223333333333333333333333333333333333333333333333333353333333333333333333333334333344444444444444444444444444444444444444444444444444344455455555555555555555555555555557555556666666666666666666666666666777777777777777777777777778888888888888888888999999999999>99::::::::;;;;<<<<<==>>>??CD''())))))*************++++++)+++++++++++++++++++++++,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,-------------------------------------------...................................../....////////////////////////////////////////000000000000000000000000001000000000000000000/0000000000101111111111111111111111111111111222222222222122222222222222233333333333333333333333333333333333333333444444444444444444444444455555555555566666667666777777677788899999::;<<<?@D''++,,,-/125')+-0',.1'+,-0124'+,,///00000112226'/'')))*****++++++++,,,,,,,,,-----....././/////////000000111111222233334666666779;>''())********++++++++++++++++,,,,,,,,,,,,,,,,,,,,,,--------------------.................//////////////////////////////00000000/0000000000000001111111011211111132222222222333333333333333444444444555555566667778899:;;;(,-..()'))****++++++++++,,,,,,,,,,,,,,,,,,,,,,--------------------------------.................................////0/////////////////.//////////000000000010000000000000000000000000000001111111111111111111111111111111111122222222222222222222222223333333333333333333343444434444444444444454455555555555555556666666666666677777777788888889999:::;<(+--.0369;(*++,,,,,,,,,---...////000001111122233333444455568(+,..00(,-..///1(()**,,/(((((()****+*+++++++++,,,,,,,,,,,,,,-------------.........//////.1///0000001112233344566799(+-//11(*****+++++++++,,,,,,,,,,,,,,,----------,---------------............./////////////////////00000000000000000000000000011111111111111111122222212222222122223333333333333333333344444444443444455555555555555556667677788888999::;;=?A(+,,,//())****+,,,,-----..../////0002222233344445556778:(+--.//0111123457(**+,,,,,,---------.......//./00011112333444557(*++++++,,,,,,,,,,,,,,,,,,,,,,,,-------------------------------..................-/.////////////////0000000000000001000000000000111111111111111111111111122222222222223333333333333333444444444444444444445555555555566666666777778888:;=;<<=(,-//0<(*++,,,-..//04467(***+++++++++++,,,,,,,,,,,,,,,,,,,,,,,,,,,-------------------------------------..........................////////////////////////////0000001000000000000000000000000000000111111111111111111101111111112222222122222222222222222222222233233333332333333333344444444444444444444444555555555555555556666666666677777777777888888889::;<(()*++++++,,,,,,,,,,,--------------------.../........./////////00000000000/001111111111111111111222222222233344444555566799:;;(,,./0(*****+++++++,,,,,,,,,,,,,-------------------------..............///////.////////00000000000000000000000111111111111112222222222222222333334133333333444444444444555556666666677779:;9()**++++,,,,,,,,-----------.......////////000000000011111122222223333333334444445567889(**++,,,,,,,,-------...//////00001131134445779)++,,,,,,,,/-----------------.........................................///////////////////////////////00000000000000000000000000000000000111111111111111111111111111111111111111111122222222222222222222022222222322222222223333333333333333333333333333444444444444444444444444444444444344434455555555555555555555555555566666666666666667777777777777888887799999999999:::::::<;<<<<==AC)+++,,,,,,,,,,,,---------------............/////.//////////00000000111111111101222222222222233333333334444444444555554666667779899:<>))**++++,,,,,,,,,,------------------------------.....................................//////////////0////////////////////////////0000000000000000000000000000000000001111111111111111111111111111111111111111111111111111111211222222222222222222222222222222222222222222222222223333333333333333333333333333333334444444444444444444444444444444544644555555555555555555555555656666666665666666666777777777888888888888899::::;<<<<>>@)+,,,,,,,,,,,----------,--------..................///////////////00000000011111111111111111111111112222222222222222222222233333333333344444445555666669)+,--.-.///113444555667899;))),,,,---......../00011111111222122333344445555567777:<<)*+,,,,,---.----......///00000000122222335556666788),,-------............////////00011111112222222223333444445555546677)')---...//),,,,,)+,-----....../001112233344557899)*+,,-----------...........///////00001111111/111222222223354444455556777799)'---00011)*+++++,,,,,,,,,,,,,,,,,---------------------------------...........................................////////////////////////////.///////////00000000000000000000000000000000000011111111111111111111111111111111112222222222222222222222222222222222223333333333333333333444444444444444444255555555555555555566666666666666666666667777777889889999:;;<<<)++/144)*--///23),////013)++,--.//0312356)+++-./11122356)/01)+,,,,-------------..........////00000000001111222222233333444455566666777789:;)*+4)-.16;))*++++++++,,,,,,,,,,,,,,,,,,,,,---------------------------------------.----------------................................................................../...///////0/////0//////////////////////////-////////////////////1///////////////////////0////00000000000000000000000000000000000000000000000000000000000002000000000000000011111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111222222222222222222222222222222222222222222222212222222222222222222222222222222222222222222222222222222233333333333333333333333333333333333333333333333333333333333333333333333333333333333333344444444444444444444444444444444444444444444444444444444444444444444444444444444444444555555555555555555555555555555555555555555555555555555555666666666666666666666666666666666666666666666666666766676777777777777777777777777777777777777788888888888888888888888888988888889999999999999999999999999999:99:::::::::::::9:7::::::::::::<;;;;;;<<<<<<<<<<====>>>>@BB)++,----......///001122333445=)*++++++,,,,,,,,,,,,,,,,,----/----------------------------------.-...................................//////0//////////////////////////////000000000000000000000000000000000001111111111111111111011111111111111111111111111011111222222222222222222222222222222222222222222222322222223333333333333333333333333333333333333333344444444444444444444444444444444444444444555555555555552555555555555555555556666666666656666666666665677777777778888888888899999999:::::::8;;;;;;<=>>?),,--.////8;),,-.....////022223333;))+,,,,,,,---------------------------......................................././////////////////////////0000000000000000000000000000211111111111111111111111111111122222222222222222222222223333333333333333333334344444444444444444555555555555554566666666666667777778888889999::;;;<<<<<:))),.//0566:<*,--......////,/0011111222233333444445555666667778899<*,-..,///01223455*,,.....//0//000000000111122223344566777899::<**,,,,,,,------------------........................./////////////////////////////////////////////00000000000000000000000000000000000000000011111111111111111111101111111111111122222222222222222222222222222222222222222222333333333333332333333333333333333333333334444444444444444444444444444444555555555555555555555555555566666666666666766666666666666677777777777777777777778888888888899999999:::::::::::;;;;;;<<<==>>>@*,,,,,------------...............//////////////////000000000000000000000001111111111111222222222222222222223333333333333333333344444444455555666666777;*-...012444569:*--.00222457<>?*+-......////0000011113333444445576*---..//////00000001112233334445556<>*,,,----..........///////////////////000000000000011111111112222222222222222222233333333344444444555555556666666777888889999::;<*,,,--.............////////////000000000001111222222222223344445666677;*../00013334**,,,,---.......////////////0000000001111112222222222333466666788:=*,----...0........//////////////////////////0000000000000000000000/00000011111111111111111112222222222222222222222222222322223333333333233333333333444444444444445555555555555555555566666656666666666666666657777777778888889999999::::::;;;;<<<<<==?>>*-.../00111222222233455666678;>*+,,--------............../////////0////////////////00000000000000011111111122222222222222222222222333333333333333344444444455555556666666677777788888999::>*+,---.....///////////0000000011122222222333333444566*//000111233333345678*-026**+,,,,,,------------......................////////////.///////000000000000000000000001111111111111111111111111111122222222222222222222333333333333333333333333333344444444444444555555555555656666666667777777776887999:;==*,,----------...............///////////////00000000000000000000001011111111111111111111222222222222222223333333333333333334444444444444555555555555556666666666666777778899999::;:;<<<==*,,-------............///////00000000000011111111111111222222222222233333333333444444444444455555555666667777777888:;;;;<<==>*+.//7*,./5++,,--------------..........................////////////////////////////////////////////////000000000000000000000000000000000000000000000000000000000000000000000000111111131111111111111111110111111111111111111111111111111111122222222222222222222222222222222222222222222222222222222222222222222233333333333333333333333333333333333333333333333334333333333333333333333333333333434444444444444444444444444444444444444444444444444444444444444445555555555555555555555555555555556555555555555555555555566666666666666666666666666666666666666666666666666678777767777777777777777777777777777777777777777777777788888888888888888888888889999999999999999999::::::::::::::::::9;;;;;<<<<<<<=======>>>>>???@@+,,-----...........////////////////////////000000000000000000000000000000011111111111111111111111111111111111111111222222222222222222222222222222333333333333333333333333333344444444444444444444555555555555555566666666666777777777778888889::<<++./0379++,,---...../////////////00000000011111111112222222222334333333333334444444444444555555555666667777888889+,-.....////////001111111112222333333333344444555568++--.....//////////////////0000000000000000000111111111111222232222222222222223333333333333333344444444444444444444545555555556666666677778888889999999:;<+34+-----..////////0000000111233455555555556668;;?+...////////00000000000111222222222333333333333344444444455555666666667777777888888899999:;;;;;;;<=>>>>@J++//001112335+/26,,1238:,.///////0000000011111111111112222222222223333333444444445555555555555556666666777788889999::;;;=A,/11222344455555766667889;;,/14556,02346,001135566777:,.../////00000000001111111222222222332222222333333333333333335444444444444555555555556666666667777788888999::::;<<>>,..////00000000011112222222333333345555556666889:;=,//001111122334455566666677778888889>>,/11145656788,8>,,,....////00000000001111111211111222222222222222233333333334443444444444444555555555555656666666666677777778888888888999999:::<==??B,..//000000011111122222222333333444455655666667788B,.4,0111333444556678:>-//00000001111111111111111112222222222222222222222222333333333333333333544444444444444445555555555555555666666666666666666666777777777777777788888888888888899999999999999:::::::;;;====>>>>??@A-/000111122222222222233333333344444455555556666677778889;=>>-/000001112222223333344555666677777778889::::;<=--1259:-/0011111111222222222233333334444444555535666666677778888899998:::;;<>-123579;;>->@-345567889-01111122223445555557888899;;;.0000111122222222222222222222222333333333333333333333333333333344444444443444444444444444445555545555555555555555555555555666666666666666666666666666666666677777675777777777777777777777777777777888878888888888888888999999999999999999999999:::::::::::::::::::;;;;;;;;;;;;<;;;<<<<<======>>@AD.01222223333333333333444444444444444555555555555566666666666666677877777777777778888888999999999::::;;;;<./0000000000111111222222222222222222232222333333333333333333333333333333444444444444444444444444444445555555555555555555555555555666666666666666666666666666666666666666666767777777777777777777777777788888888888888888888888888888889888899999999999999999::::::::::::::::::::::::;:::;;;;;;;;;;;;;;<<<<<<<<==>>>???@@AA.0011122222333333333333344444444455555555566666666666677787777888888889999::::;;;;<<??.236788;;7.0002233334445555566666667777889:;<?BD..1222233344556679@267.112567;//3344455</249//2333332444445556677777778888899:::<=>?/346004555668::<<=45<02223005568888:;;<0044455555555677789999::::?13344669::;;<>G14568:1:234566677777777777888888999:::::;;;;;;<<<<??F245677778899;;356678999CDS39938?3489<==23-6,/38>0'(53%''*()+64201;05/-5,+**050,.28*/252*,/03;:>7/8E125:;B>@44-0033,193557995550/0";
// Simplified -> traditional pairs. Characters that are standard traditional forms in their own right (于, 范, 余,
// 沈 ...) are deliberately not converted.
const CN_TRADITIONAL_PAIRS = "与與专專业業丛叢东東丝絲严嚴丧喪临臨为為丽麗举舉乌烏习習乡鄉书書买買亚亞产產亩畝亲親亵褻亸嚲亿億仑侖仓倉们們伛傴伞傘伟偉传傳伡俥伣俔伥倀伦倫伧傖伪偽伫佇佥僉侣侶侥僥侦偵侧側侨僑侪儕侬儂俣俁俨儼俩倆俪儷俫倈俭儉债債倾傾偾僨偿償傥儻傧儐储儲傩儺兖兗兰蘭关關兴興兹茲养養兽獸冁囅冈岡写寫军軍农農冯馮决決冻凍净凈凛凜凫鳧凯凱击擊凿鑿刍芻则則刚剛创創刬剗刭剄刽劊刿劌剀剴剂劑剐剮剑劍剥剝务務劢勱劲勁勋勛勚勩匦匭匮匱华華协協卖賣卢盧卤滷卫衛厅廳厌厭厍厙厐龎厕厠厢廂厣厴县縣叁叄叆靉叇靆发發变變叹嘆叽嘰吕呂吗嗎吣唚吨噸启啓呐吶呒嘸呓囈呕嘔呖嚦呗唄员員呙咼呛嗆呜嗚咙嚨咛嚀咝噝哑啞哒噠哓嘵哔嗶哕噦哗嘩哙噲哜嚌哝噥哟喲唛嘜唝嗊唠嘮唡啢唢嗩唤喚啧嘖啬嗇啭囀啮嚙啯嘓啴嘽啸嘯喷噴喾嚳嗫囁嗳噯嘘噓嘤嚶噜嚕嚣囂团團囱囪围圍囵圇国國圆圓圣聖圹壙场場坚堅坜壢坝垻坞塢坟墳坠墜垄壟垅壠垆壚垒壘垦墾垩堊垫墊垭埡垯墶垱壋垲塏垴堖埘塒埙塤埚堝埯垵堑塹塆壪墙墻壶壺壸壼处處备備夹夾夺奪奁奩奂奐奋奮奖奬奥奧奨奬妆妝妇婦妈媽妩嫵妪嫗妫媯娅婭娆嬈娲媧娴嫻婳嫿婴嬰婵嬋婶嬸媪媼媭嬃嫒嬡嫔嬪嫱嬙嬷嬤学學宠寵审審宪憲宫宮宽寬寝寢寻尋导導将將尘塵尧堯尴尷层層屃屓屉屜屦屨屿嶼岂豈岖嶇岗崗岘峴岙嶴岚嵐岛島岭嶺岽崬岿巋峃嶨峄嶧峡峽峣嶢峤嶠峥崢崂嶗崃崍崄嶮崭嶄嵘嶸嵚嶔嵝嶁巅巔巩鞏巯巰币幣帅帥帏幃帐帳帜幟带帶帧幀帱幬帻幘帼幗庆慶庑廡库庫庞龐废廢庼廎廪廩异異弑弒张張弥彌弪弳录録彝彞彟彠彨彲彻徹径徑徕徠忆憶忏懺忧憂忾愾态態怂慫怃憮怄慪怅悵怆愴总總怼懟怿懌恳懇恶噁恸慟恹懨恺愷恻惻恽惲悦悅悫愨悬懸悭慳悮悞悯憫惊驚惨慘惫憊惬愜惭慚惮憚惯慣愤憤愦憒慑懾慭憖懑懣懒懶懔懍戆戇戋戔戗戧戬戩戯戱扩擴扪捫扫掃扬揚扰擾抚撫抟摶抠摳抡掄抢搶护護拟擬拢攏拣揀拥擁拦攔拧擰拨撥择擇挚摯挜掗挝撾挞撻挠撓挢撟挣掙挤擠挥揮挦撏捝挩捞撈损損捡撿换換捣搗掳擄掴摑掸撣掺摻掼摜揽攬揿撳搀攙搁擱搂摟搅攪摄攝摅攄摇搖撄攖撵攆撷擷撸擼撺攛擞擻攒攢敌敵敛斂敩斆斓斕斩斬旧舊旸暘昙曇昽曨显顯晓曉晔曄晕暈晖暉暂暫暧曖杀殺杂雜条條来來杨楊杩榪枞樅枢樞枣棗枥櫪枧梘枨棖枪槍枫楓枭梟柠檸柽檉栈棧栉櫛栊櫳栋棟栌櫨栎櫟栏欄树樹样樣桠椏桡橈桢楨档檔桤榿桥橋桦樺桧檜桨槳桩樁桪樳梼檮梾棶梿槤检檢棁梲棂欞椁槨椝槼椟櫝椠槧椢槶椤欏椫樿椭橢椮槮榄欖榅榲榇櫬榈櫚榉櫸槚檟槛檻槟檳槠櫧横橫樯檣樱櫻橥櫫橱櫥橹櫓橼櫞檩檁欧歐歼殲殁歿殇殤残殘殒殞殓殮殚殫殴毆毁毀毂轂毕畢毙斃毵毿氇氌氢氫氩氬氲氳汇匯汉漢汤湯沟溝沣灃沤漚沥瀝沦淪沧滄沨渢沩溈泞濘泶澩泷瀧泸瀘泺濼泻瀉泼潑泽澤泾涇洁潔浃浹浆漿浇澆浈湞浉溮浊濁测測浍澮济濟浏瀏浐滻浑渾浒滸浓濃浔潯浕濜涝澇涞淶涟漣涠潿涡渦涢溳涣渙涤滌润潤涧澗涨漲涩澀渌淥渍漬渎瀆渐漸渑澠渔漁渖瀋渗滲湿濕溁濚溃潰溅濺溆漵溇漊滗潷滞滯滟灧滠灄满滿滢瀅滤濾滥濫滪澦潆瀠潇瀟潋瀲潍濰潜潛潴瀦澛瀂澜瀾濑瀨濒瀕灏灝灭滅灵靈灿燦炀煬炜煒炝熗炼煉炽熾烁爍烂爛烃烴烦煩烧燒烨燁烫燙焕煥焖燜焘燾煴熅爱愛爷爺牍牘牦氂牵牽牺犧犊犢状狀犷獷犸獁狈狽狝獮狞獰狭狹狮獅狰猙狱獄狲猻猃獫猎獵猡玀獭獺玑璣玙璵玚瑒玛瑪玮瑋现現玱瑲玺璽珑瓏珰璫珲琿琎璡琏璉琐瑣瑶瑤瑷璦瑸璸璎瓔瓒瓚瓯甌畅暢畴疇疖癤疗療疟瘧疠癘疡瘍疬癧疭瘲疮瘡疯瘋痈癰痉痙痖瘂痨癆痪瘓痫癇瘅癉瘆瘮瘗瘞瘪癟瘫癱瘾癮瘿癭癞癩癣癬癫癲皑皚皲皸盏盞盐鹽监監盗盜盘盤眍瞘眬矓睁睜睐睞睑瞼瞆瞶瞒瞞瞩矚矶磯矾礬矿礦砀碭码碼砖磚砗硨砚硯砜碸砺礪砻礱砾礫础礎硁硜硕碩硖硤硗磽硙磑硚礄硵磠硷礆碛磧碜磣祃禡祎禕祯禎祸禍禄祿禅禪离離积積秽穢秾穠稆穭税稅稣穌穑穡窍竅窎窵窑窯窜竄窝窩窥窺窦竇窭窶竖竪竞競笃篤笕筧笺箋笼籠笾籩筚篳筛篩筜簹筝箏筹籌筼篔签簽简簡箓籙箦簀箧篋箨籜箪簞箫簫篑簣篮籃篯籛簖籪籁籟类類籼秈粝糲粤粵粪糞糁糝紧緊絷縶纟糹纠糾纡紆红紅纣紂纤縴纥紇约約级級纨紈纩纊纪紀纫紉纬緯纭紜纮紘纯純纰紕纱紗纲綱纳納纴紝纵縱纶綸纷紛纸紙纹紋纺紡纻紵纼紖纽紐纾紓线綫绀紺绁紲绂紱练練组組绅紳细細织織终終绉縐绊絆绋紼绌絀绍紹绎繹经經绐紿绑綁绒絨结結绔絝绕繞绖絰绗絎绘繪给給绚絢绛絳络絡绝絕绞絞统統绠綆绡綃绢絹绣綉绤綌绥綏绦縧继繼绨綈绩績绪緒绫綾绬緓续續绮綺绯緋绰綽绱緔绲緄绳繩维維绵綿绶綬绷綳绸綢绹綯绺綹绻綣综綜绽綻绾綰绿綠缀綴缁緇缂緙缃緗缄緘缅緬缆纜缇緹缈緲缉緝缊緼缋繢缌緦缍綞缎緞缏緶缐線缑緱缒縋缓緩缔締缕縷编編缗緡缘緣缙縉缚縛缛縟缜縝缝縫缞縗缟縞缠纏缡縭缢縊缣縑缤繽缥縹缦縵缧縲缨纓缩縮缪繆缫繅缬纈缭繚缮繕缯繒缰繮缱繾缲繰缳繯缴繳缵纘罂罌罚罰罴羆羁羈羟羥翘翹翙翽翚翬耢耮耧耬耸聳聂聶聋聾聍聹聩聵聪聰肃肅肠腸肤膚肾腎肿腫胀脹胁脅胧朧胨腖胪臚胫脛胶膠脏臟脐臍脑腦脓膿脱脫脶腡脸臉腘膕腻膩腽膃腾騰臜臢舆輿舣艤舰艦舱艙舻艫艰艱艺藝节節芈羋芗薌芜蕪苁蓯苇葦苈藶苋莧苌萇苍蒼苎苧苧薴茎莖茏蘢茑蔦茔塋茕煢茧繭荙薘荚莢荛蕘荜蓽荝萴荞蕎荟薈荠薺荡盪荤葷荥滎荦犖荧熒荨蕁荩藎荪蓀荫蔭荬蕒荭葒荮葤药葯莱萊莲蓮莳蒔莴萵莶薟获獲莸蕕莹瑩莺鶯莼蒓萚蘀萤螢营營萦縈萧蕭萨薩蒇蕆蒉蕢蒋蔣蒌蔞蒏醟蓝藍蓟薊蓠蘺蓣蕷蓥鎣蓦驀蔷薔蔹蘞蔺藺蔼藹蕰薀蕲蘄蕴藴薮藪藓蘚虏虜虑慮虚虛虮蟣虽雖虿蠆蚀蝕蚂螞蚃蠁蚬蜆蛊蠱蛎蠣蛏蟶蛱蛺蛲蟯蛳螄蛴蠐蜕蛻蜗蝸蝇蠅蝈蟈蝉蟬蝾蠑螀螿螨蟎蟏蠨衔銜衬襯袅裊袆褘袭襲袯襏装裝裆襠裈褌裢褳裣襝裤褲裥襇褛褸褝襌褴襤襕襴见見观觀觃覎规規觅覓视視觇覘览覽觉覺觊覬觋覡觌覿觍覥觎覦觏覯觐覲觑覷觞觴触觸觯觶訚誾詟讋誊謄讠訁计計订訂讣訃认認讥譏讦訐讧訌讨討让讓讪訕讫訖讬託训訓议議讯訊记記讱訒讲講讳諱讴謳讵詎讶訝讷訥许許讹訛论論讻訩讼訟讽諷设設访訪诀訣证證诂詁诃訶评評诅詛识識诇詗诈詐诉訴诊診诋詆诌謅词詞诎詘诏詔诐詖译譯诒詒诓誆诔誄试試诖詿诗詩诘詰诙詼诚誠诛誅诜詵话話诞誕诟詬诠詮诡詭询詢诣詣诤諍该該详詳诧詫诨諢诩詡诪譸诫誡诬誣语語诮誚误誤诰誥诱誘诲誨诳誑说說诵誦诶誒请請诸諸诹諏诺諾读讀诼諑诽誹课課诿諉谀諛谁誰谂諗调調谄諂谅諒谆諄谇誶谈談谉讅谊誼谋謀谌諶谍諜谎謊谏諫谐諧谑謔谒謁谓謂谔諤谕諭谖諼谗讒谘諮谙諳谚諺谛諦谜謎谝諞谞諝谟謨谠讜谡謖谢謝谣謠谤謗谥謚谦謙谧謐谨謹谩謾谪謫谫謭谬謬谭譚谮譖谯譙谰讕谱譜谲譎谳讞谴譴谵譫谶讖豮豶贝貝贞貞负負贠貟贡貢财財责責贤賢败敗账賬货貨质質贩販贪貪贫貧贬貶购購贮貯贯貫贰貳贱賤贲賁贳貰贴貼贵貴贶貺贷貸贸貿费費贺賀贻貽贼賊贽贄贾賈贿賄赀貲赁賃赂賂赃贓资資赅賅赆贐赇賕赈賑赉賚赊賒赋賦赌賭赍賫赎贖赏賞赐賜赑贔赒賙赓賡赔賠赕賧赖賴赗賵赘贅赙賻赚賺赛賽赜賾赝贋赞贊赟贇赠贈赡贍赢贏赣贛赪赬赵趙趱趲趸躉跃躍跄蹌跞躒践踐跶躂跷蹺跸蹕跹躚跻躋踌躊踬躓踯躑蹑躡蹒蹣蹿躥躏躪躜躦车車轧軋轨軌轩軒轪軑轫軔转轉轭軛轮輪软軟轰轟轱軲轲軻轳轤轴軸轵軹轶軼轷軤轸軫轹轢轺軺轻輕轼軾载載轾輊轿轎辀輈辁輇辂輅较較辄輒辅輔辆輛辇輦辈輩辉輝辊輥辋輞辌輬辍輟辎輜辏輳辐輻辑輯辒輼输輸辔轡辕轅辖轄辗輾辘轆辙轍辚轔辩辯辫辮辽遼达達迈邁运運进進违違连連迟遲迳逕逦邐遗遺遥遙邓鄧邝鄺邬鄔邮郵邹鄒邺鄴邻鄰郏郟郐鄶郓鄆郦酈郧鄖郸鄲酂酇酝醖酦醱酱醬酽釅酾釃酿釀释釋鉴鑒錾鏨钅釒钆釓钇釔针針钉釘钊釗钋釙钌釕钍釷钎釺钏釧钐釤钑鈒钒釩钓釣钔鍆钕釹钖鍚钗釵钘鈃钙鈣钚鈈钛鈦钜鉅钝鈍钞鈔钟鍾钠鈉钡鋇钢鋼钣鈑钤鈐钥鑰钦欽钧鈞钨鎢钩鈎钪鈧钫鈁钬鈥钭鈄钮鈕钯鈀钰鈺钱錢钲鉦钳鉗钴鈷钵缽钶鈳钷鉕钸鈽钹鈸钺鉞钻鑽钼鉬钽鉭钾鉀钿鈿铀鈾铁鐵铂鉑铃鈴铄鑠铅鉛铆鉚铇鉋铈鈰铉鉉铊鉈铋鉍铌鈮铍鈹铎鐸铏鉶铐銬铑銠铒鉺铓鋩铔錏铕銪铖鋮铗鋏铘鋣铙鐃铚銍铛鐺铜銅铝鋁铞銱铟銦铠鎧铡鍘铢銖铣銑铤鋌铥銩铦銛铧鏵铨銓铩鎩铪鉿铫銚铬鉻铭銘铮錚铯銫铰鉸铱銥铲鏟铳銃铴鐋铵銨银銀铷銣铸鑄铹鐒铺鋪铻鋙铼錸铽鋱链鏈铿鏗销銷锁鎖锂鋰锃鋥锄鋤锅鍋锆鋯锇鋨锈銹锉銼锊鋝锋鋒锌鋅锍鋶锎鐦锏鐧锐銳锑銻锒鋃锓鋟锔鋦锕錒锖錆锗鍺锘鍩错錯锚錨锛錛锜錡锝鍀锞錁锟錕锠錩锡錫锢錮锣鑼锤錘锥錐锦錦锧鑕锨鍁锩錈锪鍃锫錇锬錟锭錠键鍵锯鋸锰錳锱錙锲鍥锳鍈锴鍇锵鏘锶鍶锷鍔锸鍤锹鍬锺鍾锻鍛锼鎪锽鍠锾鍰锿鎄镀鍍镁鎂镂鏤镃鎡镄鐨镅鎇镆鏌镇鎮镈鎛镉鎘镊鑷镋鎲镌鎸镍鎳镎鎿镏鎦镐鎬镑鎊镒鎰镓鎵镔鑌镕鎔镖鏢镗鏜镘鏝镙鏍镚鏰镛鏞镜鏡镝鏑镞鏃镟鏇镠鏐镡鐔镢鐝镣鐐镤鏷镥鑥镦鐓镧鑭镨鐠镩鑹镪鏹镫鐙镬鑊镭鐳镮鐶镯鐲镰鐮镱鐿镲鑔镳鑣镴鑞镵鑱镶鑲长長门門闩閂闪閃闫閆闬閈闭閉问問闯闖闰閏闱闈闲閑闳閎间間闵閔闶閌闷悶闸閘闹鬧闺閨闻聞闼闥闽閩闾閭闿闓阀閥阁閣阂閡阃閫阄鬮阅閱阆閬阇闍阈閾阉閹阊閶阋鬩阌閿阍閽阎閻阏閼阐闡阑闌阒闃阓闠阔闊阕闋阖闔阗闐阘闒阙闕阚闞阛闤队隊阳陽阴陰阵陣阶階陆陸陇隴陈陳陉陘陕陝陦隯陧隉陨隕险險雏雛雠讎雳靂雾霧霁霽霭靄靓靚靥靨鞑韃鞒鞽鞯韉韦韋韧韌韨韍韩韓韪韙韫韞韬韜页頁顶頂顷頃顸頇项項顺順须須顼頊顽頑顾顧顿頓颀頎颁頒颂頌颃頏预預颅顱领領颇頗颈頸颉頡颊頰颋頲颌頜颍潁颎熲颏頦颐頤频頻颒頮颓頹颔頷颕頴颖穎颗顆题題颙顒颚顎颛顓颜顏额額颞顳颟顢颠顛颡顙颢顥颣纇颤顫颥顬颦顰颧顴飏颺飐颭飑颮飒颯飓颶飔颸飕颼飖颻飗飀飘飄飙飆飚飈飞飛飨饗餍饜饣飠饤飣饥飢饦飥饧餳饨飩饩餼饪飪饫飫饬飭饭飯饮飲饯餞饰飾饱飽饲飼饳飿饴飴饵餌饶饒饷餉饸餄饹餎饺餃饻餏饼餅饽餑饾餖饿餓馀餘馁餒馂餕馃餜馄餛馅餡馆館馇餷馈饋馉餶馊餿馋饞馌饁馍饃馎餺馏餾馐饈馑饉馒饅馓饊馔饌馕饢马馬驭馭驮馱驯馴驰馳驱驅驲馹驳駁驴驢驵駔驶駛驷駟驸駙驹駒驺騶驻駐驼駝驽駑驾駕驿驛骀駘骁驍骂罵骃駰骄驕骅驊骆駱骇駭骈駢骉驫骊驪骋騁验驗骍騂骎駸骏駿骐騏骑騎骒騍骓騅骔騌骕驌骖驂骗騙骘騭骙騤骚騷骛騖骜驁骝騮骞騫骟騸骠驃骡騾骢驄骣驏骤驟骥驥骦驦骧驤髅髏髋髖髌髕鬓鬢鬶鬹魇魘魉魎鱼魚鱽魛鱾魢鱿魷鲀魨鲁魯鲂魴鲄魺鲅鮁鲆鮃鲇鮎鲈鱸鲉鮋鲊鮓鲋鮒鲌鮊鲍鮑鲎鱟鲏鮍鲐鮐鲑鮭鲒鮚鲓鮳鲔鮪鲕鮞鲖鮦鲗鰂鲘鮜鲙鱠鲚鱭鲛鮫鲜鮮鲝鮺鲞鮝鲟鱘鲠鯁鲡鱺鲢鰱鲣鰹鲤鯉鲥鰣鲦鰷鲧鯀鲨鯊鲩鯇鲪鮶鲫鯽鲬鯒鲭鯖鲮鯪鲯鯕鲰鯫鲱鯡鲲鯤鲳鯧鲴鯝鲵鯢鲶鯰鲷鯛鲸鯨鲹鰺鲺鯴鲻鯔鲼鱝鲽鰈鲾鰏鲿鱨鳀鯷鳁鰛鳂鰃鳃鰓鳄鰐鳅鰍鳆鰒鳇鰉鳈鰁鳉鱂鳊鯿鳋鰠鳌鰲鳍鰭鳎鰨鳏鰥鳐鰩鳑鰟鳒鰜鳓鰳鳔鰾鳕鱈鳖鱉鳗鰻鳘鰵鳙鱅鳛鰼鳜鱖鳝鱔鳞鱗鳟鱒鳠鱯鳡鱤鳢鱧鳣鱣鸟鳥鸠鳩鸡雞鸢鳶鸣鳴鸤鳲鸥鷗鸦鴉鸧鶬鸨鴇鸩鴆鸪鴣鸫鶇鸬鸕鸭鴨鸮鴞鸯鴦鸰鴒鸱鴟鸲鴝鸳鴛鸴鷽鸵鴕鸶鷥鸷鷙鸸鴯鸹鴰鸺鵂鸻鴴鸼鵃鸽鴿鸾鸞鸿鴻鹀鵐鹁鵓鹂鸝鹃鵑鹄鵠鹅鵝鹆鵒鹇鷳鹈鵜鹉鵡鹊鵲鹋鶓鹌鵪鹍鵾鹎鵯鹏鵬鹐鵮鹑鶉鹒鶊鹓鵷鹔鷫鹕鶘鹖鶡鹗鶚鹘鶻鹙鶖鹚鷀鹛鶥鹜鶩鹝鷊鹞鷂鹟鶲鹠鶹鹡鶺鹢鷁鹣鶼鹤鶴鹥鷖鹦鸚鹧鷓鹨鷚鹩鷯鹪鷦鹫鷲鹬鷸鹭鷺鹯鸇鹰鷹鹱鸌鹲鸏鹳鸛鹴鸘鹾鹺麸麩麹麴黉黌黡黶黩黷黪黲鼋黿鼌鼂鼍鼉齐齊齑齏齿齒龀齔龁齕龂齗龃齟龄齡龅齙龆齠龇齜龈齦龉齬龊齪龋齲龌齷龙龍龚龔龛龕鿒鿓鿔鎶鿟鿠鿭鉨鿴鮗鿸鿳丢丟两兩个個丰豐么幺义義乐樂乔喬乱亂了瞭争爭亏虧云雲仅僅从從仪儀众眾优優伙夥会會伤傷体體佣傭侠俠侩儈俦儔借藉偬傯偻僂儿兒克剋兑兌党黨内內册冊冲沖况況准準凉涼减減凑湊几幾凤鳳凭憑出齣划劃刘劉删刪别別刮颳制製刹剎剧劇劝勸办辦动動励勵劳勞势勢匀勻区區医醫千韆单單却卻卷捲厂廠历曆厉厲压壓厘釐厦廈厨廚厩廄厮廝参參双雙叙敘叠疊只戠叶葉号號吁籲吓嚇听聽吴吳咏詠咤吒响響啰囉喽嘍嘱囑回迴园園图圖坂阪坏壞块塊坛壇堕墮壮壯声聲壳殻复復够夠头頭夸誇奸姦姗姍姹奼娄婁娇嬌娈孌娱娛孙孫孪孿宁寧宝寶实實宾賓对對寿壽尔爾尝嘗尸屍尽儘届屆属屬屡屢岁歲峦巒师師帘簾帮幫幂冪并並广廣庄莊庐廬应應庙廟开開弃棄弯彎弹彈强強归歸当噹彦彥怀懷怜憐恋戀恒恆恼惱惧懼惩懲愠慍愿願戏戲战戰户戶扑撲执執折摺抛拋报報担擔挂掛挛攣挟挾挡擋挽輓据據掷擲揾搵携攜摆擺摈擯摊攤撑撐数數斋齋断斷旋鏇无無时時旷曠昼晝晋晉晒曬机機权權杆桿极極构構柜櫃栀梔栅柵标標栖棲栗慄栾欒梦夢楼樓欢歡欤歟殡殯毡氈气氣汹洶沄澐没沒沪滬泪淚洒灑洼窪浅淺涛濤淀澱渊淵温溫湾灣滚滾滦灤滨濱滩灘漓灕灯燈灶竈灾災炉爐点點烛燭烟煙烩燴烬燼热熱犹猶独獨狯獪猕獼猪豬猫貓猬蝟献獻环環珐琺琼瓊电電画畫疱皰疴痾症癥痒癢瘘瘺皱皺盖蓋眦眥着著矫矯确確碍礙礼禮祢禰祷禱禀稟秃禿秆稈种種称稱稳穩穷窮窃竊笋筍笔筆筑築箩籮篓簍篱籬籴糴粜糶粮糧糇餱系係网網罗羅罢罷耻恥职職联聯肮骯肴餚胆膽胜勝脉脈脍膾脔臠脚腳腊臘腭齶膑臏艳艷芦蘆苏蘇苹蘋荆荊荐薦荣榮莅蒞萝蘿葱蔥蔂虆蔑衊蘖櫱虫蟲虬虯虾蝦蚁蟻蚕蠶蛮蠻蛰蟄蜡蠟蝼螻衅釁补補表錶衮袞袄襖袜襪誉譽赶趕趋趨踊踴踪蹤蹰躕躯軀辞辭边邊迁遷过過还還这這远遠迩邇迹跡选選逊遜递遞逻邏郁鬱郑鄭銮鑾际際随隨隐隱隶隸隽雋难難霉黴霡霢静靜面麵韵韻风風麦麥黄黃黾黽鼹鼴龟龜";
const CN_TRADITIONAL_MAP = (() => { const m = {}; const a = [...CN_TRADITIONAL_PAIRS]; for (let i = 0; i + 1 < a.length; i += 2) m[a[i]] = a[i + 1]; return m; })();
function getChineseTraditionalForm(ch) { return CN_TRADITIONAL_MAP[ch] || ch; }
// Written strokes of simplified characters, U+4E00..U+9FFF (character code - 35; 0 = no count). From the cnchar and
// hanzi-writer-data (Make Me a Hanzi) stroke data, which agree on 6,809 of the 6,813 characters both cover.
// Characters neither library covers are counted from the State Council's 通用规范汉字表 (2013), which lists each level in
// stroke-count order (Unihan kTGH gives the position): a character between two known counts of n has n strokes; where
// the position falls on a boundary, the Unihan kTotalStrokes value inside that range is used.
const CN_SIMPLIFIED_STROKE_TABLE = "$%%%%##&&&&&&'&'''#'(((#(((((())##)#**++$%&&&'##'(*#,-$%&''(#*,$##%%#&#&&&#&'(('())))#+#-$$$%%&&&&####'##)######)*#+##+#+,####..##0##$%#')#+%&&&#'''''##)))+##++%&'#))))**#++,,###,-#/0#39%%&#&&''''''''#''''''##'#'((((((###(((#(#(('##(#(((###)#))#)))###)#)#)#)##)###)))(#)))))###)#)))))##)))#))))))##))#*#**#*#*#*#*#*#)**##*#*##****###*****#**************##*)*#*#+##+##++##++++#+#++++++#++++#+#++#+++#+#+##+#+++##+#+##+##+#++++++#+#,,####,,,,#+#####,##,,,,###,,##,,,,,#####,,,,,,,,,,,#,##,#,,,,#,,-#-#-#--#-#-###-#-#####-##-#---#-#------#---#------###----------#####-#####---#-##.#.###...##-#..###.#.####.#.####.###-######..##.#.#....###.#1...##/#/##//###/###//##//#///#######//#/#///##00#0##/0#0#0##00##00##0##0#0#0####10#1##111###1##########111####111#11#1#2###2#2####2#2#221222#2######3##3##3######4#4####4###4#######466##88#899##%&'#'()))))#***###*+++*+,##-#.##/##1##%#')+#%'''#()#))*+++,#,-.##35%##''''(((()(*#,,--.%''(#))*##,-----####3%(#(())))#***###*++##+###-#----#---#.#.#/####1##223##%&##'#(####)#+#+./#1#%'#(((()+#/%%%&#''''#(##()##))###))))))#*##*###**##******+#+##+##++++++#+#++++,#,#,##,,,,,#,,##---####-----#-###-#-#/.###..##//#/#0#####0#0#1111##2222##2##23#3#######%#''(((()##)#)*****###***#+######+#++#,#,###,,,#,#-##-#.#...#.../#///0#0#0#0#########2##3#4##7%&'##'''####((#)#++#,#..####%'(#.%(((##))#*##+,##-##..0#1######%''*+,.-.%&&&'#''((#(#))#++++++,##/#%#'((((**#++#%#&'#((()#***#+,++,###-##%''''##(#)))#####+#+,,,#,##-#-##..///#/.0##11###2###%'#'#(#))*+++.##12%&&'''###()#+++++,,,###,035&(((#((((((((((((#(((((#(((###))))#)#))))))))))))#)))###*#*****#*##****#*****#******#)*#****#*#**##***#**##*#**********#**#####+++#+#+##+#####+,+#++++##+++##+#+#++++#+#++++++++#+++#++++#+##,,,,,,,,,,,,,,#,#,,,,###,#,,,,,,,,,,,#,,,,##,,+,,,,,,,#,#,,#,,,,#--##-----,##--##---######-#--#-#-##----#-####----##-#####--#-##-#---##-##...#....#.#.#..###.#..#.#..#..#.-####..##.#..###.#.#..#.##....##.....#.#.#.....##//#/#/////#//////###.#/##/###///#//#/####/##//#/#/#/##///#.#/#/#////0####0000#00#000#00/00#/###0#00//#0#0000#00000##0##00#000#####11#11###/1#11##1111####1#111#111#10#1111##1#1##2223222#3#2#22#222#2222####2####222####22##222##2###2#2#333#33333##3#33#2#2#33#33###4###3434######44###4#5###55########5#6##6####646###77##7####7###8#8#####999#:;###;##<##&##((#))))))#*##*##**#*#***##**#+#++##++,##---#-.....//#//#00##1#11##3##&##(((###)))))))))#))#####))**#)#*#*####*#**********####*##*******+##+++#++++++#++##++#++###+++####+++++#+##,,,,,##,,,,###,,,##,,,,,,,#,,#,#,#,,,#,,#,,##-#-###--##---#---##--#,,##-#--#----##.#...##.#####..#.#.##.#.......#..##.#..#...#......#..###.###/####/#//##/##//#/####///-#/.####/#/0//####///###0000###0##/0#00#0##00###0##0#####00####01##1###1####1#21#1#1##111#####1#10#1##111#1#21#2#2##2#22####1####2#######33#3##3###3#3#########4#4#4##5#####66##6#7####;#&'#)**##*,#-#.//##1####&'()*+##&*+,#-1###8&((#))#+##..#1#11#&#'''''((#((#(##))))#)#*##**#+##+++#+##,,,,#,+,,--#-#####//.##/#0#11##23####&(((#))##))###))))#)))#*##*####**##****###***###***#*****#+++##++#####+#+##+#######+#+#*+####++*++##+,#,#,,,####,,,,#,#,,-#,##,####,##,#,#,#,,,#,,,,,,-##-####-#-####-##-,##--##-#-###-###-###--#-..#####.###-.####.##..#..#######.##.#.###.#.#.#.#..##..#.#####..../##//.##/##/#/#/###########//#/.###//##/#/######/##/##/###000#0#00####00##0/#0####0##0#####0#01111#1#1###11#1##1##110#1###1###2#####2#2#######0##22#22#########33###3######3##4####4#4###4#4#3##45######77##7#7######9###&&#&'())))****#+##+++++#,,,--###./#/#1##3#4##6#9&(#(()#)))#**##*###+#+#++++++++#++,,,,,-##,,,#-#-##----#--###--.#..#....####/###/#//#########001#11#111112#22#2#3####67#&()))*#*#,#--#,...///12&#'##(()))++#,,/###&'')#)*#*#*####/##0##4&''(()******+++#+++,,,,,--###-###-.#.#/#./11222#4###8;&')&#######))#)#)))))#####*#*#)*##**##*#*******#+#*+++####++#+++###+#+#+#++####+#+#++++##,###,######,####,,,#,#####,#,,,,,-#-##-#---##-#-####-#-#------#..####.#.##..#.#..#...##..#..#.#..#.###..#####/#/######///#/###/#/##0//#/#/#/###/#/#//#/0##########0#//##/##0#0#############1#10#1#####1####22###2#2###2#2#2####33##3#######2####44#4#34####5##667#7###7####9#9#:####&#&)#*).#2&((')#*##,/#&&&'*#,-,###/&'''((#()#)###*##**+##+++#+++++,###,###,,,-##-#-,##-#.##...##../##/#////######0#######1011###1##22#221######344#####&()#)#+0&'(,/&(###)#)*##**###***#**+++#++#+#++,###,,,-###-#,###.#.#.....##.#.##//#/#/#00./0####100##1##122#2#22222#3##333#6######<%#))##+###&''()**#+,,#1&###)#/0&''#((##)###**#+##++++++##,,,#-#-#...../#/###0#####1#2#3#4#9#&&()++,./0###557#&*#*,,-#..#./##12#&###***#*+##++++#+,#,,,,,,###---##-#...#..#.#./######///##000###112#2#2##34#####'&('##(##**#)***##))**)###++#+*##*##*##**#**##*#*#+##*#**#+*+*++****###+##+,+##,#+++##+#++,##,+###,++,+++###+#,###+###,#,,##+#-,,##,####-#,##-#,,,-###--##-####,-,-#-,-,,,-#-,##-##-#,,,,,,#.###---.#-.##--####-#-#-###--#-#-.#-..#--.##..-#-../#../#.##...#######...##..##/##/#...##......#.///###.../#/....//#0/#/##///####/0#/##0#0/###0/0/###//####00/##0/##//#//###0#0######0##0######01####0#0#0#01/00##0###1##1#1#21#1##11#0#2/#12122#2##11121####2#2###2#######32##2#23##22###32##3######2##223#222####3###33#33###3###2####43424#####43#3#########45###5##4#4#####5###6##5667#7#8#89:#####<?'((()))))**#++++,#...##/00/000#1##1#122#3#454#''#####++++,,,#---.//'&&'##(((((##)##)##)###))##))#))))****##*##*##**#***+*##**####**######********#**###****#**##+##++####+###+###+#+++#+##+++++++++++++#++*++#++++++,##*##++++++++##,,,,#,#-,#,,####,,,-#,,####,-,####,##,#,##,###--#,,,,,,,,,,#-#,-###-##.######-,#---###--#--##-#------####-########--#---###...#.#...#..###..##..#.##.#...##....#/#...#.###.#..#.##.#.../#.#....#...#//#..##..#.#.#/#/###/#/##/###//./#/##//###//##/#//#/#####//##//###///#.#/####/#////##/#####000#00#0//#00###0/#0#00####0###0#0/######1#0###0##/#100##00000#0####1#1/#1###1##0##11#######1#2###1#2###11#1#0111#1####1#12#12#######2222#21##2####2####222###2#2222#2#22#2#22#223#23333#33#3##43#33#3#2#3##34#3###3#444#4#4#####4##4444#5##5##555#546#####5##6#####6##6#7###77#888####9:9:####::;#<'####'')#**#*#++,###,,,##--##-##.#.##..-...#.#./###./##/##//0/###0#1#32#22##2######44###'###-/###//#3#8#'#-#../#011##'(++#+#,..#/0#1###45#'##+,#,#-#----##.#..#../#0###11######5#'',##'(())##))))***#*****#+++##++#+++#+++++#+#++##++++###+##,,#,,,#,,,#,,#,,,,#,#,#,,,,,##,#,,,##---#-###----##--#-----.#..##..-#..#.#.#.#///#////##/#//##/###/###/#000000#00###0/###000#####1##111####11##2##1##22#222##2####33####2#3333##3#########4##45556##5#####7##8##:###'())*##,-.##.#////#0####')++#+#,,##---#-###.#/#/######47'#((((((#)#)))##)#)##)#))#))*#*#**##*#****#*#**##*##*#****###*#***+##+#+++++#+#+###++#++#*##++#+#+#+#+##+#++#+#++#+#+++###++#+#++#++#+#,,#,,#,,,,,##,####,#,,###,#,####,,,,,,#,#,,,#+,,#,#,##,###,##,##,,,#,-,#,###,#,#,,##,#,#,,,,,,#,,,,--##--#####-#-#--######--######----##---#----#-------#---#-#-#--#---##########----------#.###.##.#.#..#.##.##.#.#-#.-#####.##.###..##.#####.#.-#..##...####.#..##.-.######.......#/####/#/#/##/#//#/#//#/####//##///#//#///#/#///##//##//.//##//###//####/#//#////###########//###//####/##/##/###0###00###0#0##0#######0#######000##/#000#00#0##0##0#0000#0/0#0###/#000##0###0#000000000##1###1##/11#0##11##########11##1#11#111#1##1###1###111#1######11010#0##11####1111##11###1###1####2###222######2##2#2#22##21###21#####2#2###222#2##22#1#2####3#2####2#2###3##332##33#####2##33##3####33######33#3##33#22##23####3#####3#######3##3#4#4##34#########3#44##4##4####4#4#3#4######4#54#55###5#5##5##5#######5##4############6######54##66#####6####76#####7######7##8######7#8#####9#######:###<#######?#'))+*##+######-###.###...///#///###0#000#1##1#2#2###3####3#4#####9'()*+++#,#####1#0####35'()*####+,,,#,,#--,#.####..##///#//##1##1#22#####33#445##8'+,#-..-#//#0000#122####''(#**+,1'),,#-4'#####,########-.###/###/#/###0###/####2##3334####9#'((#+'()#)**++##,#,,--#----..##///#01'&(#(((##)((((*###)((())####)#)#))#)###)))*)))##)##*****#*##*#)#*#*##**##**##*********##*##**#*+***#****###*#*#********+#++##+++####++++++++#+++++++#,+#+###*##+++++#+,*+#+#++++#+##+#++##++-+#+#,,++#+++++##,##,##,,##,,#,##,,,###,,,,,##,###,,#,#,,,,,#,,#*,,,,,,#,,,,,,,,#-#,#+-,,,,,#,,,,,,,,,###----#----#-#--##--#-----#-#-##---##--####-#--#---##--,#--#----#-##-#--------#----..##..##.#..##.###.##..###....###..##.#..###.#...#......##...#.....#..#.#../..#.../########.####.#...#..##.#..#/./#/#/./#////##/#///#//#/#/###/#/#/#/####//####//##//##/#//#/#/##/////###/###/###/##//##/#.#######/#//#/#/#///#/###0#00#####0#0#/#00/0/#0##000##00###0#0/#0000#000#0###/000000#00/1010#/#002#00#0###/0000#000000001##1##1#1##111#1##11#11###1#11#1###1###0111###1#####0#101#2##11110#1#111111011#11#12######11###1#1#2#2##2#2#2##22#32##1#2#2##1###2222#2#12##2#2#222#4#2#2#2221##222########2###22###33##33#3##3##3###3#23#3##3##33##3333#####333#####33##4##4##3##4444##4####3#4##4444########5###5#######5##5#555#5#5##56##6#66#6#7###6###66#######77###7###7##7#7#########8###7##8#9######9#####;####<#######''(#))####**#*###*****####++##++#+#++##+#+++#++##++#,###,,######,+,,,#,#,###,,,/,,,##,,,,####-#-####-####--##--#---#--###-#----#---#.####.#-.#..-#.########.##..#.###.##.#....//#/#/##//###/########///####/##########0#0#00##0000#0####0#####0##0#00##0#000000##0#/###000###0#0##1######1##1##1####1##1#1###11#22##22####1##2###1###22#2#2###3#3##3####3#3##3333##33##3#33###33#3##33####443####444#####4####5#55#5#######65####66##7###7#####88#8#8########A#''++#,,-###4')+-/'#.1'#,-###4'+###//####0###2#6'/'#)#)***#*+++#+####,,##,#,,##---.#.../.0#/##/##//#/00##1############3##6####77#<#'&(((###)#*))*####*#+****###*+,##++#+#+####+#+###++#,,######,,##,,,,,,,--##-------###-#-.##.##./##.###/.#...#.#....##./##/###/../#0////////0//00##/0####10#######12#1#1####2########2#######3###33#4##4#35#56##7##7####:(##.#(#'##))#)**#*******##+++++#+++#++#+#+++++,,##,,#,-,-##,,#,##,#,,,,,,,#,,,-##--##-#-#--#-#------#---#--#-#-##.#/.-.##-.#.##.......-##....###/#####//###/#//#-//#/#///////#/////##/##/###0000000####0#####0#00000#00/0000##111##1121#21#/01#0##11######2#22#1##221##2##2#4#3#####3#3#2#333##3#345444#4#4#443#######7##6##5####6####6####7##7#8#8#8###(#-#.#369#'#######++####,#--###.###/####0#######21#3#3#4#4#7(+,#.##(#-..///#(()**,#/((((((#****+##+#+####+##,##,,#,,,,##-#-##-----#-##-#....##///##/.#/#/#0#000###22#3#4##66##9(+-#/11(#*#**#++##+#+++,,,,#####,,,,,-----.##--##---###----#---.##.####.....#//#/##/###///#///#//####000#0####00#0#/000#0#00###111###0##1#1#111#22##1222#2111#122#3##3#3333##3###2#333#43##44#4##44####5#5#555###5#56#676#7#8#8#89#8::;;###(#,##//())##**+,,,,##-##.##.//#//##022##2#####4#5######9(#--.#/#####23###(##+,#,,#,--##-----.#.#...##./#00#1#12333##4###(*#++#+##,,,##,#,##,##,##,,,,,,,######-####--####--#-##..#,-##-.#.###.#....#.#...#..#//##/######////######0#000#0##000#00#0#000############0###1111###01#12##2212##222####3###3#333#2##3#4#44444##3##4#4#####555#5#######6#####7#####8###;##=(,#/###(*#+,,#,#.//044##(##*#+##+++++++,#,#,##,##,,###,,#,#,,,#,#,-#--##-#-.-#-#--,-#-#-#--#------#-#--#.#.#.##.#...#.#.#....#..##/############///.//#######/####0##0#0#0###000##0000#0#0###00#000##1#1#1#1#111######01111#1##12#2#2##1###2###221###22###22###23#3####3######3###3##4##3#4##4#434#####4###4######5#5####5#####6####5#####6#7#####7#######89####('(#*#*)#*##++++++##+,,##,#,,,-#,,,,,-,#,##-#-.####.#-##.####..#/#/#//00##//####00#000##0#00##0#11########2#43##3###4#55#8####(,,-./(***#*##+##+#,#,###,,##,##-####-#-###--#--#-#-,,#--#######.##.#..#/#//#/.#/##////##0##0##0#00#0#000##0####1#####1##1#1###2#2#222#22###3#3#####333##3#####4#4##4##4#55######6#6####9###()**+++####,,,#,--,#-#-##--##..##.///###//#00##0#00#111#1122###2####3#3###43####55#78#9(#####,####,#--####-..##/#//####.#1#1######7##)+##,#,###,-#-#,#--###-#-##--###.#.##.#.###...#.#.-.#..#.#.####.#.#.#.#/####//.#/////#////#///#/#////##0#0#0/0#######0##00##/00#0#00#0#0####1#####1#1#11##11111####11###11###11111112###2##2###1#######02##2#22#3#22####2#23####33##3###3##333##33###33#3#3###3#3##4#4####4###4#3#44##4#####44######55555#5##54##56####5######666###66666#7########77###8#######9#####99###::######;#<###C)+######,,,###########-#######-.##.#..###..//##/#///###/###0##000#0###1##1111#1###2#22#2#22####3##333#3##4#444#4####55###6##77#8##9##))#*##+#,#,#,,,,,,--#-##-##---#-#-,--###---##-#-###/##...##.#####..#.###.#.#.#.#######/#/##/#/##/##0/#/##//###/#/#####/##///###/#0#0#####/#############0###0########1###1#11##1#####111##11#11#11111#1#1####1#####11######1#####2#2##22#2##2####22##2##2##2#2######3############333##########3#####3##333#33###4#4#3#34##4##44#4#4#4#44##4#44#44##########5#55####5###5##6#######666#6#66##6#####6##776###7#####8###88#8###::#:####<>##&()))))))))))*******************++++++++++++++++++,,,,,,,,,,,,,,,---------...#.....................///////////.///////////00000000000011111112222333336)#,#-##.####1#44##5###78##:)('+*#+,+,####-#--#####000###0#110#1222#3###44##4###66#;#)+*,,##,#--.-###.##.-.#/##00#000#####2233#5###66##8)#,----#-##.#.#.#..##.#//##////###111###12##2####3333#4###5#5#54#6#7)')-+-,###/),#,,,)#,-----##.###/#0#1122333#####89#)*++,-##-#-#-##-.##.###....####/#/#0#0#1###1##########22####44344#555#####99)'##+0001#)#))######*##*#******#**++#++###+++#++++++#+##++#+#++++++,,,#,#,###,,,#######,,#,,,,,,#,,#,,,#,,,,,.-#------#-#-#-#--####-##--#-,-##-------/#.#.#..##..##..#####-#..##.#..###.../####//######/#/#///#/#1//////#///#####0####00000#0#0000/#0/###000000001#11####1#1####1#1###2##232212##2##2##3#3333######33######44#4444444##4##44#45###5######6#7#7##9<#:)++#14#)#--###23)-#####13)++,-,.#/0103356)+##-#/#1#2####)/#1)+,,,#-##-#----#---........#.##/#####00#/#0#1##22########234####5######7#6#####)*+4)-.##;)&')#(((##())###*#))#)))#))####)**##*)#***#****#)*********#**##***#-***##*##*##*********#+++++#++##++#+++*#*++++###+###+#+,#+##+#+#+##+#++++++++,+#++#++#+#+++#,##+,,-#########,,##,,,#,#,-,,,,#,,,#,,##,,#,,,,,#,-####,,,,,,#,##,,,,#,,,,#,,,,,,,,,,,,,#######--##---#######--##-.###-###,-##.#--#,---#-#.####.----####-----#-----#--#....##.#.#..#..#./###.#.#.###..#...###.###..####....#####..##..###.#..#.###/.....#.######.#.#..##/##....../##0####/#/####./##//######0#/##0####/##/####/.#////####/#/##0##/#///##//#////0/#/#######/#/##///#//#/#/##11##0#0##0#10#0####0#0####1#0#00#0###000010#0#00#0##/#001#0#000#01#0######0#00#00#00#####0#1#1###2#######11#10##2####1#1#1####1#12##1##1####1#1#2#2#####121#########1111111#####2####222###3##333#31332####2#3#3#2###233##4##2#2#2##4#323##3##2##33#34#4#2##3#4##4######33#####3#3#4#343###334##3##54445####4#4#####4#4###5#44#54#5##6###56#55###565#556##6###########776###6####7677##77#####6####7#7#8###8###7####6#7###8#######9##9#9#9##:#############)++,----..#.#./0#00##2#3##4###)*#+#++#####,,,,,,,,,,,,#-#-###----#####-#--#####--#####-,##----#-##....#...###.#####.##..#..#...##..//##/###//#//#//####/####/###//#/////0##0000##0#0#00###0000##00#0#//#0#01#1#1#1##110#1###1####1##1##1##1###1##11#######111##2#2####2#1#222#####22##2222#2#####2#2#2#2#2#2##2222###1333##33#2#3#####3###3######333#33####3##44343#4#4#4####44#4##4###4#3#4#44##44#434#######55##55#55#4####555555##5######6#6##6####6#6####66#6###7#6776####7###8#888####:#####:##::##;;##;#<=###)##--./###8#),,###...///#022#2##33;)(*##++#++#-#-#,####-#,###,-,#-,#,-,#.##.#-####-###--####-#.-##-#.#####--#.--#.##.##.####.####//##/....0###/0##/#0/##0/#0/0#0#/////##0#######00#11###01##010###0####1##1#####1#21#1###101###2#1###2####12###23322223#3##4#####4##4################45###4#5#655#5#6#6###77###8##9########;##))),#/##5#6##*###.###.##.#/########1####3###3#4#####5####5##7##8##<')*+++,,,-./#0122*###.###/#0#/0###0#00####1#2#2#3#45###7######<**,,,##,,#-#-#-####-#----#-.#.#.##..#.####.##.###.##/#/###//##0#######/#/#######/#/#//#####/##///000##0##0#0000#0000#####0##0##0#####000#00#11###111#0##111###1#01#11#1#1#1#####2#2######2##2#22##2#2##2#2#2######2###2####23###333#3#33###3#33##3#3##332#3###3#333#44#4##4###3#4###3##4#444#4##4#####5#5##55######5#####5####5##########6####66######6#666#6#########6####777#77###7##8#####7##9#########:#:#####;;#;;###=###>#%'''''(((((((((((()))))))))))))))******************+++++++++++++++++++++++#,,,,,,,,,,,,------------------#-..................../////////000001111112226*####0##4#4####*--.0#2#2#5###?*+##..######.0###0#11122#3##4#4####*---######/##000#00#11#####34###4####*,#,--####......##/##0//#.//##///#///0000#00#0####1#111#####22#2#2#2#222#2###2#22######3#####4#44######55#66#6##7#7###88#99###;#')))**+++++++++++++,,,,,,,,,,,,-----------....///////////00111123333448*#..##01#2##*##,,,---########/##//####//#####0##01###1#####2###2##3#4######8#:#*,-##-#.#.#.-##...#/####//#//0/####//##//#./0#0#00###0#000##0#0#0#/000000#1#######1###11#1##22#2#2###2####222##22#22##22#2#22#3##333##32##3##333#33#443444###444######55#5##5#5555#55#5##66#66#6#6#6###6#6666#76##7#5#788#8#898#999####8#:#;##<###<####>*-##.##0#######2#####5##6######*+,,-###-#-######.###.###########/######/#####/##//#0###00#####00#######1111#####2#2#2#####22##22#2##3########3##3##444#4#445##5###66########77######8#9##:#'()***+++++,,,,,,,,,,,--------...////////000000111233*/#00###1#33#33#4#678*-0##*&##(###())#))#))#))#####*#**#***##**#*****##+#+++#++++#++#+##+,#,,,,,##,##,,,,,,,##,,-#-#----#----#---#-------##-######...#..#...#.##./#/#///#/#//##//#/////////#/00#00#0#0#00#0##01###11###2#22#1222#23#333343##44#55###9#*#'#-#(((#(#(##))))##)#)#)#)#*********#****#+++#+#+++#++#+###++++#+###,##,,,,#,#,,#,#,,-#--#-#-####--##-####-..-#.....##.#./####//###//00/#0#0#0#00##11###1#1#1111#2####3########56#77##*,,-----#-##...##.##..##//////##00#0#00001#1111111##111###222#2#2#223##333#######334#4###44####4#555666#6##77####8###;#;<####*+#//7*,./5++####--###--#####.##..#.###########.####.#####/###/#/##/###//#####//########/####/##/#####/#######0##0##0##0000###0/###0#############0##00##0#####0##0############0###1##1##1#1##1#1########1##1#1##1#1#1#1###########1###1#1###22###2#2##2#2##1#2#2222###1###2#2#################222##22####22#######3###3#######3###########3#2##3##333#####3#3#3#3#4##3##33##33##3#######3##3########44###############4#########4####4#4########3########4###4#######5####5####5#5####5######55##55#5##5#5####5####################5#5###########6########6#66##########################8##################7#######7#####################8###8##8####8###8#####9#####9######99#9#########:#:#::######;;#<##<#<####=####>=>?#####())*****++++#++++++,,,,,,,,,,,,,,,,,,,,,,,,-----------------------#-------..../#.................#.................//////////////////////////////0000000000#00000000000000000101111111111111111112222222222222222333333333334444444444455555567799+*######'+#,-#####.#/##//#////###0########1#1111#11#221###2###33##3#33#3####4##4#444#4#######555#####6#7##78#####&'()#)))********++,,,,,,,,,----..........//#//00001#+%''#((#######)###)##))))))####***#**#*#******#+++++++##++##,##,,,,,#,,,,##,,,-#-###-#-------####.#####....#....#....###//#.//#00####0#####1112#####33#45#+#4+-----#./##/////00/10001#1#334##545555#5#56####+..####/#///##00#0#0##0#112#221222###333#3#3##3#####444##45####66#6##6##7#8#####88###99###;#####;########++/##0##1233#+#26,##23##,##/###/##00#0#/#1#11#1#1###1#####2#2#2#22#3###3#######44#5#5555##54555##656############998##:####,/######4#####5##6####6####'*,/001,##34#,#01####6###7#,..#//#/#0#0##000001##11###2####2##3#2####2#3##3######333#3##########4#####5555###5###666#6##6######8#8###9:##:;<#>>)++,,,,---------....///////00#00#0122222233335#678:,####1#1#1#2##4####65#######7#8#######'*,,,/0011233,##&,+#-####/////0/#/##/#0#######000####111###12#121#3222#2##2#33##3##3######3###4#5######4######5#54###6#6##66777####77#99#7####:#<###A&#(#)*******++++++,,,,,,,,-#----..../////00#001122<,.4,###13##4###5#57###-//##0#00############1##############222##2###2#2#2#2##3##########33##3#############4#4###5########5#######6##6#################7#67#7#####76######8#8####8####8#:#9######9#:##::###;##=#>=>###@#&()))****++++++++++++,,,,,,,,,------....#../////000011124677,######100####112#2#2###4455#5#####66#7##9:8:;<#-######-#00###1####2#322#########3#3#4#####55#5#5####6#6##77####8#9####:##;<#-#235###;>-#@-3##56###9,####001111233#4#454#6##7#9#;#.##0##1##############2#######2###########3#############3######################4#44#44########################5#55#########6666###6#####66#6##66#66####6######7#####5####7###7#7##########7###########8###8#8#######8###89######9#9##9#7###999#99########:#:#:::#######;##;#;#;###############>>#AD+-./////#00000000000011#111111111111222222222222233333333333333344444444444444445555555666666666777788889.#0#0#########11#1###########2###2222########3#23#####3##33###3##3#3######44###4######4###4##4##############555########55##56########6#6##66#6###########6########6#66########7##7#7#7##############7##8##8####8####8888###7#8#8###88#########9###9#9############:####;###:##:#####:;;####;##;#######;##########>##?#?##AA(**+++,,,,,----------#--........./////////0000000000#01111111122222222#333444455555599.###7##;;3.0#02###33##4#####666##66#####8#:#####.*##2#####4####67##.2#.1124#7#/.##3#3###/24#/##3###3##44445556##7#7777####8####:##>#/#460+4##5######<#/#7/#1#20#5#6#8######0#4######5#55##7#8##9##:#:#1#34##6##:##<#G145#8#)22######7##8##7#7####88##9#9#:##:;##;;;#######+-./00001122443##67##99###(..5##*4#9##=################'##)+##################,./################################################";
// The same, for standard-table characters outside U+4E00..U+9FFF: character followed by (count + 35).
const CN_SIMPLIFIED_STROKE_EXTRA = (() => { const m = {}, a = [..."㧐*㧟+䏝+𬉼+㤘+𠳐,䥽-䁖1𥻗2䦃3㸆6𠙶'𬣙(𨙸)𬇕)䜣)𬣞)𬘓)𫭟*𫭢*㧑*𫇭*𫐄*㕮*𫵷*㑇*𣲘*𣲗*𬇙*㳇*𬣡*𫸩*䢺*𨚕*𫘜*𬘘*𫘝*䢼+𦭜+㭎+𬨂+𬀩+𬀪+㟃+𬬩+㑊+𫍣+𬣳+𬩽+𬮿+𬯀+𫰛+𬳵+𬳶+䌹+𫠊+㛃,𬍛,𬜬,𦰡,㭕,䴓,䶮,𪾢,𪨰,𫓧,𬬮,𬬱,𬬭,䏡,𦙶,㶲,㳚,㳘,𬘡,𬳽,𬘩,𫄧,𪟝-𬍤-𫭼-𬜯-䓖-𬂩-𫠆-𨐈-𬌗-𫑡-𪨶-𬬸-𬬻-𬬹-𬬿-𬭁-𫢸-𫗧-𬊈-𬒈-𨺙-㛚-𬳿-𫄨-𬘫-䂮.𫮃.㙍.䓫.䓬.䓨.䓛.䴕.㫰.𬱖.𬟽.䎃.𫓯.𫟹.𫟼.㿠.䝙.䏲.𠅤.䴔.𬇹.𬍡.㥄.𬤇.𫍯.𬤊.𫍲.𬯎.𬘬.𬘭.𬴂.𫘦.𫟅.𬘯.𫘧.㙘/𪣻/𡎚/𬃊/𬷕/𫐐/𬹼/𧿹/𫶇/𫖮/𬭊/𨱇/𫓶/𬭎/𫖯/䐃/𬱟/𫛭/㺄/𫷷/𬮱/𬊤/𣸣/㴔/㛹/𬴃/𫘨/𤧛0𬪩0𬒔0䃅0𬨎0𫐓0䣘0𫫇0㬊0𫓹0𬭚0𬭛0䅟0𬕂0䲟0𬶋0𬶍0𦝼0𫔶0𫌀0𫖳0𫘪0𫘬0𫞩1𡐓1𪤗1𣗋1𬸘1䃎1𬒗1𥔲1𫚖1䴗1㬎1𨱏1𬭤1㙦1𫚕1𬶐1𬶏1𩽾1𬸚1㽏1㮾1𬤝1𬙂1㻬2䗖2㠇2𬭩2䴘2𩾃2㵐2𬸣2𫍽2𬴊2𬞟3𥕢3𫟦3𬺈3𫠜3㬚3䗛3㠓3𪩘3𬭬3𨱑3𬭯3𫗴3𬸦3𫄷3𤩽4㘎4𬭳4𬭶4𫔍4𬭸4𨱔4𬭼4𫔎4𬸪4䲠4𬶟4𬶠4䗪4𬶨4𦈡4𫄸4𬟁5𥖨5䗴5䲢5𦒍5䎖5㰀6𬶭6𩾌6𨟠7𬶮7𨭉7㸌7𬙋7𤫉8𬺓8𫚭:"]; for (let i = 0; i + 1 < a.length; i += 2) m[a[i]] = a[i + 1].charCodeAt(0) - 35; return m; })();
// A name is counted in the script it was typed in. It is read as simplified when any character has a different
// traditional form; otherwise as traditional, where the Kangxi radical convention applies (氵 4, 艹 6 and so on).
// A name made only of characters common to both (王明) is therefore counted as traditional.
function chineseNameScript(name) {
  return [...String(name || '')].some((ch) => CN_TRADITIONAL_MAP[ch] && CN_TRADITIONAL_MAP[ch] !== ch) ? 'simplified' : 'traditional';
}
// Returns null when the character cannot be counted.
function getChineseCharStrokes(ch, script = chineseNameScript(ch)) {
  const cp = String(ch).codePointAt(0);
  if (cp < 0x4E00 || cp > 0x9FFF) return (script === 'simplified' && CN_SIMPLIFIED_STROKE_EXTRA[String.fromCodePoint(cp)]) || null;
  return ((script === 'simplified' ? CN_SIMPLIFIED_STROKE_TABLE : CN_STROKE_TABLE).charCodeAt(cp - 0x4E00) - 35) || null;
}
function getUncountableNameChars(chineseLastName, chineseFirstName) {
  const full = (chineseLastName || '') + (chineseFirstName || ''), script = chineseNameScript(full);
  return [...full].filter(ch => ch.trim() && getChineseCharStrokes(ch, script) === null);
}
// Grid-number-to-element mapping used in Five Grids (姓名学) theory: last digit of the grid total.
const GRID_LAST_DIGIT_ELEMENT = { 1:'Wood',2:'Wood', 3:'Fire',4:'Fire', 5:'Earth',6:'Earth', 7:'Metal',8:'Metal', 9:'Water',0:'Water' };
function gridElement(n) { return GRID_LAST_DIGIT_ELEMENT[mod(n, 10)]; }

// ENHANCEMENT (this round): the classical 81-number fortune table (八十一数吉凶表, Kumasaki-school
// Five Grids numerology), replacing the previous last-digit-only element mapping with the actual
// auspicious/inauspicious verdict + short theme name each number traditionally carries. Extracted
// from a single, internally-consistent source giving both a detailed and a concise version of the
// same 81 entries (which agree with each other), then verified three ways: (1) completeness - the 81
// entries map to exactly 1-81 with no gaps or duplicates; (2) cross-checked against a second,
// independent source for entries #1 and #2, which matched exactly; (3) checked against the
// widely-known facts that #1 (太极之数) and #81 (万物回春, explicitly the "return to source" of #1)
// are both auspicious, and #2 (两仪之数) is inauspicious - all three checked out.
// Numbers above 81 wrap around by repeatedly subtracting 80 (not a simple mod 81) - per the classical
// rule stated alongside the table itself (e.g. 160 -> 80; 161 -> 1), reflecting "81 returns to its
// origin, equivalent to 1".
// Tables differ between schools. Checked against two published tables (epochtimes.com 2008/10/22 and
// localpapa.com/kb/name/numbers): where those two agree, their verdict is used (17 18 25 26 27 40 43 49 53 72 75 78).
const GRID_81_FORTUNE = [null,
  {theme:'太极之数',cn:'吉'}, {theme:'两仪之数',cn:'凶'}, {theme:'三才之数',cn:'吉'}, {theme:'四象之数',cn:'凶'},
  {theme:'五行之数',cn:'吉'}, {theme:'六爻之数',cn:'吉'}, {theme:'七政之数',cn:'吉'}, {theme:'八卦之数',cn:'半吉'},
  {theme:'兴尽凶始',cn:'凶'}, {theme:'终结之数',cn:'凶'}, {theme:'旱苗逢雨',cn:'吉'}, {theme:'掘井无泉',cn:'凶'},
  {theme:'春日牡丹',cn:'吉'}, {theme:'破兆',cn:'凶'}, {theme:'福寿',cn:'吉'}, {theme:'厚重',cn:'吉'},
  {theme:'刚强',cn:'吉'}, {theme:'铁镜重磨',cn:'吉'}, {theme:'多难',cn:'凶'}, {theme:'屋下藏金',cn:'凶'},
  {theme:'明月中天',cn:'吉'}, {theme:'秋草逢霜',cn:'凶'}, {theme:'壮丽',cn:'吉'}, {theme:'掘藏得金',cn:'吉'},
  {theme:'荣俊',cn:'吉'}, {theme:'变怪',cn:'半吉'}, {theme:'增长',cn:'半吉'}, {theme:'阔水浮萍',cn:'凶'},
  {theme:'智谋',cn:'吉'}, {theme:'非运',cn:'半吉'}, {theme:'春日花开',cn:'吉'}, {theme:'宝马金鞍',cn:'吉'},
  {theme:'旭日升天',cn:'吉'}, {theme:'破家',cn:'凶'}, {theme:'高楼望月',cn:'吉'}, {theme:'波澜重叠',cn:'半吉'},
  {theme:'猛虎出林',cn:'吉'}, {theme:'磨铁成针',cn:'半吉'}, {theme:'富贵荣华，变化无穷',cn:'半吉'}, {theme:'退安',cn:'半吉'},
  {theme:'有德',cn:'吉'}, {theme:'寒蝉在柳',cn:'凶'}, {theme:'外祥内苦',cn:'半吉'}, {theme:'烦闷',cn:'凶'},
  {theme:'顺风',cn:'吉'}, {theme:'浪里淘金',cn:'凶'}, {theme:'点石成金',cn:'吉'}, {theme:'古松立鹤',cn:'吉'},
  {theme:'转变',cn:'凶'}, {theme:'小舟入海',cn:'半吉'}, {theme:'沉浮',cn:'半吉'}, {theme:'达眼',cn:'吉'},
  {theme:'曲卷难星',cn:'半吉'}, {theme:'石上栽花',cn:'凶'}, {theme:'善恶',cn:'半吉'}, {theme:'浪里行舟',cn:'凶'},
  {theme:'日照春松',cn:'吉'}, {theme:'晚行遇月',cn:'半吉'}, {theme:'寒蝉悲风',cn:'凶'}, {theme:'无谋',cn:'凶'},
  {theme:'牡丹芙蓉',cn:'吉'}, {theme:'衰败',cn:'凶'}, {theme:'舟归平海',cn:'吉'}, {theme:'非命',cn:'凶'},
  {theme:'巨流归海',cn:'吉'}, {theme:'岩头步马',cn:'凶'}, {theme:'顺风通达',cn:'吉'}, {theme:'顺风吹帆',cn:'吉'},
  {theme:'非业',cn:'凶'}, {theme:'残菊逢霜',cn:'凶'}, {theme:'石上金花',cn:'半吉'}, {theme:'劳苦',cn:'凶'},
  {theme:'无勇',cn:'半吉'}, {theme:'残菊经霜',cn:'凶'}, {theme:'退守',cn:'半吉'}, {theme:'离散',cn:'凶'},
  {theme:'先盛后衰',cn:'半吉'}, {theme:'晚苦',cn:'半吉'}, {theme:'云头望月',cn:'凶'}, {theme:'凶星入度',cn:'凶'},
  {theme:'万物回春',cn:'吉'}
];
const GRID_FORTUNE_LABEL = { '吉': { en: 'Auspicious', zh: '吉' }, '凶': { en: 'Inauspicious', zh: '凶' }, '半吉': { en: 'Mixed', zh: '半吉' } };
const GRID_FORTUNE_COLOR = { '吉': 'var(--success)', '凶': 'var(--danger)', '半吉': 'var(--warning)' };
// Numbers above 81 wrap around by repeatedly subtracting 80 (not a simple mod 81) - per the classical
// rule stated alongside the table itself. Verified against all three of the source's own worked
// examples: 82 -> 2, 160 -> 80, and 161 -> 1 (via TWO subtractions: 161-80=81, then 81-80=1, exactly
// as the source states "subtract 80 twice") - this last case specifically shows 81 is only used as a
// destination when the raw number IS 81 to begin with, not when reached by wrapping from something
// higher, which a naive "wrap until <= 81" loop would get wrong (it would stop at 81 for 161 instead
// of continuing to 1, contradicting the source's own explicit example).
function gridFortune(n) {
  let wrapped = n;
  if (wrapped > 81) { while (wrapped > 80) wrapped -= 80; }
  const entry = GRID_81_FORTUNE[wrapped];
  return { number: wrapped, theme: entry.theme, verdict: entry.cn, label: GRID_FORTUNE_LABEL[entry.cn], color: GRID_FORTUNE_COLOR[entry.cn] };
}

// One grid element against the chart's Useful God (用神).
function rateNameElement(elem, useful) {
  const idx = ['Wood','Fire','Earth','Metal','Water'].indexOf(elem);
  return useful.favourable.includes(idx) ? 'favourable' : useful.unfavourable.includes(idx) ? 'unfavourable' : 'neutral';
}
// The percentage weighting is this app's own.
function namePercent(favCount, unfavCount) { return Math.max(20, Math.min(99, Math.round(55 + (favCount / 5) * 45 - (unfavCount / 5) * 30))); }
// The elements a score was rated against, each with the Ten God family it forms with the Day Master.
function usefulGodNames(dayStemIdx, favourable, unfavourable) {
  const dm = Math.floor(dayStemIdx / 2);
  const EL = [['Wood','木'],['Fire','火'],['Earth','土'],['Metal','金'],['Water','水']];
  const GOD = [['Companion','比劫'],['Output','食伤'],['Wealth','财星'],['Officer','官杀'],['Resource','印星']];
  const list = (elems, i) => elems.map((e) => i ? `${EL[e][1]}（${GOD[mod(e - dm, 5)][1]}）` : `${EL[e][0]} (${GOD[mod(e - dm, 5)][0]} ${GOD[mod(e - dm, 5)][1].replace('星', '')})`).join(i ? '、' : ', ') || (i ? '无' : 'none');
  return { en: `Rated against your Useful God (用神): favourable ${list(favourable, 0)}; unfavourable ${list(unfavourable, 0)}.`,
           zh: `评分依据您的用神：喜${list(favourable, 1)}；忌${list(unfavourable, 1)}。` };
}

function calculateChineseNameBaziCompat(chineseLastName, chineseFirstName, dayStemIdx, useful, script = chineseNameScript((chineseLastName || '') + (chineseFirstName || ''))) {
  if (!chineseLastName && !chineseFirstName) return null;
  if (getUncountableNameChars(chineseLastName, chineseFirstName).length) return null;
  const surnameChars = [...(chineseLastName || '')].filter(ch => ch.trim());
  const givenChars = [...(chineseFirstName || '')].filter(ch => ch.trim());
  const surnameStrokes = surnameChars.map((ch) => getChineseCharStrokes(ch, script));
  const givenStrokes = givenChars.map((ch) => getChineseCharStrokes(ch, script));
  if (surnameStrokes.concat(givenStrokes).some((n) => n === null)) return null;
  const sSum = surnameStrokes.reduce((a,b)=>a+b,0);
  const gSum = givenStrokes.reduce((a,b)=>a+b,0);
  // Standard Five Grids formulae (single or double-character surname/given-name aware)
  const tianGe = surnameChars.length >= 2 ? sSum : sSum + 1;
  const renGe = (surnameChars.length ? surnameStrokes[surnameStrokes.length-1] : 0) + (givenStrokes.length ? givenStrokes[0] : 0);
  const diGe = givenChars.length >= 2 ? gSum : gSum + 1;
  const zongGe = sSum + gSum;
  const waiGe = Math.max(1, tianGe + diGe - renGe); // 天格 + 地格 - 人格: two single characters give 2

  const dmElemIdx = Math.floor(dayStemIdx / 2); // 0 Wood,1 Fire,2 Earth,3 Metal,4 Water
  const WUXING = ['Wood','Fire','Earth','Metal','Water'];
  const dmElem = WUXING[dmElemIdx];
  const god = useful || { favourable: [], unfavourable: [] };
  const grids = [
    { name: 'Tian Ge (天格)', value: tianGe, elem: gridElement(tianGe) },
    { name: 'Ren Ge (人格)', value: renGe, elem: gridElement(renGe) },
    { name: 'Di Ge (地格)', value: diGe, elem: gridElement(diGe) },
    { name: 'Wai Ge (外格)', value: waiGe, elem: gridElement(waiGe) },
    { name: 'Zong Ge (总格)', value: zongGe, elem: gridElement(zongGe) }
  ].map(g => ({ ...g, rating: rateNameElement(g.elem, god) }));

  const favCount = grids.filter(g => g.rating === 'favourable').length;
  const unfavCount = grids.filter(g => g.rating === 'unfavourable').length;
  const percent = useful ? namePercent(favCount, unfavCount) : null;

  return { grids, dmElem, favCount, unfavCount, percent, tianGe, renGe, diGe, waiGe, zongGe, surnameChars, givenChars, script,
    favElems: god.favourable, unfavElems: god.unfavourable,
    strokes: [...surnameChars, ...givenChars].map(ch => ({ ch, strokes: getChineseCharStrokes(ch, script) })) };
}

// Search a small curated pool of common given-name characters for a 1-2 character combination
// (surname fixed, one given-name character optionally retained) that raises the compatibility to
// 90%+. Returns null if no combination in the pool clears 90%.
const CN_GIVEN_NAME_POOL = ['安','恩','嘉','家','国','建','文','宇','辰','泽','皓','睿','萱','涵','子','芸','心','轩','昊','瑞','欣','思','雨','颖','诗','明','俊','凯','伟','杰','涛','超','平','刚','桂','荣','峰','珍','龙','凤','福','寿','康','美','娟','静','淑','惠','雅','芝','玉','萍','红','兰','洁','琳','素','云','莲','真','环','雪','月','莉'];
// BUG 4 FIX: retainPosition lets the caller pin the retained character to the 1st OR 2nd given-name
// position (previously always position 1). Candidates that repeat a character (either duplicating the
// two given-name characters, or repeating a character already in the surname) are now excluded, since
// repeated characters are traditionally avoided in Chinese given names.
// ENHANCEMENT 3 FIX: reclicking "suggest another name" should give a genuinely different suggestion
// each time while still guaranteeing >=85% compatibility wherever the search space allows it. Instead
// of returning only the single best candidate, this now collects ALL candidates scoring >=85%, sorted
// best-first, and the caller can request the Nth one (or exclude already-shown names) to cycle through
// distinct suggestions on repeat clicks.
// Suggestions are written and counted in the same script as the current name, and rated by the same Useful God.
function suggestChineseGivenNameList(p, retainChar, retainPosition = 1, minPercent = 85) {
  const chineseLastName = p.chineseLastName, useful = { favourable: p.favElems, unfavourable: p.unfavElems };
  const script = chineseNameScript((chineseLastName || '') + (p.chineseFirstName || ''));
  const pool = CN_GIVEN_NAME_POOL.map((ch) => (script === 'traditional' ? getChineseTraditionalForm(ch) : ch));
  const surnameChars = [...(chineseLastName || '')];
  const results = [];
  const seen = new Set();
  const fixedPool = retainChar ? [retainChar] : pool;
  for (const cFixed of fixedPool) {
    if (retainChar && cFixed !== retainChar) continue;
    for (const cOther of pool) {
      const c1 = retainPosition === 2 ? cOther : cFixed;
      const c2 = retainPosition === 2 ? cFixed : cOther;
      if (c1 === c2) continue;
      if (surnameChars.includes(c1) || surnameChars.includes(c2)) continue;
      const candidate = c1 + c2;
      if (seen.has(candidate)) continue;
      seen.add(candidate);
      const result = calculateChineseNameBaziCompat(chineseLastName, candidate, p.bazi.dayStemIdx, useful, script);
      if (result && result.percent >= minPercent) results.push({ name: candidate, ...result });
    }
  }
  results.sort((a, b) => b.percent - a.percent);
  return results; // caller picks by index / filters out already-shown names
}
// Backward-compatible single-best wrapper (still used by the initial auto-suggestion on the page)
function suggestChineseGivenName(p, retainChar, retainPosition = 1) {
  const list = suggestChineseGivenNameList(p, retainChar, retainPosition, 85);
  if (list.length) return list[0];
  // Nothing reached 85% - fall back to the best available below that bar rather than returning nothing
  const fallback = suggestChineseGivenNameList(p, retainChar, retainPosition, 0);
  return fallback[0] || null;
}


function convertGregorianToLunar(yy, mm, dd) {
    const date = getLunarDate(yy, mm, dd);
    const counted = approximateLunarMonthDay(yy, mm, dd).lunarMonth;
    const yStem = stemCN[mod(date.year - 4, 10)]; const yBranch = branchCN[mod(date.year - 4, 12)];
    const noteEN = counted !== date.month ? ` (counted as Month ${counted} in calculations)` : '';
    const noteCN = counted !== date.month ? `（推算时作${counted}月）` : '';
    if (date.outOfRange) return {
      year: date.year, month: date.month, day: date.day, isLeap: date.isLeap, outOfRange: true,
      fullLunarEN: 'Not available: this date is outside the lunar calendar table (1850 to 2100). Readings that depend on the lunar date are not reliable.',
      fullLunarCN: '无法提供：此日期超出农历资料范围（1850至2100年）。依农历推算的内容并不可靠。'
    };
    return {
      year: date.year, month: date.month, day: date.day, isLeap: date.isLeap,
      fullLunarEN: `Lunar ${date.year} (${yStem}-${yBranch} Year), ${date.isLeap ? 'Leap Month' : 'Month'} ${date.month}, Day ${date.day}${noteEN}`,
      fullLunarCN: `农历${date.year}年（${yStem}${yBranch}年）${date.isLeap ? '闰' : ''}${date.month}月${date.day}日${noteCN}`
    };
}

// DIGIT ORDER: the Eight Mansions digit-pair convention (八星数字能量). Each digit is the trigram of that
// Luo Shu number, and two neighbouring digits form the star the second trigram takes from the first -
// read straight from BAZHAI_STARS, the same table the app uses for facing directions. 5 and 0 have no
// trigram; schools differ on them, and here the pair is read across both (154 and 104 read as 14).
const LUO_SHU_DIRECTION = { 1:'North', 2:'Southwest', 3:'East', 4:'Southeast', 6:'Northwest', 7:'West', 8:'Northeast', 9:'South' };
// Points follow the traditional ranking from best to worst star; the point values are this app's weighting.
const STAR_POINTS = { 'Sheng Qi':4, 'Tian Yi':3, 'Yan Nian':2, 'Fu Wei':1, 'Huo Hai':-1, 'Liu Sha':-2, 'Wu Gui':-3, 'Jue Ming':-4 };

function digitPairStars(code) {
  const d = String(code).split('').map(Number).filter(x => LUO_SHU_DIRECTION[x]);
  return d.slice(1).map((x, i) => ({ pair: `${d[i]}${x}`, star: BAZHAI_STARS[d[i]][LUO_SHU_DIRECTION[x]] }));
}

// The most favourable order of the given digits: highest total, then the better closing pair (the end of
// a number is read as its outcome), then the smallest number so the result never changes between visits.
function bestDigitOrder(digits) {
  const orders = new Set();
  const walk = (made, left) => {
    if (!left.length) return orders.add(made);
    left.forEach((ch, i) => walk(made + ch, left.slice(0, i).concat(left.slice(i + 1))));
  };
  walk('', String(digits).split(''));
  const rank = code => {
    const points = digitPairStars(code).map(p => STAR_POINTS[p.star]);
    return [points.reduce((a, b) => a + b, 0), points.length ? points[points.length - 1] : 0];
  };
  return [...orders].sort().reduce((best, code) => {
    const [t, e] = rank(code), [bt_, be] = rank(best);
    return t > bt_ || (t === bt_ && e > be) ? code : best;
  });
}

// Pythagorean number concords: numbers in the same triad are traditionally taken as compatible.
const NUMBER_CONCORDS = [[1,5,7],[2,4,8],[3,6,9]];
function numberConcord(n) { return NUMBER_CONCORDS.find((t) => t.includes(n)).slice(); }

// ---- Number scoring (used for mobile, vehicle, address, favourite and lucky numbers) ----
// What is read, each from a convention the app already uses:
//  - sequence: the Eight Mansions star of every neighbouring digit pair (the last pair counted twice, as the end of a
//    number is read as its outcome);
//  - number elements: He Tu (1,6 Water; 2,7 Fire; 3,8 Wood; 4,9 Metal; 5,0 Earth) against the person's useful-god
//    favourable and unfavourable elements;
//  - the 81 数理 of the last four digits;
//  - the person: Life Path concord of the digit total, and how many digits sit in their Ba Zhai life group.
// The weights (35/35/15/15) and the 40-99 scale are this app's own: no classical text grades a number out of 100.
// 99 needs every one of the four to be perfect at once.
const NUMBER_WEIGHTS = { sequence: 0.35, elements: 0.35, grid: 0.15, person: 0.15 };
const HETU_DIGIT_ELEMENT = [2, 4, 1, 0, 3, 2, 4, 1, 0, 3]; // by digit: 0 Wood, 1 Fire, 2 Earth, 3 Metal, 4 Water
const KUA_EAST = [1, 3, 4, 9], KUA_WEST = [2, 6, 7, 8];
function numberFactor(p) { return { favourable: p.favElems, numCompat: p.numCompat, numAvoid: p.numAvoid, kuaNum: p.kuaNum, lifeRoot: p.life ? reduceNumFull(p.life) : null }; }

function scoreNumber(digits, people) {
  const list = String(digits).split('').map(Number);
  const pairs = digitPairStars(digits);
  const weighted = pairs.map((s) => STAR_POINTS[s.star]);
  if (weighted.length) weighted.push(weighted[weighted.length - 1]);
  const sequence = weighted.length ? (weighted.reduce((a, b) => a + b, 0) / weighted.length + 4) / 8 : 0;
  const average = (fn) => people.reduce((t, x) => t + fn(x), 0) / people.length;
  const elements = average((x) => list.filter((d) => x.favourable.includes(HETU_DIGIT_ELEMENT[d])).length / list.length);
  const last4 = Number(String(digits).slice(-4));
  const fortune = gridFortune(last4 % 80 || 80);
  const grid = fortune.verdict === '吉' ? 1 : fortune.verdict === '凶' ? 0 : 0.5;
  const root = reduceNumFull(list.reduce((t, d) => t + d, 0) || 9);
  // Person part (this app's weighting): the digit root against the Life Path (own number 1, in concord 0.75, avoided 0,
  // otherwise 0.4), and each digit's Ba Zhai star for the person's own Kua (生气 best, 绝命 worst; 0 and 5 neutral).
  const life = average((x) => (root === x.lifeRoot ? 1 : x.numCompat.includes(root) ? 0.75 : x.numAvoid.includes(root) ? 0 : 0.4));
  const kua = average((x) => list.reduce((t, d) => {
    const star = x.kuaNum && d !== 0 && d !== 5 ? digitPairStars(`${x.kuaNum}${d}`)[0] : null;
    return t + (star ? (STAR_POINTS[star.star] + 4) / 8 : 0.5);
  }, 0) / list.length);
  const person = (life + kua) / 2;
  const W = NUMBER_WEIGHTS;
  const total = W.sequence * sequence + W.elements * elements + W.grid * grid + W.person * person;
  // This app's rule: a number with no readable pair (one digit, or only 0 and 5 between them) earns nothing for
  // sequence and cannot score above 60.
  const score = Math.round(40 + 59 * total);
  return { score: pairs.length ? score : Math.min(score, 60), total, sequence, elements, grid, person, life, kua, root, fortune, pairs };
}

// Digits whose element is favourable to everyone named; if they share none, those favourable to any of them.
function favourableDigits(people) {
  const digits = (test) => [0, 1, 2, 3, 4, 5, 6, 7, 8, 9].filter((d) => test((x) => x.favourable.includes(HETU_DIGIT_ELEMENT[d])));
  const shared = digits((t) => people.every(t));
  return shared.length ? shared : digits((t) => people.some(t));
}

// The highest-scoring numbers of `length` digits after `start`. Only favourable-element digits are used and no
// unfavourable pair is ever formed; no digit appears three times running; endings that are 凶 in the 81 table are
// dropped while anything else remains. Ties go to fewer 4D permutations, then the smaller number, so the same
// profile always gets the same list. The entries returned differ from one another in at least two places.
function topNumbers(people, length, start = '', count = 3) {
  // People whose useful elements barely overlap may leave too few digits for three numbers; then the digits
  // favourable to any of them are used.
  const shared = favourableDigits(people);
  const first = topNumbersFrom(shared, people, length, start, count);
  if (first.length === count || people.length < 2) return first;
  const any = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9].filter((d) => people.some((x) => x.favourable.includes(HETU_DIGIT_ELEMENT[d])));
  return topNumbersFrom(any, people, length, start, count);
}
function topNumbersFrom(pool, people, length, start, count) {
  const usable = (d) => d !== 0 && d !== 5;
  const good = {};
  for (const a of [1, 2, 3, 4, 6, 7, 8, 9]) for (const b of [1, 2, 3, 4, 6, 7, 8, 9]) good[`${a}${b}`] = STAR_POINTS[digitPairStars(`${a}${b}`)[0].star] > 0;
  const found = [];
  const walk = (made, last, depth) => {
    if (depth === length) return found.push(made);
    for (const d of pool) {
      const n = made.length;
      if (usable(d) && last && !good[`${last}${d}`]) continue;
      if (n >= 2 && made[n - 1] === String(d) && made[n - 2] === String(d)) continue;
      walk(made + d, usable(d) ? d : last, depth + 1);
    }
  };
  const lead = [...start].map(Number).reverse().find(usable);
  walk(start, lead || 0, 0);
  const permutations = (str) => {
    const f = (n) => (n > 1 ? n * f(n - 1) : 1), c = {};
    for (const ch of str) c[ch] = (c[ch] || 0) + 1;
    return Object.values(c).reduce((t, k) => t / f(k), f(str.length));
  };
  let rows = found.map((number) => ({ number, r: scoreNumber(number, people) }));
  const notBad = rows.filter((x) => x.r.fortune.verdict !== '凶');
  if (notBad.length >= count) rows = notBad;
  rows.forEach((x) => { x.perm = permutations(x.number.slice(-4)); });
  rows.sort((a, b) => b.r.total - a.r.total || a.perm - b.perm || (a.number < b.number ? -1 : 1));
  const differs = (a, b) => length < 2 ? a !== b : [...a].filter((ch, i) => ch !== b[i]).length >= 2 && [...a].sort().join('') !== [...b].sort().join('');
  // Long numbers need variety: at least four different digits from seven digits up, three from four up. If the useful
  // digits cannot give enough such numbers, the requirement is eased one step at a time.
  let chosen = [];
  for (let need = length >= 7 ? 4 : length >= 4 ? 3 : 1; need >= 1 && chosen.length < count; need--) {
    chosen = [];
    for (const x of rows) {
      if (new Set(x.number).size < need) continue;
      if (chosen.every((c) => differs(x.number, c.number))) chosen.push({ number: x.number, score: x.r.score, permCount: x.perm });
      if (chosen.length === count) break;
    }
  }
  return chosen;
}
// Listed order: more varied digits first, then the higher score. Used by the lucky numbers and the suggestions alike.
// A leading digit can leave only two usable digits (8686...), hence variety comes before score.
function compareSuggested(a, b) {
  const variety = (x) => Math.min(new Set(x.number).size, x.number.length >= 7 ? 4 : 3);
  return variety(b) - variety(a) || b.score - a.score || a.permCount - b.permCount || (a.number < b.number ? -1 : 1);
}
function luckyNumbersFor(people) { return topNumbers(people, 4).sort(compareSuggested).map((x) => x.number); }

// Lucky number rows for the landing page and the main PDF. A row only appears when everyone it names is
// on file. An occupant saved with only a birth year has no real Life Path number, so none is shown and
// that person is left out of combined numbers (and named as left out) rather than guessed.
function buildLuckyNumberSummary(u) {
  if (!u || !u.profile) return null;
  const member = (raw, role) => {
    const pr = getProfileData(raw);
    return pr && { role, name: pr.displayName, life: pr.life, codes: pr.luckyNumbers, profile: pr };
  };
  const me = member(u.profile, 'individual');
  if (!me) return null;
  const partner = u.partner ? member(u.partner, 'partner') : null;
  const children = (u.children || []).map(c => member(c, 'child')).filter(Boolean);
  const business = [u.businessPartner, ...(u.additionalBizPartners || [])].filter(Boolean).map(b => member(b, 'business')).filter(Boolean);

  // Someone tagged both Child (or Life Partner) and Household Occupant is one person, counted once.
  const key = (date, name) => `${date}|${String(name || '').trim().toLowerCase()}`;
  const already = new Set([u.partner, ...(u.children || [])].filter(Boolean).map(r => key(r.birthdate, r.englishFirstName)));
  const occupants = [];
  (u.profile.bazhaiOccupants || []).forEach((o, i) => {
    if (o.name && already.has(key(o.birthdate, o.name))) return;
    const pr = o.approximateBirth ? null : getOccupantProfileData(o, i);
    occupants.push({ role: 'occupant', name: o.name ? escapeHtml(o.name) : null, index: i, life: pr ? pr.life : null, codes: pr ? pr.luckyNumbers : [], profile: pr });
  });

  const combine = (kind, members) => {
    const known = members.filter(m => m.life !== null);
    return { kind, members: known, omitted: members.filter(m => m.life === null), codes: luckyNumbersFor(known.map(m => numberFactor(m.profile))) };
  };
  const combined = [];
  if (partner) combined.push(combine('couple', [me, partner]));
  business.forEach(b => combined.push(combine('business', [me, b])));
  if (partner) children.forEach(c => combined.push(combine('perChild', [me, partner, c])));
  if (partner && children.length > 1) combined.push(combine('family', [me, partner, ...children]));
  if (partner && occupants.some(o => o.life !== null)) combined.push(combine('household', [me, partner, ...children, ...occupants]));
  return { people: [me, partner, ...children, ...business, ...occupants].filter(Boolean), combined };
}

// Marriage activation years (婚姻应期), from the annual pillars between ages 22 and 45. A year scores for: the spouse star
// in its stem (男以财为妻, 女以官杀为夫: the 正 star 2, the 偏 star 1) or in its branch (1); its branch combining with
// the day branch, the spouse palace (六合 2, 三合 1); 红鸾 (2) and 天喜 (1), counted from the birth-year branch. These are
// the traditional signs; adding them up and taking the two strongest years (at least three apart) is this app's rule.
// Years are ranked by priority, not by adding points (the order is this app's ranking, from modern sources; no classical
// original gives one): 1) the spouse star in the year (its stem, direct before indirect, then its branch);
// 2) the spouse palace moved - the year branch combines with (六合, 三合) or clashes the day branch; 3) the year pillar
// combines with the day pillar in both stem and branch (天合地合). 红鸾 / 天喜 only break ties, then the earlier age.
function computeMarriageActivationAges(bazi, isMale, birthYear) {
  const dmElem = Math.floor(bazi.dayStemIdx / 2), day = bazi.dayBranchIdx;
  const isSpouse = (elem) => (isMale ? overcomes(dmElem, elem) : overcomes(elem, dmElem));
  const hongLuan = mod(3 - bazi.yearBranchIdx, 12), tianXi = mod(hongLuan + 6, 12);
  const years = [];
  for (let age = 22; age <= 45; age++) {
    const year = birthYear + age, stem = mod(year - 4, 10), branch = mod(year - 4, 12);
    const star = isSpouse(Math.floor(stem / 2)) ? (stem % 2 !== bazi.dayStemIdx % 2 ? 3 : 2) : (isSpouse(BRANCH_ELEM_IDX[branch]) ? 1 : 0);
    const palace = SIX_HARMONY[day] === branch || SIX_CLASH[day] === branch || (branch !== day && mod(branch - day, 4) === 0) ? 1 : 0;
    const pillar = mod(stem - bazi.dayStemIdx, 10) === 5 && SIX_HARMONY[day] === branch ? 1 : 0;
    const tie = (branch === hongLuan ? 2 : 0) + (branch === tianXi ? 1 : 0);
    years.push({ age, star, palace, pillar, tie });
  }
  years.sort((x, y) => y.star - x.star || y.palace - x.palace || y.pillar - x.pillar || y.tie - x.tie || x.age - y.age);
  const first = years[0], second = years.find((y) => Math.abs(y.age - first.age) >= 3);
  return [first.age, second.age].sort((x, y) => x - y);
}
// Predicted life expectancy by the Hyleg / Alcocoden technique of traditional Western astrology (Ptolemy, Tetrabiblos
// III.10; developed by the medieval authors, e.g. Bonatti). The authors differ in details; the choices here are:
//  - Hyleg (giver of life): by day the Sun, then the Moon; by night the Moon, then the Sun; each only from house
//    1, 7, 9, 10 or 11 and only if one of its dignity lords aspects it; otherwise the Ascendant.
//  - Alcocoden (giver of years): the planet with most essential dignity at the Hyleg's degree (domicile 5, exaltation 4,
//    triplicity 3, Egyptian term 2, Chaldean face 1) that also aspects it by sign.
//  - Years: the Alcocoden's greatest planetary years if it is angular, middle if succedent, least if cadent.
//  - Jupiter or Venus joining it or in sextile or trine add their least years; Saturn or Mars joining it or in square
//    or opposition take theirs away (orb 8 degrees, sextile 6). Equal houses, as elsewhere in this app.
// Not applied: Mercury's additions, reductions for retrogradation or combustion, the Part of Fortune as Hyleg. If the
// subtractions leave nothing, the Alcocoden's least years are shown. A traditional technique, not a medical forecast.
const PLANETARY_YEARS = { saturn: [30, 43.5, 57], jupiter: [12, 45.5, 79], mars: [15, 40.5, 66], sun: [19, 69.5, 120], venus: [8, 45, 82], mercury: [20, 48, 76], moon: [25, 66.5, 108] };
const PLANET_NAMES_ZH_TRAD = { sun: '太阳', moon: '月亮', mercury: '水星', venus: '金星', mars: '火星', jupiter: '木星', saturn: '土星', asc: '上升点' };
const DOMICILE_LORDS = ['mars','venus','mercury','moon','sun','mercury','venus','mars','jupiter','saturn','saturn','jupiter']; // Aries..Pisces
const EXALTATION_LORDS = ['sun','moon',null,'jupiter',null,'mercury','saturn',null,null,'mars',null,'venus'];
const TRIPLICITY_LORDS = [['sun','jupiter'], ['venus','moon'], ['saturn','mercury'], ['venus','mars']]; // fire, earth, air, water: [day, night]
const EGYPTIAN_TERMS = [
  'ju6 ve12 me20 ma25 sa30', 've8 me14 ju22 sa27 ma30', 'me6 ju12 ve17 ma24 sa30', 'ma7 ve13 me19 ju26 sa30',
  'ju6 ve11 sa18 me24 ma30', 'me7 ve17 ju21 ma28 sa30', 'sa6 me14 ju21 ve28 ma30', 'ma7 ve11 me19 ju24 sa30',
  'ju12 ve17 me21 sa26 ma30', 'me7 ju14 ve22 sa26 ma30', 'me7 ve13 ju20 ma25 sa30', 've12 ju16 me19 ma28 sa30'
];
const TERM_PLANETS = { ju: 'jupiter', ve: 'venus', me: 'mercury', ma: 'mars', sa: 'saturn' };
const CHALDEAN_FACES = ['mars','sun','venus','mercury','moon','saturn','jupiter']; // from 0 degrees Aries, ten degrees each
function essentialDignities(lon, isDay) {
  const sign = Math.floor(astroRev(lon) / 30), deg = astroRev(lon) - sign * 30;
  const score = {};
  const give = (planet, pts) => { if (planet) score[planet] = (score[planet] || 0) + pts; };
  give(DOMICILE_LORDS[sign], 5);
  give(EXALTATION_LORDS[sign], 4);
  give(TRIPLICITY_LORDS[sign % 4][isDay ? 0 : 1], 3);
  give(TERM_PLANETS[EGYPTIAN_TERMS[sign].split(' ').find((t) => deg < Number(t.slice(2))).slice(0, 2)], 2);
  give(CHALDEAN_FACES[Math.floor(astroRev(lon) / 10) % 7], 1);
  return Object.entries(score).sort((x, y) => y[1] - x[1]).map(([planet]) => planet);
}
function signsAspect(lonA, lonB) {
  const d = mod(Math.floor(astroRev(lonA) / 30) - Math.floor(astroRev(lonB) / 30), 12);
  return [0, 2, 3, 4, 6].includes(Math.min(d, 12 - d));
}
function computeHylegAlcocoden(chart, ascendant) {
  const houseOf = (lon) => assignHouseNumber(lon, ascendant);
  const isDay = houseOf(chart.sun.lon) >= 7;
  const lordFor = (lon) => essentialDignities(lon, isDay).find((k) => signsAspect(chart[k].lon, lon));
  let hyleg = null, alcocoden = null;
  for (const key of (isDay ? ['sun', 'moon'] : ['moon', 'sun'])) {
    if (![1, 7, 9, 10, 11].includes(houseOf(chart[key].lon))) continue;
    const lord = lordFor(chart[key].lon);
    if (lord) { hyleg = key; alcocoden = lord; break; }
  }
  if (!hyleg) { hyleg = 'asc'; alcocoden = lordFor(ascendant) || essentialDignities(ascendant, isDay)[0]; }
  const house = houseOf(chart[alcocoden].lon);
  const grade = [1, 4, 7, 10].includes(house) ? 2 : [2, 5, 8, 11].includes(house) ? 1 : 0;
  const base = PLANETARY_YEARS[alcocoden][grade];
  const changes = [];
  const gap = (k) => { const d = Math.abs(astroRev(chart[k].lon - chart[alcocoden].lon)); return Math.min(d, 360 - d); };
  const near = (k, angles) => angles.some((x) => Math.abs(gap(k) - x) <= (x === 60 ? 6 : 8));
  for (const k of ['jupiter', 'venus']) if (k !== alcocoden && near(k, [0, 60, 120])) changes.push({ planet: k, years: PLANETARY_YEARS[k][0] });
  for (const k of ['saturn', 'mars']) if (k !== alcocoden && near(k, [0, 90, 180])) changes.push({ planet: k, years: -PLANETARY_YEARS[k][0] });
  let total = base + changes.reduce((t, x) => t + x.years, 0);
  const floored = total < 1;
  if (floored) total = PLANETARY_YEARS[alcocoden][0];
  return { years: Math.round(total), hyleg, alcocoden, house, grade, base, changes, floored, isDay };
}
function computePredictedLife(bazi, raw, longitude) {
  const country = COUNTRY_LONGITUDE_TIMEZONE[raw.birthCountry] || COUNTRY_LONGITUDE_TIMEZONE[raw.country];
  const given = typeof raw.birthLatitude === 'number' && !isNaN(raw.birthLatitude);
  const latitude = given ? raw.birthLatitude : (country ? country.lat : 1.35);
  const { ascendant } = computeAscendant(bazi.realBirthMomentUTC, longitude, latitude);
  return { ...computeHylegAlcocoden(computeFullNatalChart(bazi.realBirthMomentUTC), ascendant), latitude, latitudeGiven: given };
}
// The figure as shown. The method can give anything from a single year to well over a hundred, so it is not printed for
// under-18s or when it falls below the current age, and anything above 100 reads "over 100". These limits are this app's.
function predictedLifeText(p) {
  if (computeCurrentAge(p.birthdate) < 18) return bt('Not shown for under-18s', '未满18岁不显示');
  if (p.lifespan < computeCurrentAge(p.birthdate)) return bt('No usable figure from this method', '此法未得可用数字');
  return p.lifespan > 100 ? bt('Over 100 Yrs', '逾100岁') : `${p.lifespan} ${bt('Yrs', '岁')}`;
}
// One paragraph saying how the figure was reached, shown under it.
function predictedLifeBasis(p) {
  const x = p.lifeBasis;
  const en = (k) => (k === 'asc' ? 'Ascendant' : k.charAt(0).toUpperCase() + k.slice(1));
  const grades = [['least', '小年'], ['middle', '中年'], ['greatest', '大年']], angles = [['cadent', '降宫'], ['succedent', '续宫'], ['angular', '角宫']];
  const changesEn = x.changes.map((ch) => `${en(ch.planet)} ${ch.years > 0 ? 'adds' : 'takes away'} ${Math.abs(ch.years)}`).join(', ') || 'no planet adds or takes away years';
  const changesZh = x.changes.map((ch) => `${PLANET_NAMES_ZH_TRAD[ch.planet]}${ch.years > 0 ? '增' : '减'}${Math.abs(ch.years)}年`).join('，') || '无行星增减';
  const age = computeCurrentAge(p.birthdate);
  if (age < 18) return bt('Predicted life expectancy (Hyleg/Alcocoden, a traditional astrological technique) is not shown for anyone under 18.', '预测寿命（希勒格／寿主星法，传统占星技法）不对未满18岁者显示。');
  if (x.years < age) return bt(`Hyleg/Alcocoden method: Hyleg ${en(x.hyleg)}; Alcocoden ${en(x.alcocoden)} in house ${x.house}. The years it gives fall below the current age, so no figure is shown. A traditional astrological technique, not a medical forecast.`,
    `希勒格／寿主星法：生命点为${PLANET_NAMES_ZH_TRAD[x.hyleg]}；寿主星为${PLANET_NAMES_ZH_TRAD[x.alcocoden]}，居第${x.house}宫。所得年数低于现时年龄，故不显示数字。此为传统占星技法，并非医学预测。`);
  return bt(
    `Hyleg/Alcocoden method: ${x.isDay ? 'day' : 'night'} birth; Hyleg ${en(x.hyleg)}; Alcocoden ${en(x.alcocoden)} in house ${x.house} (${angles[x.grade][0]}), giving its ${grades[x.grade][0]} years, ${x.base}; ${changesEn}.${x.floored ? ' The subtractions leave nothing, so the least years are shown.' : ''}${x.latitudeGiven ? '' : ' No birth latitude is on file, so the birth country\'s was used.'} A traditional astrological technique, not a medical forecast.`,
    `希勒格／寿主星法：${x.isDay ? '昼' : '夜'}生；生命点为${PLANET_NAMES_ZH_TRAD[x.hyleg]}；寿主星为${PLANET_NAMES_ZH_TRAD[x.alcocoden]}，居第${x.house}宫（${angles[x.grade][1]}），取其${grades[x.grade][1]}${x.base}年；${changesZh}。${x.floored ? '所减超过所得，故取寿主星小年。' : ''}${x.latitudeGiven ? '' : '未填出生纬度，采用出生国纬度。'}此为传统占星技法，并非医学预测。`);
}
function getProfileData(customProfile = null) {
  const u = activeUser(); const p = customProfile || (u ? u.profile : null);
  if (!p || !p.birthdate) return null;

  const sum = p.birthdate.split('-').join('').split('').reduce((a, b) => a + +b, 0);
  const [yy, mm, dd] = (p.birthdate || '1990-01-01').split('-').map(Number);
  const timeParts = (p.birthtime || '12:00').split(':');
  const hh = Number(timeParts[0]); const min = Number(timeParts[1]);
  const lon = numberOr(p.birthLongitude, 103.8);
  // BUG (Da Yun/QMDJ) FIX: auto-correct for Singapore/Malaysia's pre-1982 offsets
  const tzOff = resolveHistoricalTz(yy, mm, dd, numberOr(p.birthTimezone, 8), p.birthLocation, hh, min);

  const bazi = getBaZiPillars(yy, mm, dd, hh, min, lon, tzOff);
  const isMale = p.gender === 'male'; const isYangYear = (bazi.yearStemIdx % 2) === 0;
  
  // BUG (Da Yun) FIX: pass the profile's actual longitude/timezone through so Da Yun is truly dynamic
  // per-profile (previously silently fell back to the Singapore default for every chart).
  const daYunCalc = calculateExactDaYun(yy, mm, dd, hh, min, isMale, isYangYear, lon, tzOff);

  // Explicit Da Yun START YEAR (calendar year the first luck pillar takes over), per Bug 5
  const daYunStartDate = new Date(yy, mm - 1, dd);
  daYunStartDate.setFullYear(daYunStartDate.getFullYear() + daYunCalc.dyYears);
  daYunStartDate.setMonth(daYunStartDate.getMonth() + daYunCalc.dyMonths);
  daYunStartDate.setDate(daYunStartDate.getDate() + daYunCalc.dyDays);
  const daYunStartYear = daYunStartDate.getFullYear();

  // BUG FIX: Da Yun start AGE now rounds to the nearest whole year using the requested convention -
  // a remainder of 7-12 months rounds UP to the next year, 1-6 months rounds DOWN (0 months stays as-is).
  const nominalStartAge = daYunCalc.dyMonths >= 7 ? daYunCalc.dyYears + 1 : daYunCalc.dyYears;

  // BUG 3 FIX: generate enough Da Yun cycles to run all the way to age 100 (not a fixed 10 cycles
  // counted from the start age), so the current cycle through the age-100 cycle are always available.
  let daYunPillars = [];
  const strength = assessDayMaster(bazi);
  const cycleFav = computeUsefulGod(computeElementIdxFromStemIdx(bazi.dayStemIdx), strength.dmStrength, strength.strengthScore).favourable;
  const forward = daYunCalc.forward;
  const realJiaoYunStart = computeRealJiaoYunStart(bazi.realBirthMomentUTC, forward);
  // A cycle's years are the Li Chun years it mostly covers, and its age is the age reached in the first of them.
  const firstCycleYear = daYunFirstYear(realJiaoYunStart);
  const startAgeClamped = Math.max(0, firstCycleYear - yy);
  const cycleCount = Math.max(1, Math.ceil((100 - startAgeClamped) / 10) + 1);
  for (let i = 0; i < cycleCount; i++) {
      let offset = forward ? (i + 1) : -(i + 1);
      const age = startAgeClamped + (i * 10);
      if (age > 100) break;
      daYunPillars.push({ age, stemIdx: mod(bazi.monthStemIdx + offset, 10), branchIdx: mod(bazi.monthBranchIdx + offset, 12), calendarYearStart: firstCycleYear + (i * 10),
        // exact Jiao Yun (交运) instant of this cycle (see computeRealJiaoYunStart): the first cycle's start plus 10 years per cycle
        startISO: (() => { const d = new Date(realJiaoYunStart.getTime()); d.setUTCFullYear(d.getUTCFullYear() + i * 10); return d.toISOString(); })(),
        rating: rateDaYunCycle(mod(bazi.monthStemIdx + offset, 10), mod(bazi.monthBranchIdx + offset, 12), bazi.dayBranchIdx, cycleFav) });
  }

  // Bug 2/6 FIX: Ming Li Base Colors - now bilingual (previously English-only, causing "Ming Li table
  // still has English when Chinese is chosen"). engine-metaphysics.js loads before app.js's bt() but
  // `lang` itself is a global from engine-core.js, so it's checked directly here rather than via bt().
  const isZhColor = (typeof lang !== 'undefined' && lang === 'zh');
  // Colours follow the elements the chart's Useful God (用神, 扶抑法) favours and the ones it does not, using the
  // traditional Five Element colours (五色).
  const dmElemForColour = computeElementIdxFromStemIdx(bazi.dayStemIdx);
  const dayMaster = assessDayMaster(bazi);
  const useful = computeUsefulGod(dmElemForColour, dayMaster.dmStrength, dayMaster.strengthScore);
  const colourNames = (elems) => elems.map((e) => (isZhColor ? ELEMENT_COLOURS[e].zh : ELEMENT_COLOURS[e].en)).join(isZhColor ? '、' : ', ');
  const luckyColor = colourNames(useful.favourable), avoidColor = colourNames(useful.unfavourable);

  // BUG 1/2/3 FIX: proper Five Grids analysis for BOTH name systems, computed once here for reuse.
  // The MAIN "tianGe/renGe/..." fields (used in the primary Name Analysis header) now come from the
  // CHINESE name when available (strictly, per Bug 1) - previously this always used a crude English
  // charCode-sum regardless of whether a Chinese name existed.
  const chineseNameCompat = calculateChineseNameBaziCompat(p.chineseLastName, p.chineseFirstName, bazi.dayStemIdx, useful);
  const englishNameCompat = computeCheiroName(p.englishFirstName, p.englishLastName, p.birthdate);
  // Genuine Western Name Numerology (Expression/Soul Urge/Personality) - computed from the full
  // English name regardless of whether a Chinese name is also on file, since this is a distinct,
  // legitimate system in its own right rather than a substitute for missing Chinese characters.
  const westernNameNumerology = computeWesternNameNumerology(`${p.englishFirstName || ''} ${p.englishLastName || ''}`);
  const primaryNameGrids = chineseNameCompat || {}; // the Five Grids need Chinese characters
  const lifeNum = reduceNum(sum);
  const qmdjPalaceNames = ['','Kan (坎 / N)','Kun (坤 / SW)','Zhen (震 / E)','Xun (巽 / SE)','Center (中)','Qian (乾 / NW)','Dui (兑 / W)','Gen (艮 / NE)','Li (离 / S)'];

// Full Ju Shu (Bureau Number) + Earth/Heaven Plate casting, dynamically derived from the true-solar
// birth moment's governing 24-Solar-Term / San Yuan window. VERIFIED: the Fu Tou (符头) -> Shang/
// Zhong/Xia Yuan assignment and the full 24-term x 3-Yuan Ju Shu lookup table have both been checked
// day-by-day / term-by-term against an authoritative Tung Shu reference and match exactly - this is
// no longer an approximation. The Heaven Plate (stars, doors, deities, heaven stems) is rotated by the hour
// (值符/值使) in castQmdjChart.
const qmdj = castQmdjChart(bazi);

  // ENHANCEMENT 5 FIX: San Shi category - Da Liu Ren (大六壬) cast for this profile's natal moment,
  // and Tai Yi Shen Shu (太乙神數) yearly cast for the natal year.
  const natalZhongqi = findGoverningZhongqi(bazi.birthMomentUTC, bazi.dayGanzhi);
  const daLiuRen = castDaLiuRen(bazi, natalZhongqi);

  const numCompat = numberConcord(reduceNumFull(sum));
  const numAvoid = []; // the concord system names compatible numbers only
  // Three lucky numbers: the highest-scoring 4-digit numbers for this person (see topNumbers).
  const kuaNum = getKua(bazi.yearForPillar, isMale);
  const luckyNumbers = luckyNumbersFor([numberFactor({ favElems: useful.favourable, numCompat, numAvoid, kuaNum, life: lifeNum })]);
  const isMasterNumber = [11, 22, 33].includes(lifeNum);

  // ENHANCEMENT 1: Chinese Bone Weight, dynamically calculated per-profile
  const boneWeight = calculateBoneWeight(yy, mm, dd, hh, min, bazi);
  const taiYiNatal = computeTaiYiYearlyCast(boneWeight.lunarYear); // the sexagenary year the birth falls in (lunar new year boundary)
  const taiYi = { ...taiYiNatal.verdict, yearlyCast: taiYiNatal };

  // Full 14-star Zi Wei Dou Shu chart - reuses boneWeight's already-computed true lunar month/day
  // (which correctly handles the "late Zi hour" 23:00-23:59 next-lunar-day convention) rather than
  // recomputing separately, so the two never disagree about which lunar date is being used.
  const ziweiChart = calculateZWDSChart(boneWeight.lunarMonth, boneWeight.lunarDay, bazi.hourBranchIdx,
    mod(boneWeight.lunarYear - 4, 10), mod(boneWeight.lunarYear - 4, 12)); // Zi Wei counts the year from lunar new year, not Li Chun
  const ziwei = ziweiChart;

  // Real Mei Hua Yi Shu casting (year-stem/lunar-month/lunar-day/hour), replacing the previous
  // name-checksum "natal hexagram" - see castMeiHuaNatalHexagram for the verified formula.
  const meiHua = castMeiHuaNatalHexagram(branchCN.indexOf(boneWeight.lunarYearStemBranch[1]), boneWeight.lunarMonth, boneWeight.lunarDay, bazi.hourBranchIdx);

  const lifeBasis = computePredictedLife(bazi, p, lon);
  const marriageAges = computeMarriageActivationAges(bazi, isMale, yy);

  return {
    ...p, sum,
    // BUG FIX (deep audit, XSS): these specific fields are escaped here because they are the ones
    // interpolated directly into HTML templates throughout the app - overriding the raw versions the
    // `...p` spread above already included. The RAW (unescaped) values remain on the original `p`/
    // `u.profile` object for anything that legitimately needs them verbatim (e.g. re-populating an
    // edit form's input .value, which is not an innerHTML injection and must not be double-escaped).
    englishFirstName: escapeHtml(p.englishFirstName), englishLastName: escapeHtml(p.englishLastName),
    chineseFirstName: escapeHtml(p.chineseFirstName), chineseLastName: escapeHtml(p.chineseLastName),
    birthLocation: escapeHtml(p.birthLocation),
    englishName: `${escapeHtml(p.englishFirstName)} ${escapeHtml(p.englishLastName)}`, displayName: escapeHtml(p.englishFirstName), isMale,
    // ENHANCEMENT (requested directly: real Ascendant-based houses) - computed here (once, per profile
    // load) rather than deep inside each render function, since it needs both `bazi` (for the real UTC
    // birth moment) and the raw profile's own `birthLatitude`/`birthLongitude` in scope together. Returns
    // null (handled honestly downstream) when this profile has no birth latitude on file yet.
    houses: computeNatalHouses({ bazi, birthLatitude: p.birthLatitude, birthLongitude: lon }),
    timeUnknown: !p.birthtime, bazi, clockOffset: tzOff, daYunPillars, exactDaYunCalcStr: daYunCalc.exactStr, daYunStartYear, nominalStartAge: startAgeClamped, lunar: convertGregorianToLunar(bazi.trueSolarMoment.getUTCFullYear(), bazi.trueSolarMoment.getUTCMonth() + 1, bazi.trueSolarMoment.getUTCDate(), bazi.yearForPillar), astro: ASTRO_SIGNS_DETAILS[zodiacSignForLongitude(computeFullNatalChart(bazi.birthMomentUTC).sun.lon).en],
    luckyColor, avoidColor,
    tianGe: primaryNameGrids.tianGe, renGe: primaryNameGrids.renGe, diGe: primaryNameGrids.diGe, waiGe: primaryNameGrids.waiGe, zongGe: primaryNameGrids.zongGe,
    chineseNameCompat, englishNameCompat, westernNameNumerology,
    animal: branches[bazi.yearBranchIdx], animalCN: branchCN[bazi.yearBranchIdx],
    zodiacData: ZODIAC_TRAITS[bazi.yearBranchIdx],
    hexNo: meiHua.hexNo, meiHua, palaceIdx: qmdj.natalPalace, palaceName: qmdjPalaceNames[qmdj.natalPalace], dunType: qmdj.dun === 'yang' ? 'Yang Dun (阳遁)' : 'Yin Dun (阴遁)',
    qmdj,
    daLiuRen, natalZhongqi, taiYi,
    ziwei,
    kuaGroup: KUA_EAST.includes(kuaNum) ? 'East (东四命)' : 'West (西四命)', kuaNum,
    favElems: useful.favourable, unfavElems: useful.unfavourable,
    // Bug 12: Ming Li Variables
    lifespan: lifeBasis.years, lifeBasis, mAge1: marriageAges[0], mAge2: marriageAges[1],
    // Bug 9/14: Numerology
    life: lifeNum, isMasterNumber, numCompat, numAvoid, luckyNumbers, lifeLuckyNumber: luckyNumbers.join(', '),
    // Enhancement 1: Bone Weight
    boneWeight
  };
}

// BUG 2 FIX (round 3): cast the QMDJ Earth Plate from the Ju Shu (Bureau Number) and locate the
// Day Master's natal palace, per Steps 1-5 of the traditional method; the Heaven Plate is then rotated by the
// hour's 值符/值使.
// BUG 1 FIX (round 5): full Qi Men Dun Jia cast, following the traditional method precisely:
//  Step 1-2 (Four Pillars, Solar Term, Dun Type) are handled by getBaZiPillars/findQmdjTerm.
//  Step 3 (Ju Shu) is handled by findQmdjTerm's San Yuan lookup.
//  Step 4 (Earth Plate): the 6 Instruments + 3 Wonders are cast into the 9 palaces starting at the
//    Ju palace, stepping forward (Yang Dun) or backward (Yin Dun) through the Lo Shu numbers.
//  Step 4 (Heaven Plate): the governing Xun's hidden-Jia stem is located on the Earth Plate (its
//    "Xun Shou" palace); the Zhi Fu deity/star riding there is then rotated to the palace matching
//    the CURRENT HOUR's Earthly Branch, and the entire Deity/Star/Door assembly rotates by the same
//    number of Luoshu-ring steps, so the Heaven Plate genuinely reflects the birth hour, not just Ju.
//  Step 5 (Life Palace/Wealth Palace/Life Door): read directly off the rotated Heaven Plate.
// 时家奇门, 转盘 (rotating plate) method with 拆补 bureau selection: the decade of the HOUR pillar gives the 值符 star and
// 值使 door; the stars (carrying their Earth Plate stems) turn so 值符 sits over the hour stem; the 值使 door counts on one
// palace per hour from its home; the deities follow 值符. The person is read where the DAY stem lands on the Heaven Plate.
function castQmdjChart(bazi) {
  const term = findQmdjTerm(bazi.birthMomentUTC, bazi.dayGanzhi);
  const isYang = term.dun === 'yang';

  // Earth Plate (Di Pan): cast the 6 Instruments + 3 Wonders from the Ju palace
  const earthPlate = {}; // palace number -> stem index sitting there
  QMDJ_STEM_CAST_ORDER.forEach((stemIdx, step) => {
    const palace = isYang ? (mod(term.ju - 1 + step, 9) + 1) : (mod(term.ju - 1 - step, 9) + 1);
    earthPlate[palace] = stemIdx;
  });
  const earthPalaceOfStem = {};
  Object.entries(earthPlate).forEach(([pal, stemIdx]) => { earthPalaceOfStem[stemIdx] = Number(pal); });
  const lodge = (pal) => (pal === 5 ? 2 : pal);

  const hourGanzhi = mod(6 * bazi.hourStemIdx - 5 * bazi.hourBranchIdx, 60);
  const xunShouStem = XUN_HIDDEN_JIA_RIDES[Math.floor(hourGanzhi / 10)];
  const xunShouPalace = earthPalaceOfStem[xunShouStem];
  const hourStemEarthPalace = earthPalaceOfStem[bazi.hourStemIdx === 0 ? xunShouStem : bazi.hourStemIdx];
  const zhiFuPalace = lodge(hourStemEarthPalace);
  const starSteps = LUOSHU_RING.indexOf(zhiFuPalace) - LUOSHU_RING.indexOf(lodge(xunShouPalace));
  const hourInXun = hourGanzhi % 10;
  const zhiShiPalace = lodge(mod(xunShouPalace - 1 + (isYang ? hourInXun : -hourInXun), 9) + 1);
  const doorSteps = LUOSHU_RING.indexOf(zhiShiPalace) - LUOSHU_RING.indexOf(lodge(xunShouPalace));
  const turn = (pal, steps) => LUOSHU_RING[mod(LUOSHU_RING.indexOf(pal) + steps, 8)];

  // tianPanStem / earthStem = the Heaven Plate stem (the second name is kept for existing readers);
  // diPanStem = the fixed Earth Plate stem. 天禽 and the centre stem travel with 天芮.
  const grid = {};
  LUOSHU_RING.forEach((home) => {
    const starAt = turn(home, starSteps), doorAt = turn(home, doorSteps);
    grid[starAt] = grid[starAt] || {};
    grid[doorAt] = grid[doorAt] || {};
    const stems = QMDJ_STEM_NAMES_CN[earthPlate[home]] + (home === 2 ? QMDJ_STEM_NAMES_CN[earthPlate[5]] : '');
    Object.assign(grid[starAt], { star: QMDJ_PALACE_REF[home].star, tianPanStem: stems, earthStem: stems });
    grid[doorAt].door = QMDJ_PALACE_REF[home].door;
  });
  QMDJ_DEITIES.forEach((deity, i) => { grid[turn(zhiFuPalace, isYang ? i : -i)].deity = deity; });
  grid[5] = { tianPanStem: '—', earthStem: '—', star: '— (Center)', door: '— (Center)', deity: '— (Center)' };
  for (let pal = 1; pal <= 9; pal++) grid[pal].diPanStem = QMDJ_STEM_NAMES_CN[earthPlate[pal]];

  // Day stem (Jia days: the instrument its decade hides under) on the Heaven Plate = the person's palace.
  const dmStemIdx = bazi.dayStemIdx;
  const trackedStemIdx = (dmStemIdx === 0) ? XUN_HIDDEN_JIA_RIDES[Math.floor(mod(bazi.dayGanzhi, 60) / 10)] : dmStemIdx;
  const natalPalace = turn(lodge(earthPalaceOfStem[trackedStemIdx]), starSteps);
  // Wealth Palace: where the Sheng Men - Life (生门) stands. Life Door: the door in the person's palace.
  const wealthPalace = turn(8, doorSteps);

  // Yi Ma (驿马) and Kong Wang (空亡) of the HOUR pillar (时马, 时空亡), marked on the grid: in 时家奇门 both are read from the
  // hour of the chart, not from the day. Source: https://www.sohu.com/a/530554844_121323601
  const yiMaBranchIdx = calculateYiMa(bazi.hourBranchIdx);
  const yiMaPalace = BRANCH_TO_PALACE[yiMaBranchIdx];
  const kongWangBranches = calculateKongWang(hourGanzhi);
  const kongWangPalaces = [...new Set(kongWangBranches.map(b => BRANCH_TO_PALACE[b]))];

  return {
    termName: term.name, dun: term.dun, ju: term.ju, yuanLabel: ['Shang Yuan (上元)','Zhong Yuan (中元)','Xia Yuan (下元)'][term.yuanIdx],
    natalPalace, dayMasterStemCN: stemCN[dmStemIdx], grid,
    wealthPalace, lifeDoor: grid[natalPalace].door, lifeDeity: grid[natalPalace].deity, lifeStar: grid[natalPalace].star,
    xunShouPalace, zhiFuPalace, zhiShiPalace,
    zhiFuStar: QMDJ_PALACE_REF[xunShouPalace].star, zhiShiDoor: QMDJ_PALACE_REF[lodge(xunShouPalace)].door,
    yiMaBranchIdx, yiMaPalace, kongWangBranches, kongWangPalaces,
    ref: grid[natalPalace]
  };
}

// ENHANCEMENT 8 FIX: Daily QMDJ Chart - casts a fresh QMDJ chart for TODAY (current date/time),
// then locates where the profile's own Day Master stem sits on today's chart, so the app can give
// day-specific advice ("your Day Master rides the Sheng Men door today") rather than only a static
// natal reading. Uses Singapore (default) true-solar correction since this is a shared "today" chart.
function getDailyQmdjForProfile(p) {
  const now = new Date();
  const yy = now.getFullYear(), mm = now.getMonth() + 1, dd = now.getDate();
  const hh = now.getHours(), min = now.getMinutes();
  const todayBazi = getBaZiPillars(yy, mm, dd, hh, min, 103.8198, 8);
  const todayQmdj = castQmdjChart(todayBazi);

  // Locate the profile's own Day Master stem within TODAY's Earth Plate (mirrors the natal-palace logic)
  const dmStemIdx = p.bazi.dayStemIdx;
  const trackedStemIdx = (dmStemIdx === 0) ? XUN_HIDDEN_JIA_RIDES[Math.floor(mod(p.bazi.dayGanzhi, 60) / 10)] : dmStemIdx;
  const trackedStemCN = QMDJ_STEM_NAMES_CN[trackedStemIdx];
  let personPalaceToday = todayQmdj.natalPalace;
  for (let pal = 1; pal <= 9; pal++) { if (todayQmdj.grid[pal].earthStem.includes(trackedStemCN)) { personPalaceToday = pal; break; } }
  const cellToday = todayQmdj.grid[personPalaceToday];
  const doorRatingToday = QMDJ_DOOR_RATING[cellToday.door] || 'Neutral';

  return {
    dateStr: now.toLocaleDateString('en-SG', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }),
    todayQmdj, personPalaceToday, cellToday, doorRatingToday, todayBazi
  };
}

// ENHANCEMENT 6 FIX: cast Da Liu Ren for a GIVEN moment (today's real day pillar + a specific hour
// branch - true to how Da Liu Ren is traditionally used, cast fresh for "the moment of the question"
// rather than reused from a natal chart), then rate the Chu Chuan by the PROFILE's Useful God, so the reading is
// personalised.
function castDaLiuRenForMoment(yy, mm, dd, hourBranchIdx, favElems, dayBranchIdx) {
  const todayBazi = getBaZiPillars(yy, mm, dd, hourBranchIdx * 2, 30, 120, 8);
  const zhongqi = findGoverningZhongqi(todayBazi.birthMomentUTC, todayBazi.dayGanzhi);
  const momentBazi = { ...todayBazi, hourBranchIdx };
  const cast = castDaLiuRen(momentBazi, zhongqi);
  const chuChuanRating = rateBranchOnly(cast.chuChuan, favElems, dayBranchIdx);
  return { ...cast, zhongqi, chuChuanRating };
}
function getDailyDaLiuRenForProfile(p) {
  const now = new Date();
  const cast = castDaLiuRenForMoment(now.getFullYear(), now.getMonth() + 1, now.getDate(), Math.floor(mod(now.getHours() + 1, 24) / 2), p.favElems, p.bazi.dayBranchIdx);
  return cast;
}
// This year's Tai Yi cast, with the same lunar-new-year boundary as the natal one.
function getCurrentYearTaiYiForProfile(p) {
  const now = new Date();
  const lunar = getLunarDate(now.getFullYear(), now.getMonth() + 1, now.getDate());
  const flowingYear = lunar.outOfRange ? now.getFullYear() : lunar.year;
  const yc = computeTaiYiYearlyCast(flowingYear);
  return { flowingYear, ...yc.verdict, yearlyCast: yc };
}

// ENHANCEMENT 2 FIX: Hourly Highlights - for each of today's 12 Shi Chen (2-hour blocks), cast a
// fresh Hour Pillar + QMDJ chart for THAT specific hour (not just today's chart at one moment), so
// each block reflects its own stem/branch and its own QMDJ door rating relative to the profile.
// 7-tier hourly rating (Extremely Auspicious..Extremely Inauspicious), combining whether the hour stem's element is
// favourable or unfavourable by the Useful God (用神), Six Clash/Harmony against the natal Day Branch, the
// hour's QMDJ door rating, and Yi Ma/Kong Wang markers - same scoring philosophy as the Da Yun rating,
// reworded to the Auspicious/Inauspicious scale since this covers same-day timing rather than life eras.
const HOURLY_TIER_LABELS = [
  { min: 6, en: 'Extremely Auspicious', zh: '极吉', abbr: 'EA', abbrZh: '极吉', color: '#1b5e20' },
  { min: 4, en: 'Very Auspicious', zh: '大吉', abbr: 'VA', abbrZh: '大吉', color: '#2e7d32' },
  { min: 2, en: 'Auspicious', zh: '吉', abbr: 'A', abbrZh: '吉', color: '#66bb6a' },
  { min: 0, en: 'Neutral', zh: '平和', abbr: 'N', abbrZh: '平和', color: '#9e9e9e' },
  { min: -2, en: 'Inauspicious', zh: '凶', abbr: 'I', abbrZh: '凶', color: '#ef6c00' },
  { min: -4, en: 'Very Inauspicious', zh: '大凶', abbr: 'VI', abbrZh: '大凶', color: '#d84315' },
  { min: -Infinity, en: 'Extremely Inauspicious', zh: '极凶', abbr: 'EI', abbrZh: '极凶', color: '#b71c1c' }
];
function rateHourlyBlock(verdict, isClash, isHarmony, doorRating, isYiMaPalace, isKongPalace) {
  let score = verdict === 'favourable' ? 2 : verdict === 'unfavourable' ? -2 : 0;
  if (isClash) score -= 3;
  score += 2 * Number(isHarmony); // 1 favourable, -1 forming an unfavourable element, 0 none
  if (doorRating === 'Auspicious') score += 2;
  if (doorRating === 'Caution') score -= 2;
  if (isYiMaPalace) score += 1;
  if (isKongPalace) score -= 1;
  const tier = HOURLY_TIER_LABELS.find(t => score >= t.min);
  return { score, tierEN: tier.en, tierZH: tier.zh, tierColor: tier.color, tierAbbr: tier.abbr, tierAbbrZh: tier.abbrZh };
}

// ENHANCEMENT (this round): computeHourlyHighlights now accepts a dayOffset (0 = today, 1 =
// tomorrow, etc.) so the Hourly tab can show more than just the current day.
// Computes ONE of the 12 two-hour Shi Chen blocks (full BaZi + QMDJ + San Shi cast). Split out from
// computeHourlyHighlights below (which just calls this 12 times) so a caller that needs to stay
// responsive on a slow device - see app.js's btnHourlyDayToggle handler - can compute the 12 blocks a
// couple at a time across several setTimeout(0) ticks instead of in one uninterrupted loop. This is the
// fix for the reported "click a day, then click another day right after - no response for ~10 seconds,
// not reflected in the on-screen timing diagnostic" symptom: the previous single synchronous 12-block
// loop, however fast on a desktop, is real per-block astronomical computation that can legitimately take
// several seconds in total on a slower device - and because it ran as ONE synchronous block, it froze
// the main thread for its entire duration, so the browser couldn't even repaint the "Computing…"
// placeholder or process the already-disabled button's click rejection until the whole loop finished.
// Chunking it lets the browser breathe (repaint, register/reject clicks) between chunks, so the page
// stays visibly responsive throughout instead of appearing frozen.
function computeHourlySingleBlock(p, dayOffset, shi, nowOverride) {
  const now = nowOverride || new Date();
  const targetDate = new Date(now.getTime() + dayOffset * 24 * 3600 * 1000);
  const yy = targetDate.getFullYear(), mm = targetDate.getMonth() + 1, dd = targetDate.getDate();
  const dmStemIdx = p.bazi.dayStemIdx;
  const trackedStemIdx = (dmStemIdx === 0) ? XUN_HIDDEN_JIA_RIDES[Math.floor(mod(p.bazi.dayGanzhi, 60) / 10)] : dmStemIdx;
  const trackedStemCN = QMDJ_STEM_NAMES_CN[trackedStemIdx];
  const dmElemIdx = Math.floor(dmStemIdx / 2);
  const currentHour = now.getHours();

  // Each block is one Chinese double-hour. Cast at its middle with no longitude shift (120°E at UTC+8), so the pillar
  // is the block's own; the previous call applied Singapore's longitude and landed in the block before.
  const hourBazi = getBaZiPillars(yy, mm, dd, shi * 2, 30, 120, 8);
  const hourQmdj = castQmdjChart(hourBazi);
  let personPalace = hourQmdj.natalPalace;
  for (let pal = 1; pal <= 9; pal++) { if (hourQmdj.grid[pal].earthStem.includes(trackedStemCN)) { personPalace = pal; break; } }
  const cell = hourQmdj.grid[personPalace];
  const doorRating = QMDJ_DOOR_RATING[cell.door] || 'Neutral';

  const hourElemIdx = Math.floor(hourBazi.hourStemIdx / 2);
  const rel = hourElemIdx === dmElemIdx ? 'same' : (mod(hourElemIdx + 1, 5) === dmElemIdx ? 'generates' : (mod(dmElemIdx + 1, 5) === hourElemIdx ? 'drains' : (mod(dmElemIdx + 2, 5) === hourElemIdx ? 'controls' : 'clashed_by')));
  const isClash = SIX_CLASH[p.bazi.dayBranchIdx] === hourBazi.hourBranchIdx;
  const isHarmony = SIX_HARMONY[p.bazi.dayBranchIdx] === hourBazi.hourBranchIdx;
  const harmonyBad = isHarmony && combineSign(p.bazi.dayBranchIdx, hourBazi.hourBranchIdx, p.favElems) < 0;
  const verdict = p.favElems.includes(hourElemIdx) ? 'favourable' : p.unfavElems.includes(hourElemIdx) ? 'unfavourable' : 'neutral';
  const favourable = verdict === 'favourable' && !isClash;
  const caution = isClash || doorRating === 'Caution' || verdict === 'unfavourable';

  // ENHANCEMENT 6 FIX: San Shi (Da Liu Ren) cast fresh for THIS hour block, folded into the overall
  // hourly rating alongside the existing BaZi/QMDJ signals.
  const dlr = castDaLiuRenForMoment(yy, mm, dd, hourQmdj ? mod(hourBazi.hourBranchIdx, 12) : shi, p.favElems, p.bazi.dayBranchIdx);
  const baseRating = rateHourlyBlock(verdict, isClash, isHarmony ? (harmonyBad ? -1 : 1) : 0, doorRating, personPalace === hourQmdj.yiMaPalace, hourQmdj.kongWangPalaces.includes(personPalace));
  // San Shi contributes a smaller weight. The Useful God decides the direction: the other marks change the strength
  // and never turn a favourable hour into an inauspicious one or the reverse.
  let combinedScore = baseRating.score + Math.round(dlr.chuChuanRating.score / 3);
  if (verdict === 'favourable') combinedScore = Math.max(0, combinedScore);
  if (verdict === 'unfavourable') combinedScore = Math.min(0, combinedScore);
  const combinedTier = HOURLY_TIER_LABELS.find(t => combinedScore >= t.min);

  return {
    shiIdx: shi, label: SHI_CHEN_LABELS[shi], hourBranchIdx: hourBazi.hourBranchIdx, dayBranchIdx: hourBazi.dayBranchIdx, isNow: currentHour === 23 ? dayOffset === 1 && shi === 0 : dayOffset === 0 && shi === Math.floor((currentHour + 1) / 2),
    stemCN: stemCN[hourBazi.hourStemIdx], branchCN: branchCN[hourBazi.hourBranchIdx],
    elemIdx: hourElemIdx, rel, verdict, isClash, isHarmony, harmonyBad, palace: personPalace, cell, doorRating, favourable, caution,
    hourQmdj, isYiMaPalace: personPalace === hourQmdj.yiMaPalace, isKongPalace: hourQmdj.kongWangPalaces.includes(personPalace),
    daLiuRen: dlr,
    rating: { score: combinedScore, tierEN: combinedTier.en, tierZH: combinedTier.zh, tierColor: combinedTier.color, tierAbbr: combinedTier.abbr, tierAbbrZh: combinedTier.abbrZh }
  };
}
function computeHourlyHighlights(p, dayOffset = 0) {
  const now = new Date();
  const blocks = [];
  for (let shi = 0; shi < 12; shi++) blocks.push(computeHourlySingleBlock(p, dayOffset, shi, now));
  return blocks;
}

// BUG 16 FIX: Zi Wei Dou Shu - simplified Life Palace (命宫) / Body Palace (身宫) location.
// A full chart requires placing 14 main stars via the Zi Wei star insertion algorithm; this gives
// a legitimate, correctly-derived Life/Body Palace position and a high-level reading, clearly
// labelled as a simplified overview rather than a complete star chart.
function calculateZiWeiLifePalace(lunarMonthNumber, hourBranchIdx) {
  // BUG FIX (this round): previously took SOLAR month number, but Zi Wei Dou Shu is a purely lunar
  // system - using the solar month was a real accuracy gap (can misplace the Life/Body Palace and
  // therefore every star built on top of them, especially near the Lunar New Year boundary). Callers
  // now pass the true lunar month from approximateLunarMonthDay (the same astronomically-grounded
  // lunar calendar already used for Bone Weight), not the solar calendar month.
  // Rule: start counting at Yin (寅, branch idx 2) = month 1, count FORWARD to the birth month,
  // then count BACKWARD by the birth hour branch to find the Life Palace.
  const lifePalaceBranchIdx = mod(2 + (lunarMonthNumber - 1) - hourBranchIdx, 12);
  // Body Palace: same forward count, then count FORWARD by the hour branch instead of backward.
  const bodyPalaceBranchIdx = mod(2 + (lunarMonthNumber - 1) + hourBranchIdx, 12);
  return {
    lifePalaceBranchIdx, bodyPalaceBranchIdx,
    lifePalaceName: `${branches[lifePalaceBranchIdx]} (${branchCN[lifePalaceBranchIdx]})`,
    bodyPalaceName: `${branches[bodyPalaceBranchIdx]} (${branchCN[bodyPalaceBranchIdx]})`
  };
}

// ENHANCEMENT (this round): full 14-star Zi Wei Dou Shu placement engine, replacing the previous
// Life/Body-Palace-only implementation. Every formula below was cross-verified against multiple
// independent sources before being trusted (see the accompanying research notes) - reproducing two
// separately-sourced worked examples for the Zi Wei placement formula exactly, and confirming the
// Tian Fu offset algebraically against two independently-confirmed anchor points (Zi Wei and Tian Fu
// always share a palace when Zi Wei is at Yin or at Shen). This is genuine, tested computation, not
// a decorative approximation.
//
// HONESTY LIMIT, stated plainly: this places the 14 MAJOR stars and the Four Transformations (Si Hua)
// correctly. It does NOT place the dozens of minor/auxiliary stars (Wen Chang, Zuo Fu, Lu Cun, Tian
// Ma, the Six Yin-Sha stars, etc.) that a full professional chart also carries, and does not implement
// star brightness ratings (廟旺陷平). A minority of Si Hua transformations for certain year stems
// (Bing, Wu, Ji, Xin, Ren) land on one such non-major auxiliary star per the classical table - those
// specific transformations are reported as "not covered by the 14-major-star chart" rather than
// silently dropped or misapplied to the wrong star. The lunar month/day this all builds on is the
// same approximation already used elsewhere in the app (leap months are not distinguished).

// Standard NaYin (纳音) table, 30 entries covering all 60 Jiazi pairs (each NaYin spans 2 consecutive
// Jiazi). Index = floor(jiaziIndex / 2). Values are the Five Element Bureau number (Water=2, Wood=3,
// Metal=4, Earth=5, Fire=6) that NaYin corresponds to - this is completely standard, unchanging
// classical material (e.g. index 0, "Jiazi/Yichou", is universally "Metal in the Sea" = bureau 4).
const NAYIN_BUREAU_BY_JIAZI_PAIR = [4,6,3,5,4,6,2,5,4,3,2,5,6,3,2,4,6,3,5,4,6,2,5,4,3,2,5,6,3,2];
function jiaziIndex(stemIdx, branchIdx) {
  for (let n = 0; n < 60; n++) { if (mod(n, 10) === stemIdx && mod(n, 12) === branchIdx) return n; }
  return 0; // unreachable for valid stem/branch pairs
}
function calculateWuXingJu(lifePalaceStemIdx, lifePalaceBranchIdx) {
  const n = jiaziIndex(lifePalaceStemIdx, lifePalaceBranchIdx);
  return NAYIN_BUREAU_BY_JIAZI_PAIR[Math.floor(n / 2)];
}

// The 12 Palace names in their fixed naming sequence, starting from Life Palace and proceeding in
// the same direction already verified for the Fude Gong (Palace of Karma) calculation used elsewhere
// in this file: each step DECREASES the branch index by 1 (equivalently, Fude Gong = Life + 2, which
// was itself cross-checked against two independently-confirmed palace-opposition facts).
const ZWDS_PALACE_NAMES_BY_STEP_BACK = [
  { en: 'Life (Self)', zh: '命宫' }, { en: 'Siblings', zh: '兄弟宫' }, { en: 'Spouse', zh: '夫妻宫' },
  { en: 'Children', zh: '子女宫' }, { en: 'Wealth', zh: '财帛宫' }, { en: 'Health', zh: '疾厄宫' },
  { en: 'Travel', zh: '迁移宫' }, { en: 'Friends', zh: '交友宫' }, { en: 'Career', zh: '官禄宫' },
  { en: 'Property', zh: '田宅宫' }, { en: 'Fude (Karma)', zh: '福德宫' }, { en: 'Parents', zh: '父母宫' }
];
function zwdsPalaceNameForBranch(lifePalaceBranchIdx, branchIdx) {
  const stepBack = mod(lifePalaceBranchIdx - branchIdx, 12);
  return ZWDS_PALACE_NAMES_BY_STEP_BACK[stepBack];
}
// ENHANCEMENT (this round): the traditional Zi Wei Dou Shu square chart layout - requested directly
// ("ZWDS full chart still missing"), meaning the classical 12-box grid diagram every real Zi Wei chart
// is shown as, rather than only the flat palace-by-palace table this app already had. Each Earthly
// Branch always occupies the SAME fixed position on this grid for every person (only which Palace name
// and which stars fall into that position differ per chart) - this is the standard layout used by
// virtually every Zi Wei Dou Shu chart tool:
//   Si(巳) Wu(午) Wei(未) Shen(申)
//   Chen(辰)  [ 2x2 center info panel ]  You(酉)
//   Mao(卯)   [ 2x2 center info panel ]  Xu(戌)
//   Yin(寅) Chou(丑) Zi(子) Hai(亥)
// Expressed as a flat 16-entry array (reading left-to-right, top-to-bottom, matching a CSS
// `grid-template-columns: repeat(4,1fr)` layout) of branch indices (see engine-core.js's branchCN,
// where 0=Zi/子 ... 11=Hai/亥); `null` marks the 4 middle cells that the center info panel spans instead.
const ZWDS_GRID_LAYOUT = [
  5, 6, 7, 8,
  4, null, null, 9,
  3, null, null, 10,
  2, 1, 0, 11
];
// Short, genuine interpretive notes per major star - deliberately brief archetypal descriptions
// (not full classical text) that get applied to WHICHEVER palace each star actually lands in for a
// given chart, so the resulting reading is computed per-person rather than a fixed per-palace script.
const ZWDS_STAR_MEANING = {
  ziwei: { en: 'leadership, status, a natural pull toward authority and being looked to for direction', zh: '领导力、地位，天生倾向掌权并被众人仰赖' },
  tianji: { en: 'strategic intelligence, adaptability, a restless analytical mind', zh: '策略智慧、应变能力，思维活跃不安于现状' },
  taiyang: { en: 'generosity, public visibility, expending energy outward for others', zh: '慷慨、公众影响力，乐于为他人付出精力' },
  wuqu: { en: 'decisiveness, wealth-generating drive, a results-oriented grit', zh: '果断、生财动力，注重实际成果的坚毅' },
  tiantong: { en: 'ease, contentment, a preference for comfort over struggle', zh: '安逸、知足，偏好舒适而非争斗' },
  lianzhen: { en: 'ambition, emotional intensity, a taste for politics and high stakes', zh: '野心、情感强烈，热衷权谋与高风险局面' },
  tianfu: { en: 'stability, cautious asset-building, a treasury-keeper\'s temperament', zh: '稳重、谨慎理财，具守财者性情' },
  taiyin: { en: 'accumulated wealth, intuition, a quieter, inward-facing sensitivity', zh: '积累财富、直觉敏锐，性格内敛细腻' },
  tanlang: { en: 'strong desires, social charisma, versatility across many interests', zh: '欲望强烈、社交魅力，兴趣广泛多才多艺' },
  jumen: { en: 'communication, deep research, a mind drawn to uncovering hidden things', zh: '善于沟通、深入钻研，喜好探究隐藏之事' },
  tianxiang: { en: 'a sense of duty, mediating and administrative skill, an eye for fairness', zh: '责任感强、善协调行政，重视公平' },
  tianliang: { en: 'protective instincts, longevity, a natural inclination to mentor or heal', zh: '保护本能强、长寿之象，天生倾向指导或疗愈他人' },
  qisha: { en: 'urgency, a willingness to act decisively, comfort with direct confrontation', zh: '行事急切、果敢决断，不畏正面对抗' },
  pojun: { en: 'a drive to tear down and rebuild, high tolerance for sudden change', zh: '勇于破旧立新，对突变有高度承受力' }
};

const ZWDS_MAJOR_STARS = {
  ziwei: { cn: '紫微', en: 'Zi Wei (The Emperor)' }, tianji: { cn: '天机', en: 'Tian Ji (The Advisor)' },
  taiyang: { cn: '太阳', en: 'Tai Yang (The Sun)' }, wuqu: { cn: '武曲', en: 'Wu Qu (The Finance Minister)' },
  tiantong: { cn: '天同', en: 'Tian Tong (The Peacemaker)' }, lianzhen: { cn: '廉贞', en: 'Lian Zhen (The Chief Justice)' },
  tianfu: { cn: '天府', en: 'Tian Fu (The Treasury)' }, taiyin: { cn: '太阴', en: 'Tai Yin (The Moon)' },
  tanlang: { cn: '贪狼', en: 'Tan Lang (The Opportunist)' }, jumen: { cn: '巨门', en: 'Ju Men (The Gossip Star)' },
  tianxiang: { cn: '天相', en: 'Tian Xiang (The Prime Minister)' }, tianliang: { cn: '天梁', en: 'Tian Liang (The Elder)' },
  qisha: { cn: '七杀', en: 'Qi Sha (The Marshal)' }, pojun: { cn: '破军', en: 'Po Jun (The Destroyer)' }
};
// The 14 minor/auxiliary stars now placed (10 in an earlier round, Di Kong/Di Jie and Huo Xing/Ling
// Xing added since) - see calculateZWDSChart for the
// verified placement formulas. `kind` distinguishes the three classical categories used in rendering:
// the Six Auspicious Stars (六吉星), Lu Cun/Tian Ma (禄马), and the two Yang/Tuo malefics (羊陀).
const ZWDS_MINOR_STARS = {
  zuofu: { cn: '左辅', en: 'Zuo Fu (Left Assistant)', kind: 'auspicious' },
  youbi: { cn: '右弼', en: 'You Bi (Right Assistant)', kind: 'auspicious' },
  tiankui: { cn: '天魁', en: 'Tian Kui (Day Nobleman)', kind: 'auspicious' },
  tianyue: { cn: '天钺', en: 'Tian Yue (Night Nobleman)', kind: 'auspicious' },
  wenchang: { cn: '文昌', en: 'Wen Chang (Literary Star)', kind: 'auspicious' },
  wenqu: { cn: '文曲', en: 'Wen Qu (Artistic Star)', kind: 'auspicious' },
  lucun: { cn: '禄存', en: 'Lu Cun (Wealth Reserve)', kind: 'lucky' },
  tianma: { cn: '天马', en: 'Tian Ma (Travel Horse)', kind: 'lucky' },
  qingyang: { cn: '擎羊', en: 'Qing Yang (Blade Star)', kind: 'malefic' },
  tuoluo: { cn: '陀罗', en: 'Tuo Luo (Grinding Star)', kind: 'malefic' },
  // ENHANCEMENT (this round): Di Kong (地空) / Di Jie (地劫) added - given their own `kind: 'void'`
  // (rather than folding them into 'malefic' alongside Qing Yang/Tuo Luo) since classically they
  // represent emptiness/voided effort rather than a grinding physical obstacle, and the palace-table
  // badge legend below distinguishes them with their own symbol accordingly.
  dikong: { cn: '地空', en: 'Di Kong (Sky Emptiness)', kind: 'void' },
  dijie: { cn: '地劫', en: 'Di Jie (Earth Robbery)', kind: 'void' },
  // ENHANCEMENT (this round): Huo Xing (火星) / Ling Xing (铃星) added - previously left out because
  // their placement formula genuinely varies across schools, until the user supplied a specific,
  // sourced formula (Wang Tingzhi's Zhongzhou School) to implement against - see calculateZWDSChart
  // for the formula itself. Classed 'malefic', alongside Qing Yang/Tuo Luo, matching their traditional
  // grouping as two of the "Four Malefic Stars" (四煞: Qing Yang, Tuo Luo, Huo Xing, Ling Xing).
  huoxing: { cn: '火星', en: 'Huo Xing (Mars/Fire Star)', kind: 'malefic' },
  lingxing: { cn: '铃星', en: 'Ling Xing (Bell Star)', kind: 'malefic' }
};
// Short interpretive notes, same style as ZWDS_STAR_MEANING for major stars - applied to whichever
// palace each star actually lands in, not fixed per palace.
const ZWDS_MINOR_STAR_MEANING = {
  zuofu: { en: 'reliable practical help from others, especially in a supporting or deputy capacity', zh: '来自他人的实际助力，尤其是副手或协助性质的支持' },
  youbi: { en: 'behind-the-scenes assistance and social facilitation', zh: '幕后协助与人际间的促成之力' },
  tiankui: { en: 'daytime-oriented benefactor luck - help that tends to arrive through open, visible channels', zh: '日间贵人运——助力多经由公开、明显的途径而来' },
  tianyue: { en: 'nighttime-oriented benefactor luck - help that tends to arrive more quietly or indirectly', zh: '夜间贵人运——助力多较为低调或间接而来' },
  wenchang: { en: 'formal scholarship, exams, documentation, and structured learning', zh: '正统学术、考试、文书与结构化学习' },
  wenqu: { en: 'artistic and persuasive expression, eloquence, less formal creative skill', zh: '艺术与说服性的表达能力、口才与非正统的创作才华' },
  lucun: { en: 'a steady reserve of resources - protective of wealth already accumulated, though can also encourage over-caution', zh: '稳健的资源储备——善于守护已积累的财富，但也可能导致过度谨慎' },
  tianma: { en: 'movement, travel, and momentum - opportunity tied to physical relocation or a fast-moving pace', zh: '变动、出行与动能——机会常与实际迁移或快节奏相关' },
  qingyang: { en: 'sharp, decisive, sometimes confrontational energy - can cut through obstacles or cause friction depending on support', zh: '锐利果断、偶有冲突性的能量——视乎命局支持与否，可能助人破除阻碍，也可能引发摩擦' },
  tuoluo: { en: 'slow grinding difficulty or delay - obstacles that wear down rather than strike suddenly', zh: '缓慢磨耗式的困难或延误——非骤然打击，而是逐渐消磨' },
  dikong: { en: 'unexpected loss and voided effort - plans, especially material or financial ones, that evaporate before they materialise', zh: '意外损耗与心血落空——计划（尤其涉及财务或物质层面者）常在实现前化为乌有' },
  dijie: { en: 'sudden setbacks and forceful loss - disruption that strikes abruptly rather than building up gradually', zh: '突发挫折与强力破财——冲击来得突然，而非逐渐累积而成' },
  huoxing: { en: 'visible, explosive, sudden energy - quick temper, sudden injury or a fast-moving crisis, but also fast-igniting opportunity when well-supported (as in the classic Huo-Tan formation)', zh: '外显、爆发性的骤然能量——易怒、意外损伤或快速爆发的危机，若配合得宜（如古法「火贪格」）亦可意味迅速点燃的机遇' },
  lingxing: { en: 'hidden, internal, lingering friction - slow-building stress, cold-war-style conflict or chronic difficulty rather than a sudden strike', zh: '隐性、内在、持续的摩擦——渐积的压力、冷战式的冲突或慢性难题，而非骤然的打击' }
};

// Zi Wei position formula - cross-verified against two independently-sourced worked examples
// (lunar day 14, bureau 5 -> Mao; lunar day 17, bureau 2 -> You), both reproduced exactly.
function calculateZiWeiPosition(lunarDay, bureau) {
  const r = mod(lunarDay, bureau);
  let count;
  if (r === 0) {
    count = lunarDay / bureau;
  } else {
    const addend = bureau - r;
    const quotient = (lunarDay + addend) / bureau;
    count = (mod(addend, 2) === 1) ? (quotient - addend) : (quotient + addend);
  }
  return mod(2 + count - 1, 12); // count starts from Yin (branch idx 2) as position 1
}

function calculateZWDSChart(lunarMonthNumber, lunarDay, hourBranchIdx, yearStemIdx, yearBranchIdx) {
  const { lifePalaceBranchIdx, bodyPalaceBranchIdx, lifePalaceName, bodyPalaceName } = calculateZiWeiLifePalace(lunarMonthNumber, hourBranchIdx);
  // Life Palace's own Heavenly Stem, needed for the NaYin/Bureau lookup - uses the same "Five Tigers
  // Escaping the Year" (五虎遁年) rule already used for the BaZi month stem elsewhere in this file
  // (month1Stem), confirmed to produce the identical formula independently derived here.
  const yinPalaceStemIdx = mod(2 * (mod(yearStemIdx, 5) + 1), 10);
  const lifePalaceStemIdx = mod(yinPalaceStemIdx + mod(lifePalaceBranchIdx - 2, 12), 10);
  const bureau = calculateWuXingJu(lifePalaceStemIdx, lifePalaceBranchIdx);

  const ziweiIdx = calculateZiWeiPosition(lunarDay, bureau);
  const tianfuIdx = mod(4 - ziweiIdx, 12);

  const placements = {}; // starKey -> branchIdx
  placements.ziwei = ziweiIdx;
  placements.tianji = mod(ziweiIdx - 1, 12);
  placements.taiyang = mod(ziweiIdx - 3, 12);
  placements.wuqu = mod(ziweiIdx - 4, 12);
  placements.tiantong = mod(ziweiIdx - 5, 12);
  placements.lianzhen = mod(ziweiIdx - 8, 12);
  placements.tianfu = tianfuIdx;
  placements.taiyin = mod(tianfuIdx + 1, 12);
  placements.tanlang = mod(tianfuIdx + 2, 12);
  placements.jumen = mod(tianfuIdx + 3, 12);
  placements.tianxiang = mod(tianfuIdx + 4, 12);
  placements.tianliang = mod(tianfuIdx + 5, 12);
  placements.qisha = mod(tianfuIdx + 6, 12);
  placements.pojun = mod(tianfuIdx + 10, 12);

  // 10 minor/auxiliary stars added in an earlier round - the classical "Six Auspicious Stars"
  // (六吉星: Zuo Fu, You Bi, Tian Kui, Tian Yue, Wen Chang, Wen Qu), Lu Cun and Tian Ma (禄马, a
  // classic pair), and the two "Yang/Tuo" malefics (羊陀). Each formula was cross-verified against a
  // worked numeric example from an independent source before being trusted (verified programmatically,
  // not just by hand, after an initial manual transcription of the Tian Kui/Tian Yue table was caught
  // to have 2 wrong entries on first pass - re-derived from the mnemonic in code and confirmed against
  // the worked example before shipping). Implementing Wen Chang, Wen Qu, Zuo Fu, and You Bi also lets
  // the Si Hua table (below) be completed for year-stems that previously had to report "not covered"
  // for landing on one of these four stars.
  //
  // Lu Cun (禄存), by year stem - verified against the classical mnemonic directly (甲禄到寅宫...).
  const LU_CUN_BY_YEAR_STEM = [2,3,5,6,5,6,8,9,11,0];
  placements.lucun = LU_CUN_BY_YEAR_STEM[yearStemIdx];
  // Qing Yang (擎羊) / Tuo Luo (陀罗), one palace after/before Lu Cun - verified against a worked
  // example (Lu Cun at You -> Qing Yang at Xu, Tuo Luo at Shen).
  placements.qingyang = mod(placements.lucun + 1, 12);
  placements.tuoluo = mod(placements.lucun - 1, 12);
  // Tian Kui (天魁) / Tian Yue (天钺), by year stem - verified against a worked example (Xin year ->
  // Tian Kui at Yin, Tian Yue at Wu).
  const TIAN_KUI_BY_YEAR_STEM = [1,0,11,11,1,0,1,6,3,3];
  const TIAN_YUE_BY_YEAR_STEM = [7,8,9,9,7,8,7,2,5,5];
  placements.tiankui = TIAN_KUI_BY_YEAR_STEM[yearStemIdx];
  placements.tianyue = TIAN_YUE_BY_YEAR_STEM[yearStemIdx];
  // Zuo Fu (左辅) / You Bi (右弼), by lunar month - verified against a worked example (month 3 ->
  // Zuo Fu at Wu, You Bi at Shen).
  placements.zuofu = mod(4 + (lunarMonthNumber - 1), 12);
  placements.youbi = mod(10 - (lunarMonthNumber - 1), 12);
  // Wen Chang (文昌) / Wen Qu (文曲), by hour branch - formula confirmed identically by 2 independent
  // sources (子时戌上起文昌逆行 / 子时辰上起文曲顺行).
  placements.wenchang = mod(10 - hourBranchIdx, 12);
  placements.wenqu = mod(4 + hourBranchIdx, 12);
  // Tian Ma (天马), by year branch's Three-Harmony group, placed at the clash of that group's Chang
  // Sheng (长生) position - verified against a worked example (Shen/Zi/Chen year -> Tian Ma at Yin).
  const TIAN_MA_BY_YEAR_BRANCH = [2,11,8,5,2,11,8,5,2,11,8,5];
  placements.tianma = TIAN_MA_BY_YEAR_BRANCH[yearBranchIdx];
  // ENHANCEMENT (this round): Di Kong (地空) / Di Jie (地劫), by hour branch - counted from Hai (亥,
  // branch idx 11), the palace representing Zi hour (子时, hour branch idx 0).
  //
  // VERIFICATION NOTE (important - the two stars' directions were cross-checked against 2 independent
  // sources before shipping, and both directly CONTRADICT an initial draft assignment that swapped
  // them): the classical mnemonic is "亥上子时顺安劫，逆回便是地空亡" - starting from Hai at Zi hour,
  // counting FORWARD (顺行) places Di Jie (地劫), counting BACKWARD (逆行) places Di Kong (地空). This
  // was independently confirmed against the widely-used open-source "iztro" Zi Wei Dou Shu library
  // (v2.6.1, via its own getKongJieIndex: `kongIndex = hai - timeIndex`, `jieIndex = hai + timeIndex`,
  // i.e. Di Kong is BACKWARD and Di Jie is FORWARD from Hai) - both independent sources agree with each
  // other and both are the OPPOSITE of the initial draft, so the verified (not the initially-assumed)
  // assignment is the one implemented here.
  placements.dikong = mod(11 - hourBranchIdx, 12);
  placements.dijie = mod(11 + hourBranchIdx, 12);

  // ENHANCEMENT (this round): Huo Xing (火星) / Ling Xing (铃星), by year branch group + hour branch.
  // Previously deliberately left unimplemented (see the disclosure text still shown elsewhere in the
  // app) because their starting-palace formula genuinely differs across schools/textbooks, and picking
  // one to trust without a citation risked silently shipping a wrong chart. Implemented now against a
  // specific, sourced formula the user supplied: Wang Tingzhi's Zhongzhou School (中州派), from
  // *Zhongzhou Pai Zi Wei Dou Shu Chu Ji Jiang Yi* (《中州派紫微斗数初级讲义》), via the classical
  // mnemonic "申子辰人寅戌扬，寅午戌人丑卯方，巳酉丑人卯戌位，亥卯未人酉戌房":
  //   - Year branch in Shen/Zi/Chen (申子辰) -> Huo Xing starts at Yin (寅), Ling Xing starts at Xu (戌)
  //   - Year branch in Yin/Wu/Xu (寅午戌)   -> Huo Xing starts at Chou (丑), Ling Xing starts at Mao (卯)
  //   - Year branch in Si/You/Chou (巳酉丑)  -> Huo Xing starts at Mao (卯), Ling Xing starts at Xu (戌)
  //   - Year branch in Hai/Mao/Wei (亥卯未)  -> Huo Xing starts at You (酉), Ling Xing starts at Xu (戌)
  // The starting palace represents Zi hour (子时); from there, count FORWARD (顺数) through the palaces
  // to the person's actual birth hour branch to find the final placement - the same forward-counting
  // convention already used above for Di Jie (地劫).
  const HUO_XING_START_BY_YEAR_BRANCH = [2,3,1,9,2,3,1,9,2,3,1,9];
  const LING_XING_START_BY_YEAR_BRANCH = [10,10,3,10,10,10,3,10,10,10,3,10];
  placements.huoxing = mod(HUO_XING_START_BY_YEAR_BRANCH[yearBranchIdx] + hourBranchIdx, 12);
  placements.lingxing = mod(LING_XING_START_BY_YEAR_BRANCH[yearBranchIdx] + hourBranchIdx, 12);

  // Palace-by-branch lookup: which star(s) sit in each of the 12 branches.
  const starsByBranch = Array.from({ length: 12 }, () => []);
  Object.keys(placements).forEach(key => starsByBranch[placements[key]].push(key));

  return { lifePalaceBranchIdx, bodyPalaceBranchIdx, lifePalaceName, bodyPalaceName, lifePalaceStemIdx, bureau, placements, starsByBranch };
}

// Four Transformations (Si Hua / 四化), by birth-year Heavenly Stem. Cross-verified against 6
// independent sources reproducing the identical standard mnemonic ("甲廉破武阳，乙机梁紫阴..."). Every
// entry now resolves to a placed star: the minor stars implemented this round (Wen Chang, Wen Qu, Zuo
// Fu, You Bi) fill in the transformations that previously had to be reported as landing outside this
// app's chart.
const SI_HUA_TABLE = [
  { lu: 'lianzhen', quan: 'pojun', ke: 'wuqu', ji: 'taiyang' },      // Jia
  { lu: 'tianji', quan: 'tianliang', ke: 'ziwei', ji: 'taiyin' },    // Yi
  { lu: 'tiantong', quan: 'tianji', ke: 'wenchang', ji: 'lianzhen' }, // Bing
  { lu: 'taiyin', quan: 'tiantong', ke: 'tianji', ji: 'jumen' },     // Ding
  { lu: 'tanlang', quan: 'taiyin', ke: 'youbi', ji: 'tianji' },      // Wu
  { lu: 'wuqu', quan: 'tanlang', ke: 'tianliang', ji: 'wenqu' },     // Ji
  { lu: 'taiyang', quan: 'wuqu', ke: 'taiyin', ji: 'tiantong' },     // Geng
  { lu: 'jumen', quan: 'taiyang', ke: 'wenqu', ji: 'wenchang' },     // Xin
  { lu: 'tianliang', quan: 'ziwei', ke: 'zuofu', ji: 'wuqu' },       // Ren
  { lu: 'pojun', quan: 'jumen', ke: 'taiyin', ji: 'tanlang' }        // Gui
];

// ============================================================
// ENHANCEMENT 1: Chinese Bone Weight (称骨算命, Cheng Gu Suan Ming)
// ============================================================

// BUG FIX (this round): the weight tables below were previously invented placeholder values (only the
// handful of numbers given in the original example were correct by construction; everything else was
// fabricated and did not match real-world results). These are now the verified, widely-published
// "Yuan Tiangang" (袁天罡) reference tables, cross-checked against 3 independently-sourced real
// birth-date lookups (2 of 3 matched exactly; see calculateBoneWeight notes for the third).
const BONE_YEAR_WEIGHTS = [
  1.2,0.9,0.6,0.7,1.2,0.5,0.9,0.8,0.7,0.8, // Jia Zi..Gui You (Pillars 1-10)
  1.5,0.9,1.6,0.8,0.8,1.9,1.2,0.6,0.8,0.7, // Pillars 11-20
  0.5,1.5,0.6,1.6,1.5,0.7,0.9,1.2,1.0,0.7, // Pillars 21-30
  1.5,0.6,0.5,1.4,1.4,0.9,0.7,0.7,0.9,1.2, // Pillars 31-40
  0.8,0.7,1.3,0.5,1.4,0.5,0.9,1.7,0.5,0.7, // Pillars 41-50
  1.2,0.8,0.8,0.6,1.9,0.6,0.8,1.6,1.0,0.6  // Pillars 51-60
];
const BONE_MONTH_WEIGHTS = [0.6,0.7,1.8,0.9,0.5,1.6,0.9,1.5,1.8,0.8,0.9,0.5]; // Month 1-12
const BONE_DAY_WEIGHTS = [
  0.5,1.0,0.8,1.5,1.6,1.5,0.8,1.6,0.8,1.6,
  0.9,1.7,0.8,1.7,1.0,0.8,0.9,1.8,0.5,1.5,
  1.0,0.9,0.8,0.9,1.5,1.8,0.7,0.8,1.6,0.6
]; // Day 1-30. Day 20 corrected 1.0 -> 1.5 (verified against 3 independent sources: original worked
   // example given at the very start of this project, plus 2 fresh web references cross-checked here)
// Hour table keyed by the 12 Shi Chen (2-hour blocks), anchored to Zi=23:00-00:59
const BONE_HOUR_WEIGHTS = { Zi:1.6, Chou:0.6, Yin:0.7, Mao:1.0, Chen:0.9, Si:1.6, Wu:1.0, Wei:0.8, Shen:0.8, You:0.9, Xu:0.6, Hai:0.6 };
const SHI_CHEN_NAMES = ['Zi','Chou','Yin','Mao','Chen','Si','Wu','Wei','Shen','You','Xu','Hai'];
const SHI_CHEN_LABELS = ['23:00-00:59 (子)','01:00-02:59 (丑)','03:00-04:59 (寅)','05:00-06:59 (卯)','07:00-08:59 (辰)','09:00-10:59 (巳)','11:00-12:59 (午)','13:00-14:59 (未)','15:00-16:59 (申)','17:00-18:59 (酉)','19:00-20:59 (戌)','21:00-22:59 (亥)'];

function getShiChenIndex(hh) {
  // Zi spans 23:00-00:59, so hour 23 maps to index 0 same as hour 0
  const adjH = (hh === 23) ? -1 : hh;
  return mod(Math.floor((adjH + 1) / 2), 12);
}

// Gregorian -> Chinese lunar date, read from a table rather than approximated.
// SOURCE: Hong Kong Observatory, "Gregorian-Lunar Calendar Conversion Table", 1901-2100
// (https://www.hko.gov.hk/en/gts/time/calendar/text/files/T<year>e.txt). One row per lunar year from
// 1901: [leap month number or 0, month-length bits (bit i set = the i-th month of that year has 30 days)].
// 1850-1900 come from the lunar-javascript tables; they differ from the ICU Chinese calendar in a few months of
// 1890, 1896 and 1897, where the new moon or solar term falls close to midnight.
// The first row's Lunar New Year is 1850-02-12; every later one follows from the month lengths. 2057 follows the two
// references above where its new moon falls within seconds of midnight.
const LUNAR_FIRST_YEAR = 1850, LUNAR_FIRST_DAY = -43787;
const LUNAR_YEARS = [
  [0,2853],[8,6731],[0,2381],[0,2733],[7,5482],[0,1460],[0,2985],[5,7506],[0,3474],[0,3365],
  [3,6733],[0,2390],[8,4789],[0,2774],[0,1748],[5,3497],[0,3785],[0,3730],[4,3366],[0,1319],
  [10,2647],[0,2395],[0,2906],[6,5844],[0,1876],[0,1865],[5,5779],[0,2707],[0,1323],[3,2651],
  [0,2413],[7,2922],[0,3498],[0,2980],[5,6985],[0,3401],[0,2709],[4,5419],[0,1325],[0,2733],
  [2,5482],[0,3498],[6,7588],[0,3748],[0,3402],[5,2709],[0,2711],[0,1366],[3,2741],
  [0,2773],[8,5842], // 1899 and 1900
  [0,1874],[0,3749],[5,5706],[0,1611],[0,2715],[4,5462],[0,1386],[0,2905],[2,5970],[0,1874],
  [6,6949],[0,2853],[0,2635],[5,5291],[0,685],[0,1387],[2,2921],[0,3497],[7,7570],[0,3730],
  [0,3365],[5,6733],[0,2646],[0,694],[4,5557],[0,1748],[0,3753],[2,7826],[0,3730],[6,3366],
  [0,1323],[0,2647],[5,4790],[0,2906],[0,1748],[3,3785],[0,1865],[7,5779],[0,2707],[0,1323],
  [6,2651],[0,2733],[0,1386],[4,6997],[0,2980],[0,2889],[2,6803],[0,2709],[7,5421],[0,1334],
  [0,2733],[5,5546],[0,1458],[0,3493],[3,7498],[0,3402],[8,2709],[0,2711],[0,1366],[6,2741],
  [0,2773],[0,1746],[4,3749],[0,3749],[0,1610],[3,3223],[0,2715],[7,5466],[0,1386],[0,2921],
  [5,5970],[0,2898],[0,2853],[4,5707],[0,2635],[8,5291],[0,685],[0,1389],[6,2921],[0,3497],
  [0,3474],[4,7461],[0,3365],[10,6733],[0,2646],[0,694],[6,1461],[0,1749],[0,3753],[5,7826],
  [0,3730],[0,3366],[3,2646],[0,2647],[8,5334],[0,858],[0,1749],[5,5833],[0,1865],[0,1683],
  [4,5419],[0,1323],[0,2651],[2,5466],[0,1386],[7,6997],[0,2980],[0,2889],[5,6803],[0,2709],
  [0,1325],[4,2733],[0,2741],[9,5546],[0,1490],[0,3493],[6,7498],[0,3402],[0,3221],[4,5422],
  [0,1366],[0,2741],[2,5554],[0,1746],[6,3749],[0,1829],[0,1611],[5,3223],[0,3243],[0,1370],
  [3,2774],[0,2921],[11,5970],[0,2898],[0,2853],[6,6731],[0,2635],[0,1195],[5,1371],[0,1453],
  [0,2922],[2,6994],[0,3474],[7,7461],[0,3365],[0,2645],[5,5293],[0,1206],[0,1461],[3,3498],
  [0,3785],[8,7826],[0,3730],[0,3366],[6,2646],[0,2647],[0,1238],[4,1749],[0,1877],[0,1865],
  [3,3731],[0,1683],[7,5419],[0,1323],[0,2651],[5,5466],[0,1386],[0,2917],[4,5962],[0,2890],
  [8,6805],[0,2709],[0,1325],[6,2733],[0,2741],[0,1450],[4,2981],[0,3493],[0,3402],[3,7317],
  [0,3222],[7,6478],[0,1366],[0,2741],[5,5554],[0,1746],[0,3749],[4,3658],[0,1675],[8,3223],
  [0,1195],[0,1371],[6,2774],[0,2922],[0,1874],[4,5925],[0,2885],[0,2699],[2,5275]
];
let lunarYearStartsCache = null;
function lunarYearStarts() {
  if (lunarYearStartsCache) return lunarYearStartsCache;
  const starts = [LUNAR_FIRST_DAY];
  LUNAR_YEARS.forEach(([leap, bits]) => {
    let days = 0;
    for (let i = 0; i < (leap ? 13 : 12); i++) days += (bits >> i) & 1 ? 30 : 29;
    starts.push(starts[starts.length - 1] + days);
  });
  return (lunarYearStartsCache = starts);
}
// The calendar date as the calendar prints it: lunar year, month (1-12), day and whether it is a leap month.
// Dates outside the table (before 1850-02-12 or after early 2101) are clamped to its edge and marked outOfRange.
function getLunarDate(yy, mm, dd) {
  const starts = lunarYearStarts();
  const wanted = Math.round(Date.UTC(yy, mm - 1, dd) / 86400000);
  const day = Math.max(starts[0], Math.min(starts[starts.length - 1] - 1, wanted));
  let i = 0;
  while (day >= starts[i + 1]) i++;
  const [leap, bits] = LUNAR_YEARS[i];
  let offset = day - starts[i], index = 0;
  for (;;) {
    const length = (bits >> index) & 1 ? 30 : 29;
    if (offset < length) break;
    offset -= length; index++;
  }
  // With a leap month L, the months run 1..L, leap L, L+1..12.
  const isLeap = !!leap && index === leap;
  const month = leap && index >= leap ? index : index + 1;
  return { year: LUNAR_FIRST_YEAR + i, month, day: offset + 1, isLeap, outOfRange: day !== wanted };
}

function dateToJDN(y, m, d) {
  if (m <= 2) { y -= 1; m += 12; }
  const A = Math.floor(y/100), B = 2 - A + Math.floor(A/4);
  return Math.floor(365.25*(y+4716)) + Math.floor(30.6001*(m+1)) + d + B - 1524.5 + 0.5;
}
// Lunar month and day AS USED BY THE CALCULATIONS (Bone Weight, Zi Wei Dou Shu, Mei Hua hexagram).
// LEAP-MONTH CONVENTION: days 1-15 of a leap month count as the month it repeats, day 16 onward counts as
// the following month (闰月十五日前作本月，十六日起作下月). Schools differ on this; this is the one used here.
function approximateLunarMonthDay(yy, mm, dd) {
  const date = getLunarDate(yy, mm, dd);
  const lunarMonth = date.isLeap && date.day >= 16 ? (date.month % 12) + 1 : date.month;
  return { lunarMonth, lunarDay: date.day, calendarMonth: date.month, isLeap: date.isLeap };
}

function calculateBoneWeight(yy, mm, dd, hh, min, bazi) {
  // Cheng Gu (称骨) is reckoned wholly on the lunar calendar: the year, month and day weights all come from the
  // lunar date, so the year changes at Chinese New Year, not at Li Chun as the BaZi Year Pillar does. The
  // Stem-Branch shown beside the weight is that same lunar year.
  // ALSO FIX: per the traditional rule, a birth time in the 23:00-23:59 "late Zi" window counts
  // toward the FOLLOWING lunar day for weight purposes - previously not applied.
  // The date and hour are both true solar, the same day the BaZi Day Pillar uses.
  const solar = bazi.trueSolarMoment;
  const weightDate = new Date(Date.UTC(solar.getUTCFullYear(), solar.getUTCMonth(), solar.getUTCDate() + (bazi.adjHh === 23 ? 1 : 0)));
  const wYY = weightDate.getUTCFullYear(), wMM = weightDate.getUTCMonth() + 1, wDD = weightDate.getUTCDate();
  const { lunarMonth, lunarDay } = approximateLunarMonthDay(wYY, wMM, wDD);
  const lunarDate = getLunarDate(wYY, wMM, wDD);
  const lunarYear = lunarDate.outOfRange ? bazi.yearForPillar : lunarDate.year;
  const jiaziIdx = mod(lunarYear - 4, 60);
  const lunarYearStemBranch = `${stemCN[mod(lunarYear - 4, 10)]}${branchCN[mod(lunarYear - 4, 12)]}`;
  const yearW = BONE_YEAR_WEIGHTS[jiaziIdx];
  const monthW = BONE_MONTH_WEIGHTS[lunarMonth - 1];
  const dayW = BONE_DAY_WEIGHTS[lunarDay - 1];
  // BUG FIX (this round): confirmed via the authoritative test-data spreadsheet (27 June 1965, 05:28am,
  // Singapore) that Hour Weight MUST use the true-solar-time-corrected hour, not raw clock time. That
  // birth's raw clock hour (05:28) falls in Mao (05:00-06:59), but Singapore used UTC+7:30 before 1982
  // (not +8) - correcting for this shifts the true solar hour to ~04:53am, into Yin (03:00-04:59).
  // Using Yin's weight (0.7) instead of Mao's (1.0) is the only way to reach the verified correct total
  // of 2 Liang 7 Qian for this profile; using raw clock time gives 3 Liang 0 Qian, which is wrong. A
  // previous pass in this file switched this to raw-clock-time based on a plausible-sounding but
  // incorrect assumption about how Tong Sheng almanacs bucket the hour - reverted based on direct
  // verification against real test data rather than assumption.
  const shiChenIdx = getShiChenIndex(bazi.adjHh);
  const hourW = BONE_HOUR_WEIGHTS[SHI_CHEN_NAMES[shiChenIdx]];
  // BUG FIX: summing the four decimal weights as floats (e.g. 1.2+0.6+0.8+1.6) can drift by a
  // fraction of a cent below the true value (e.g. 4.199999999999999 instead of 4.2). The previous
  // Math.floor(total*10)/10 then truncated that drift DOWN to the wrong Qian in ~8% of all possible
  // combinations (verified by exhaustive cross-check against integer-cent arithmetic) - always
  // silently losing exactly 1 Qian, which is precisely the kind of small, hard-to-spot discrepancy
  // being reported. Fixed by converting every weight to integer "Li" (0.1 Liang units) BEFORE
  // summing, so there is no floating point rounding involved at all.
  const toLi = (w) => Math.round(w * 10);
  const totalLi = toLi(yearW) + toLi(monthW) + toLi(dayW) + toLi(hourW);
  const total = totalLi / 10;
  const liang = Math.floor(totalLi / 10);
  const qian = totalLi - (liang * 10);
  return {
    yearW, monthW, dayW, hourW, total, liang, qian,
    displayStr: `${liang} Liang ${qian} Qian`,
    lunarYear, lunarYearStemBranch, lunarMonth, lunarDay,
    shiChenLabel: SHI_CHEN_LABELS[shiChenIdx], approximate: true
  };
}

// The Song of Weighing Bones (称骨歌, attributed to Yuan Tiangang): one traditional four-line verse for each weight from
// 2 Liang 1 Qian to 7 Liang 2 Qian, keyed by the weight in Qian. A folk text that circulates without a fixed
// edition: four published copies were compared (github.com/jangviktor-web/nihaixia-app, Qore-Origins/Jeenith,
// jaraim/chenggu-web, feigebaobei/web-stone) and the majority reading taken; they may share one origin. The
// English is this app's translation, given in the song's own old-fashioned terms.
const BONE_VERSES = {
  21: ['短命非业谓大空，平生灾难事重重，凶祸频临陷逆境，终世困苦事不成。', 'A short and empty life by fate / Troubles weigh heavy all one\'s days / Misfortune presses into hardship / A hard life where little succeeds'],
  22: ['身寒骨冷苦伶仃，此命推来行乞人，劳劳碌碌无度日，终年打拱过平生。', 'Cold to the bone and poor and alone / This fate points to a life of asking alms / Toiling day on day with no rest / Bowing for a living all one\'s life'],
  23: ['此命推来骨肉轻，求谋做事事难成，妻儿兄弟应难许，别处他乡作散人。', 'This fate is light in weight / What one seeks is hard to achieve / Family support is hard to expect / One lives apart in another place'],
  24: ['此命推来福禄无，门庭困苦总难荣，六亲骨肉皆无靠，流浪他乡作老翁。', 'This fate brings little fortune / The household struggles to prosper / Kin give no support / One wanders and grows old away from home'],
  25: ['此命推来祖业微，门庭营度似稀奇，六亲骨肉如冰炭，一世勤劳自把持。', 'The family inheritance is small / Building a household is a curious struggle / Kin are cold as ice to hot coals / A lifetime of hard work sustains oneself'],
  26: ['平生衣禄苦中求，独自营谋事不休，离祖出门宜早计，晚来衣禄自无休。', 'Food and clothing are earned through hardship / One plans alone without pause / Leaving the family home early is wise / Later years bring lasting provision'],
  27: ['一生作事少商量，难靠祖宗作主张，独马单枪空做去，早年晚岁总无长。', 'One acts with little consultation / The family is hard to lean on / Alone one pushes ahead / Neither early nor late years bring much gain'],
  28: ['一生行事似飘蓬，祖宗产业在梦中，若不过房改名姓，也当移徙二三通。', 'Life drifts like tumbleweed / The family estate exists only in dreams / Without adoption or a change of name / One moves home two or three times'],
  29: ['初年运限未曾亨，纵有功名在后成，须过四旬才可立，移居改姓始为良。', 'Early years do not go smoothly / Honour comes only later / After forty one can stand firm / Moving and renaming bring improvement'],
  30: ['劳劳碌碌苦中求，东奔西走何日休，若使终身勤与俭，老来稍可免忧愁。', 'Toil and labour in hardship / Running east and west without rest / With lifelong diligence and thrift / Old age is spared much worry'],
  31: ['忙忙碌碌苦中求，何日云开见日头，难得祖基家可立，中年衣食渐无忧。', 'Busy and toiling in hardship / When will the clouds part to show the sun / The family base is hard to build / By middle age food and clothing cease to worry'],
  32: ['初年运蹇事难谋，渐有财源如水流，到得中年衣食旺，那时名利一齐收。', 'Early luck is slow and plans are hard / Money gradually flows like water / By middle age one is well provided / Name and gain arrive together'],
  33: ['早年作事事难成，百计徒劳枉费心，半世自如流水去，后来运到得黄金。', 'Early efforts rarely succeed / Many plans spend the heart in vain / Half a life flows by like water / Later luck turns and brings gold'],
  34: ['此命福气果如何，僧道门中衣禄多，离祖出家方为妙，朝晚拜佛念弥陀。', 'What is the fortune of this fate / Plenty is found in a life of faith / Leaving home to follow a calling suits it / Morning and evening in prayer'],
  35: ['生平福量不周全，祖业根基觉少传，营事生涯宜守旧，时来衣食胜从前。', 'Fortune in this life is incomplete / Little is handed down from ancestors / Keep to the old ways in business / In time provision surpasses what came before'],
  36: ['不须劳碌过平生，独自成家福不轻，早有福星常照命，任君行去百般成。', 'No need to toil through life / Building a household alone brings fair fortune / A lucky star has long been watching / Whatever one takes up succeeds'],
  37: ['此命般般事不成，弟兄少力自孤行，虽然祖业须微有，来得明时去不明。', 'Matters do not readily succeed / With little help from brothers one walks alone / Though there is a small inheritance / It comes clearly and goes unclearly'],
  38: ['一身骨肉最清高，早入簧门姓氏标，待到年将三十六，蓝衫脱去换红袍。', 'A character of the highest kind / Early entry to study brings a name / At about thirty-six / Plain robes give way to robes of office'],
  39: ['此命终身运不通，劳劳作事尽皆空，苦心竭力成家计，到得那时在梦中。', 'Luck does not open through this life / Labour and effort come to nothing / However hard one builds the household / By then it seems a dream'],
  40: ['平生衣禄是绵长，件件心中自主张，前面风霜多受过，后来必定享安康。', 'Provision lasts long in this life / One decides every matter oneself / After much wind and frost early on / Later days bring certain peace'],
  41: ['此命推来事不同，为人能干异凡庸，中年还有逍遥福，不比前时运未通。', 'This fate is out of the ordinary / Capable and unlike the common run / Middle age brings ease and fortune / Unlike the blocked years before'],
  42: ['得宽怀处且宽怀，何用双眉皱不开，若使中年命运济，那时名利一齐来。', 'Be broad-minded where you can / Why keep the brows knotted / If middle-age luck comes through / Name and gain arrive together'],
  43: ['为人心性最聪明，作事轩昂近贵人，衣禄一生天数定，不须劳碌过平生。', 'By nature very clever / Bearing is lofty and one draws near the noble / Provision for life is set by heaven / No need to toil through life'],
  44: ['万事由天莫苦求，须知福禄命里收，少壮名利难如意，晚景欣然更不忧。', 'All is heaven\'s doing so do not strain / Fortune is received according to fate / Youthful ambitions are hard to meet / Later years are content and carefree'],
  45: ['名利推来竟若何，前番辛苦后奔波，命中难养男与女，骨肉扶持也不多。', 'What do name and gain come to / Hardship first and then more running about / Raising sons and daughters is difficult / Support from kin is slight'],
  46: ['东西南北尽皆通，出姓移居更觉隆，衣禄无亏天数定，中年晚景一般同。', 'Ways open in every direction / Moving away or taking a new name brings more / Provision is sure by heaven\'s measure / Middle and later years are alike'],
  47: ['此命推为旺末年，妻荣子贵自怡然，平生原有滔滔福，财源滚滚似水流。', 'This fate flourishes in later years / Partner honoured and children prized bring contentment / Fortune has been abundant all along / Wealth rolls in like flowing water'],
  48: ['初年运道未曾亨，若是蹉跎再不兴，兄弟六亲皆无靠，一身事业晚年成。', 'Early luck does not go smoothly / Delay and it will not rise / Brothers and kin give no support / The life\'s work succeeds late'],
  49: ['此命推来福不轻，自成自立显门庭，从来富贵人钦敬，使婢差奴过一生。', 'This fate carries no small fortune / Self-made, one raises the family name / Wealth and honour win others\' respect / Helpers serve through one\'s life'],
  50: ['为利为名终日劳，中年福禄也多遭，老来是有财星照，不比前番目下高。', 'Busy all day for gain and name / Middle age brings much fortune too / A wealth star shines in old age / Far better than the present'],
  51: ['一世荣华事事通，不须劳碌自亨通，弟兄叔侄皆如意，家业成时福禄宏。', 'A lifetime of glory where matters go through / Success without heavy toil / Brothers and relatives are all content / When the estate is built fortune is wide'],
  52: ['一世荣华事事能，不须劳思自然宁，宗族欣然心皆好，家业丰亨自称心。', 'A lifetime of honour and ability / Peace comes without anxious thought / The clan is glad and of good heart / The household prospers as one wishes'],
  53: ['此格推为气量真，兴家发达在其中，一生福禄安排定，却是人间一富翁。', 'This pattern shows true breadth of spirit / Building the family and prospering / Lifelong fortune is already arranged / A wealthy person among people'],
  54: ['此命推来厚且清，诗书满腹看功成，丰衣足食自然稳，正是人间有福人。', 'This fate is generous and clean / Learning fills the mind and brings achievement / Plenty and warmth come steadily / Truly a fortunate person'],
  55: ['走马扬鞭争利名，少年作事费筹论，一朝福禄源源至，富贵荣华显六亲。', 'Riding hard in pursuit of gain and name / Youth is spent in much reckoning / One day fortune flows without end / Wealth and honour shine on all kin'],
  56: ['此格推来礼义通，一身福禄用无穷，甜酸苦辣皆尝过，滚滚财源稳且丰。', 'This pattern shows courtesy and right conduct / A life of fortune without limit / Sweet and bitter are all tasted / Wealth rolls in, steady and ample'],
  57: ['福禄丰盈万事全，一身荣耀乐天年，名扬威震人争羡，此世逍遥宛似仙。', 'Fortune is full and all is complete / A life of honour enjoying one\'s years / Renown that others admire / Living as free as an immortal'],
  58: ['平生福禄自然来，名利兼全福寿偕，雁塔题名为贵客，紫袍金带走金阶。', 'Fortune comes of itself / Name, gain, fortune and long life together / Success in examinations makes an honoured guest / Purple robes and gold belt at court'],
  59: ['细推此格妙且清，必定才高礼义通，甲第之中应有分，扬鞭走马显威荣。', 'This pattern is fine and clean / Sure to be gifted and courteous / A place among the top graduates / Riding out in glory'],
  60: ['一朝金榜快题名，显祖荣宗立大功，衣禄定然原裕足，田园财帛更丰盈。', 'One day the name appears on the honour roll / Bringing glory to ancestors with great deeds / Provision is certainly ample / Lands, wealth and silk are more than enough'],
  61: ['不作朝中金榜客，定为世上大财翁，聪明天赋经书熟，名显高科自是荣。', 'If not an honoured graduate at court / Then surely a person of great wealth / Naturally gifted and well read / High distinction brings its own glory'],
  62: ['此命生来福不穷，读书必定显亲宗，紫衣金带为卿相，富贵荣华皆可同。', 'Born to fortune without end / Study will surely honour the family / Purple robes and gold belt of a minister / Wealth and honour are all within reach'],
  63: ['命主为官福禄长，得来富贵实丰常，名题金塔传金榜，定中高科天下扬。', 'Fated for office with lasting fortune / Wealth and rank are solid and constant / Name on the golden tower and roll / High honours known across the land'],
  64: ['此格威权不可当，紫袍金带坐高堂，荣华富贵谁能及，万古留名姓氏扬。', 'Authority none can withstand / Seated in high office in purple and gold / Who can match such glory and wealth / A name remembered for ages'],
  65: ['细推此命福非轻，富贵荣华孰与争，定国安邦人极品，威声显赫震寰瀛。', 'This fate carries no light fortune / Who can rival its wealth and honour / Settling the nation at the highest rank / Fame that shakes the world'],
  66: ['此格人间一福人，堆金积玉满堂春，从来富贵由天定，正笏垂绅谒圣君。', 'A blessed person in the world / Gold and jade fill the hall / Wealth and honour are set by heaven / Standing in court before the sovereign'],
  67: ['此命生来福自宏，田园家业最高隆，平生衣禄盈丰足，一世荣华万事通。', 'Born to broad fortune / Lands and estate are the most flourishing / Provision is abundant all life long / A lifetime of glory where all goes through'],
  68: ['富贵由天莫苦求，万金家计不须谋，如今不比前翻事，祖业根基千古留。', 'Wealth and rank come from heaven so do not strain / No need to scheme for a great fortune / Unlike what went before / The family foundation lasts for ages'],
  69: ['君是人间衣禄星，一生富贵众人钦，纵然福禄由天定，安享荣华过一生。', 'A star of provision among people / A life of wealth that others respect / Fortune is set by heaven / One enjoys glory throughout life'],
  70: ['此命推来福禄宏，不须愁虑苦劳心，一生天定衣与禄，富贵荣华主一生。', 'This fate carries great fortune / No need for worry or a troubled heart / Provision is fixed by heaven / Wealth and honour govern the whole life'],
  71: ['此命生成大不同，公侯卿相在其中，一生自有逍遥福，富贵荣华极品隆。', 'This fate is quite unlike others / Among dukes, ministers and the great / A life of ease and fortune / Wealth and honour at the very peak'],
  72: ['此格世界罕有生，十代积善产此人，天上紫微来照命，统治万民乐太平。', 'A pattern rarely born in this world / Ten generations of good deeds produce such a person / The Emperor star of heaven shines on this life / Ruling the people in peace'],
};
function getBoneWeightVerse(total) {
  const v = BONE_VERSES[Math.round(total * 10)];
  return v ? { zh: v[0], en: v[1] } : { zh: '此骨重无对应歌诀。', en: 'The song has no verse for this weight.' };
}

// ============================================================
// ENHANCEMENT/BUG 7: Ba Zhai (8 Mansions) direction -> star lookup, derived from Kua Number
// Every entry follows the classical changing-lines rule (大游年) between the Kua trigram and the
// direction's trigram: top line changed = Sheng Qi, lower two = Tian Yi, all three = Yan Nian, none =
// Fu Wei, bottom = Huo Hai, outer two = Liu Sha, upper two = Wu Gui, middle = Jue Ming.
// ============================================================
const BAZHAI_STARS = {
  1: { North:'Fu Wei', Southeast:'Sheng Qi', East:'Tian Yi', South:'Yan Nian', Southwest:'Jue Ming', Northeast:'Wu Gui', West:'Huo Hai', Northwest:'Liu Sha' },
  3: { East:'Fu Wei', South:'Sheng Qi', North:'Tian Yi', Southeast:'Yan Nian', Northwest:'Wu Gui', West:'Jue Ming', Northeast:'Liu Sha', Southwest:'Huo Hai' },
  4: { Southeast:'Fu Wei', North:'Sheng Qi', South:'Tian Yi', East:'Yan Nian', West:'Liu Sha', Northwest:'Huo Hai', Southwest:'Wu Gui', Northeast:'Jue Ming' },
  9: { South:'Fu Wei', East:'Sheng Qi', Southeast:'Tian Yi', North:'Yan Nian', Northeast:'Huo Hai', Southwest:'Liu Sha', Northwest:'Jue Ming', West:'Wu Gui' },
  2: { Southwest:'Fu Wei', Northeast:'Sheng Qi', West:'Tian Yi', Northwest:'Yan Nian', South:'Liu Sha', North:'Jue Ming', Southeast:'Wu Gui', East:'Huo Hai' },
  6: { Northwest:'Fu Wei', West:'Sheng Qi', Northeast:'Tian Yi', Southwest:'Yan Nian', East:'Wu Gui', Southeast:'Huo Hai', South:'Jue Ming', North:'Liu Sha' },
  7: { West:'Fu Wei', Northwest:'Sheng Qi', Southwest:'Tian Yi', Northeast:'Yan Nian', North:'Huo Hai', South:'Wu Gui', East:'Jue Ming', Southeast:'Liu Sha' },
  8: { Northeast:'Fu Wei', Southwest:'Sheng Qi', Northwest:'Tian Yi', West:'Yan Nian', North:'Wu Gui', South:'Huo Hai', East:'Liu Sha', Southeast:'Jue Ming' }
};
const BAZHAI_STAR_INFO = {
  'Fu Wei':  { zh:'伏位', rating:'Auspicious',             color:'var(--success)', bg:'#e8f5e9', desc:'Stability, self-cultivation, and steady personal growth energy.' },
  'Sheng Qi':{ zh:'生气', rating:'Highly Auspicious',       color:'#1565c0',        bg:'#e3f2fd', desc:'Vitality, career growth, and wealth-generating opportunity.' },
  'Tian Yi': { zh:'天医', rating:'Highly Auspicious',       color:'#1565c0',        bg:'#e3f2fd', desc:'Health, healing, and general wellbeing support.' },
  'Yan Nian':{ zh:'延年', rating:'Auspicious',              color:'var(--success)', bg:'#e8f5e9', desc:'Relationships, longevity, and harmonious household energy.' },
  'Huo Hai': { zh:'祸害', rating:'Inauspicious',            color:'var(--warning)', bg:'#fff3e0', desc:'Minor mishaps, petty disputes, and low-grade irritations.' },
  'Wu Gui':  { zh:'五鬼', rating:'Inauspicious',            color:'var(--warning)', bg:'#fff3e0', desc:'Conflict, betrayal risk, and unexpected setbacks.' },
  'Liu Sha': { zh:'六煞', rating:'Inauspicious',            color:'var(--warning)', bg:'#fff3e0', desc:'Scandal, legal entanglement, and scattered focus.' },
  'Jue Ming':{ zh:'绝命', rating:'Highly Inauspicious',     color:'var(--danger)',  bg:'#fdeaea', desc:'Severe setbacks, health risk, and major potential loss.' }
};

// BUG 6/7 FIX: Compatibility now genuinely derived from Wu Xing (Five Element) Day Master
// relationships, Six Clash/Six Harmony between Day Branches, and Kua group alignment - not a flat
// "88 + small bump" placeholder. Returns {score, breakdown[]} so the reasoning is visible in the UI.
const WUXING_NAMES = ['Wood','Fire','Earth','Metal','Water'];
function getElementIdx(stemIdx) { return Math.floor(stemIdx / 2); }
function elementRelation(e1, e2) {
  if (e1 === e2) return 'same';
  if (mod(e1 + 1, 5) === e2) return 'e1_generates_e2';
  if (mod(e2 + 1, 5) === e1) return 'e2_generates_e1';
  if (mod(e1 + 2, 5) === e2) return 'e1_overcomes_e2';
  if (mod(e2 + 2, 5) === e1) return 'e2_overcomes_e1';
  return 'neutral';
}
// Trigram number (1 乾 .. 8 坤) to element (0 Wood, 1 Fire, 2 Earth, 3 Metal, 4 Water).
const TRIGRAM_ELEM_IDX = [null, 3, 3, 1, 0, 0, 4, 2, 2];
const TI_ELEM_ZH = ['木','火','土','金','水'];
const TI_ELEM_EN = ['Wood','Fire','Earth','Metal','Water'];
// 梅花易数 体用: the trigram without the moving line is the 体 (the self).
function natalTiTrigram(p) {
  const num = p.meiHua.movingLine <= 3 ? p.meiHua.upperTrigramNum : p.meiHua.lowerTrigramNum;
  return { num, trigram: TRIGRAMS[num], elemIdx: TRIGRAM_ELEM_IDX[num] };
}
function elementsAgree(a, b) { return !(overcomes(a, b) || overcomes(b, a)); } // 比和 or 相生
function meiHuaTiRelation(p1, p2) {
  const a = natalTiTrigram(p1), b = natalTiTrigram(p2);
  const kind = a.elemIdx === b.elemIdx ? { en: 'same element (比和)', zh: '比和' } : elementsAgree(a.elemIdx, b.elemIdx) ? { en: 'one generates the other (相生)', zh: '相生' } : { en: 'one overcomes the other (相克)', zh: '相克' };
  return { mine: a, theirs: b, good: elementsAgree(a.elemIdx, b.elemIdx), kind };
}
function branchPairMark(a, b) {
  if (SIX_HARMONY[a] === b) return { v: 1, en: 'a Six Harmony (六合)', zh: '六合' };
  if (a !== b && mod(a - b, 4) === 0) return { v: 1, en: 'a Three Harmony (三合) pair', zh: '三合' };
  if (SIX_CLASH[a] === b) return { v: -1, en: 'a Six Clash (六冲)', zh: '六冲' };
  if (mod(a + b, 12) === 7) return { v: -1, en: 'a Six Harm (六害)', zh: '六害' };
  return { v: 0, en: 'neither combining nor clashing', zh: '无合无冲' };
}

// The element of each Luo Shu palace (0 Wood .. 4 Water).
const LUOSHU_PALACE_ELEM = [null, 4, 2, 0, 0, 2, 3, 3, 2, 1];
// The luck cycle running today, or null before the first one and after the last.
function currentLuckCycle(p, now = new Date()) {
  return daYunCycleAt(p, now.getTime());
}

// Compatibility from traditional pairing factors only. Each factor is favourable (+1), unfavourable (-1) or neutral,
// and the score is 50 + 50 x (favourable - unfavourable) / factors counted. The factors are traditional; giving them
// equal weight is this app's rule. The result is the same whichever of the two people is named first.
// 吕才合婚法 (八宅明镜): the star one Kua number makes with the other falls in three grades - 上: 生气 天医 延年;
// 中: 游魂(六煞) 归魂(伏位) 绝体(祸害); 下: 五鬼 绝命. It is a marriage rule, so it is used for a Life Partner only.
function lvCaiMatch(kua1, kua2) {
  const row = BAZHAI_STARS[kua1], dir = LUO_SHU_DIRECTION[kua2];
  const star = row && dir ? row[dir] : null;
  if (!star) return null;
  const v = ['Sheng Qi', 'Tian Yi', 'Yan Nian'].includes(star) ? 1 : (['Wu Gui', 'Jue Ming'].includes(star) ? -1 : 0);
  return { star, v };
}
// Ptolemy, Tetrabiblos IV.7 (Of friends and enemies) - a rule for any two people: compare the signs of the Sun, Moon,
// Ascendant and Part of Fortune in both charts. The same sign, or two places exchanged between the charts, is lasting
// friendship; trine or sextile a minor friendship; square a minor enmity; opposition or signs 1 or 5 apart
// (inconjunct) enmity. The majority of places decides. Fortune = Ascendant + Moon - Sun, by day and night (III.10),
// so it and the Ascendant count only when both Ascendants are known.
function ptolemyFriendship(pA, pB, chartA, chartB) {
  const places = (p, chart) => {
    const asc = !p.timeUnknown && p.houses ? p.houses.ascendant : null;
    const lons = [chart.sun.lon, chart.moon.lon, ...(asc === null ? [] : [asc, asc + chart.moon.lon - chart.sun.lon])];
    return lons.map((lon) => Math.floor(astroRev(lon) / 30));
  };
  const a = places(pA, chartA), b = places(pB, chartB), n = Math.min(a.length, b.length);
  let good = 0;
  const rows = [];
  for (let k = 0; k < n; k++) {
    const apart = Math.min(mod(a[k] - b[k], 12), mod(b[k] - a[k], 12));
    const exchanged = [...Array(n).keys()].some((j) => j !== k && a[k] === b[j] && a[j] === b[k]);
    const friendly = exchanged || apart === 0 || apart === 2 || apart === 4;
    if (friendly) good++;
    rows.push({ point: ['Sun', 'Moon', 'Ascendant', 'Part of Fortune'][k], pointZh: ['太阳', '月亮', '上升点', '福点'][k], signA: ZODIAC_SIGN_ORDER[a[k]], signB: ZODIAC_SIGN_ORDER[b[k]], friendly });
  }
  return { places: n, good, bad: n - good, v: Math.sign(2 * good - n), rows };
}
function calculateTrueCompatibility(p1, p2, isBusiness = false, isMarriage = false) {
  if (!p1 || !p2) return { score: 50, breakdown: [bt('No comparison profile available yet.', '尚无可供比较的档案。')] };
  const breakdown = [], marks = [];
  const factor = (v, en, zh) => { marks.push(v); breakdown.push(bt(`${v > 0 ? '✔' : v < 0 ? '✘' : '•'} ${en}`, `${v > 0 ? '✔' : v < 0 ? '✘' : '•'} ${zh}`)); };
  const b1 = p1.bazi, b2 = p2.bazi;
  // Only a Life Partner pair is a couple. For business partners, family and household, rules made for couples are left out.
  const notCouple = !isMarriage;
  // Shown for information only: there is no rule here for counting these against a pairing, so they do not count for one either.
  const note = (en, zh) => breakdown.push(bt(`– Not scored: ${en}`, `– 不计分：${zh}`));

  const e1 = Math.floor(b1.dayStemIdx / 2), e2 = Math.floor(b2.dayStemIdx / 2);
  const wx = (i) => TI_ELEM_EN[i], s1 = stemCN[b1.dayStemIdx], s2 = stemCN[b2.dayStemIdx];
  if (mod(b1.dayStemIdx - b2.dayStemIdx, 10) === 5) factor(1, `Day Stems ${s1} and ${s2} form a Five Combination (五合) - the classical mark of ${notCouple ? '' : 'attraction and '}fit.`, `日干${s1}与${s2}五合——传统上主${notCouple ? '' : '相吸'}相契。`);
  else if (e1 === e2) factor(1, `Day Masters share the ${wx(e1)} element (比和).`, `日主同属${TI_ELEM_ZH[e1]}（比和）。`);
  else if (elementsAgree(e1, e2)) factor(1, `Day Master elements ${wx(e1)} and ${wx(e2)} generate one another (相生).`, `日主${TI_ELEM_ZH[e1]}与${TI_ELEM_ZH[e2]}相生。`);
  else factor(-1, `Day Master elements ${wx(e1)} and ${wx(e2)} overcome one another (相克).`, `日主${TI_ELEM_ZH[e1]}与${TI_ELEM_ZH[e2]}相克。`);

  if (!notCouple) {
    const day = branchPairMark(b1.dayBranchIdx, b2.dayBranchIdx);
    factor(day.v, `Day Branches (the spouse or partner palace): ${day.en}.`, `日支（夫妻宫／合作宫）：${day.zh}。`);
  }
  const year = branchPairMark(b1.yearBranchIdx, b2.yearBranchIdx);
  factor(year.v, `Year Branches (生肖 ${branches[b1.yearBranchIdx]} and ${branches[b2.yearBranchIdx]}): ${year.en}.`, `生肖（${branchCN[b1.yearBranchIdx]}与${branchCN[b2.yearBranchIdx]}）：${year.zh}。`);

  const n1 = getNaYin(b1.yearStemIdx, b1.yearBranchIdx), n2 = getNaYin(b2.yearStemIdx, b2.yearBranchIdx);
  const nayinElem = (n) => ({ '木': 0, '火': 1, '土': 2, '金': 3, '水': 4 }[n.zh.slice(-1)]);
  const ny = elementsAgree(nayinElem(n1), nayinElem(n2));
  factor(ny ? 1 : -1, `Year NaYin (纳音) ${n1.en} and ${n2.en}: ${ny ? 'agreeing' : 'overcoming'} elements.`, `年命纳音${n1.zh}与${n2.zh}：${ny ? '相生比和' : '相克'}。`);

  const useful = (x) => { const d = assessDayMaster(x); return computeUsefulGod(Math.floor(x.dayStemIdx / 2), d.dmStrength, d.strengthScore).favourable; };
  const theyHelp = useful(b1).includes(e2), iHelp = useful(b2).includes(e1);
  factor(theyHelp && iHelp ? 1 : (!theyHelp && !iHelp ? -1 : 0), `Useful God (用神): ${theyHelp && iHelp ? 'each brings an element the other needs' : theyHelp || iHelp ? 'the support runs one way only' : 'neither brings an element the other needs'}.`, `用神：${theyHelp && iHelp ? '双方日主五行互为所需' : theyHelp || iHelp ? '仅单向助益' : '彼此日主五行皆非对方所需'}。`);

  const lvCai = isMarriage ? lvCaiMatch(p1.kuaNum, p2.kuaNum) : null;
  if (lvCai) {
    const info = BAZHAI_STAR_INFO[lvCai.star] || {};
    const starZh = { 'Sheng Qi': '生气', 'Tian Yi': '天医', 'Yan Nian': '延年', 'Fu Wei': '归魂（伏位）', 'Huo Hai': '绝体（祸害）', 'Liu Sha': '游魂（六煞）', 'Wu Gui': '五鬼', 'Jue Ming': '绝命' }[lvCai.star];
    const grade = lvCai.v > 0 ? ['upper grade', '上婚'] : lvCai.v < 0 ? ['lower grade', '下婚'] : ['middle grade', '中婚'];
    factor(lvCai.v, `Marriage matching by Kua numbers (吕才合婚, 八宅明镜): Kua ${p1.kuaNum} and ${p2.kuaNum} make ${lvCai.star} - ${grade[0]}.`, `吕才合婚（八宅明镜）：命卦${p1.kuaNum}与${p2.kuaNum}成${starZh}——${grade[1]}。`);
  } else if (p1.kuaGroup && p2.kuaGroup) {
    const same = p1.kuaGroup === p2.kuaGroup;
    factor(same ? 1 : -1, same ? `Both belong to the ${p1.kuaGroup} Kua group (东西四命).` : 'One is East group and the other West group (东西四命).', same ? '双方命卦同组（东西四命）。' : '一方东四命、一方西四命。');
  }
  if (p1.meiHua && p2.meiHua) {
    const ti = meiHuaTiRelation(p1, p2);
    factor(ti.good ? 1 : -1, `I Ching 体卦 ${ti.mine.trigram.cn} and ${ti.theirs.trigram.cn}: ${ti.kind.en}.`, `易经体卦${ti.mine.trigram.cn}与${ti.theirs.trigram.cn}：${ti.kind.zh}。`);
  }
  if (p1.life && p2.life) {
    const r1 = reduceNumFull(p1.life), r2 = reduceNumFull(p2.life), concord = numberConcord(r1).includes(r2);
    factor(concord ? 1 : 0, `Numerology: Life Path ${p1.life} and ${p2.life} are ${concord ? '' : 'not '}in the same concord.`, `数字命理：生命数字${p1.life}与${p2.life}${concord ? '同属' : '不同属'}一组。`);
  }
  if (p1.astro && p2.astro) {
    const sunAdj = (x, y) => (x.astro.comp.includes(y.astro.en) ? 3 : x.astro.incomp.includes(y.astro.en) ? -3 : 0);
    if (b1.birthMomentUTC && b2.birthMomentUTC) {
      const chartA = computeFullNatalChart(b1.birthMomentUTC), chartB = computeFullNatalChart(b2.birthMomentUTC);
      if (notCouple) {
        const f = ptolemyFriendship(p1, p2, chartA, chartB);
        const seen = f.places === 4 ? ['Sun, Moon, Ascendant and Part of Fortune', '太阳、月亮、上升点与福点'] : ['Sun and Moon only, as an Ascendant is unknown', '仅太阳与月亮，因上升点不详'];
        factor(f.v, `Western Astrology (Ptolemy, friendship between two charts; ${seen[0]}): ${f.good} of ${f.places} places in friendly signs, ${f.bad} in unfriendly signs.`, `西方占星（托勒密两盘友好法；${seen[1]}）：${f.places}处中${f.good}处星座相合，${f.bad}处不合。`);
      } else {
        const pair = computePairSynastry(p1, p2, chartA, chartB);
        // Few contacts is not a verdict (Discepolo), so a low total does not count against the pairing.
        factor(pair.points >= 10 ? 1 : 0, `Western Astrology (Discepolo synastry): ${pair.points} points, ${pair.band.en}.`, `西方占星（迪谢波洛合盘法）：${pair.points}分，${pair.band.zh}。`);
      }
    } else {
      const s = sunAdj(p1, p2) + sunAdj(p2, p1);
      factor(Math.sign(s), `Western Astrology (Sun signs only): ${p1.astro.en} and ${p2.astro.en}.`, `西方占星（仅太阳星座）：${p1.astro.en}与${p2.astro.en}。`);
    }
  }

  if (notCouple) note(`the Day Branch pairing and Discepolo's couple points are rules for couples, so they are left out here.`, `日支相配与迪谢波洛合盘积分是论婚恋伴侣之法，此处不用。`);
  if (p1.boneWeight && p2.boneWeight) {
    note(`Bone Weight (称骨): ${p1.boneWeight.total} and ${p2.boneWeight.total} Liang. Each weight has its own verse; the classical text has no rule for pairing two weights.`, `称骨：${p1.boneWeight.total}两与${p2.boneWeight.total}两。两者各有称骨歌诀；原典并无两重相配之法。`);
  }
  if (p1.ziwei && p2.ziwei) {
    const d = mod(p1.ziwei.lifePalaceBranchIdx - p2.ziwei.lifePalaceBranchIdx, 12), linked = d === 0 || d === 6;
    note(`Zi Wei (紫微): Life Palaces ${d === 0 ? 'in the same branch' : d === 6 ? 'opposite each other' : 'independent'}.`, `紫微命宫：${d === 0 ? '同宫' : d === 6 ? '对宫' : '各自独立'}。`);
  }
  if (p1.qmdj && p2.qmdj) {
    const a = LUOSHU_PALACE_ELEM[p1.qmdj.natalPalace], b = LUOSHU_PALACE_ELEM[p2.qmdj.natalPalace], ok = elementsAgree(a, b);
    factor(ok ? 1 : -1, `Qi Men (奇门) Life Palaces ${p1.qmdj.natalPalace} and ${p2.qmdj.natalPalace}: ${ok ? 'agreeing' : 'overcoming'} elements.`, `奇门命宫第${p1.qmdj.natalPalace}宫与第${p2.qmdj.natalPalace}宫：${ok ? '相生比和' : '相克'}。`);
  }
  const c1 = p1.birthdate && currentLuckCycle(p1), c2 = p2.birthdate && currentLuckCycle(p2);
  if (c1 && c2) {
    const good = c1.rating.score > 0 && c2.rating.score > 0, bad = c1.rating.score < 0 && c2.rating.score < 0;
    factor(good ? 1 : bad ? -1 : 0, `Current Da Yun (大运): ${good ? 'both favourable' : bad ? 'both unfavourable' : 'not both favourable or both unfavourable'}.`, `当前大运：${good ? '双方皆吉' : bad ? '双方皆不利' : '并非同吉或同凶'}。`);
  }

  const fav = marks.filter((v) => v > 0).length, unfav = marks.filter((v) => v < 0).length;
  const score = Math.round(50 + 50 * (fav - unfav) / marks.length);
  breakdown.push(bt(`Score: 50 + 50 × (${fav} favourable − ${unfav} unfavourable) ÷ ${marks.length} factors. 50 is evenly balanced. Equal weighting is this app's rule.`, `评分：50 + 50 ×（${fav}项有利 − ${unfav}项不利）÷ ${marks.length}项。50分为吉凶相当；各项等权为本应用之规则。`));
  return { score, breakdown };
}

// ============================================================
// ENHANCEMENT (this round): 3-Year Monthly Da Yun Forecast (36 months, current calendar month forward)
// ============================================================
// The 7-tier auspiciousness scale shared by BOTH new "3-year monthly" readings added this round (this
// one and the matching Western Astrology reading further below), matching this app's established
// "Extremely X .. Extremely Y" tier-naming convention (see DAYUN_TIER_LABELS/ZERI_TIER_COLORS above)
// but with the exact wording requested for this pair of readings, including a genuine middle
// "Cautionary" tier distinct from "Inauspicious".
const MONTHLY_TIER_LABELS = [
  { min: 6,         en: 'Extremely Auspicious',   zh: '极为吉利', abbr: 'EA', abbrZh: '极吉', color: '#1b5e20' },
  { min: 3.5,       en: 'Very Auspicious',        zh: '颇为吉利', abbr: 'VA', abbrZh: '颇吉', color: '#2e7d32' },
  { min: 1.5,       en: 'Auspicious',             zh: '吉利',     abbr: 'A',  abbrZh: '吉',   color: '#66bb6a' },
  { min: -1.5,      en: 'Neutral',                zh: '平和',     abbr: 'N',  abbrZh: '平',   color: '#9e9e9e' },
  { min: -3.5,      en: 'Cautionary',             zh: '谨慎',     abbr: 'C',  abbrZh: '慎',   color: '#ef6c00' },
  { min: -5.5,      en: 'Inauspicious',           zh: '不吉',     abbr: 'I',  abbrZh: '不吉', color: '#d84315' },
  { min: -Infinity, en: 'Extremely Inauspicious', zh: '极为不吉', abbr: 'EI', abbrZh: '极凶', color: '#b71c1c' }
];
function classifyMonthlyTier(score) { return MONTHLY_TIER_LABELS.find(t => score >= t.min); }

// Score for one calendar month: the Da Yun pillar (weight 0.5), the year's pillar (1.0) and the month's pillar (1.0),
// each judged by usefulPillarScore, so the same Useful God verdict runs through the cycle, the year and the month.
// dyStemIdx is null when no 10-year cycle covers the month (before the first Jiao Yun): the month is then rated on the
// year and month pillars alone.
function scoreDaYunMonth(favElems, dmBranchIdx, dyStemIdx, dyBranchIdx, lnStemIdx, lnBranchIdx, lyStemIdx, lyBranchIdx) {
  const noCycle = dyStemIdx === null || dyStemIdx === undefined;
  const dayun = noCycle ? { score: 0 } : usefulPillarScore(favElems, dyStemIdx, dyBranchIdx, dmBranchIdx);
  const liunian = usefulPillarScore(favElems, lnStemIdx, lnBranchIdx, dmBranchIdx, noCycle ? undefined : dyBranchIdx);
  const liuyue = usefulPillarScore(favElems, lyStemIdx, lyBranchIdx, dmBranchIdx, lnBranchIdx);
  const stages = [
    Object.assign({ key: 'liunian', weighted: liunian.score * 1.0 }, liunian),
    Object.assign({ key: 'liuyue', weighted: liuyue.score * 1.0 }, liuyue)
  ];
  if (!noCycle) stages.unshift(Object.assign({ key: 'dayun', weighted: dayun.score * 0.5 }, dayun));
  const total = stages.reduce((t, x) => t + x.weighted, 0);
  // Named factor: the strongest pillar that points the same way as the month's total.
  const agreeing = stages.filter(x => total && Math.sign(x.weighted) === Math.sign(total));
  const dominant = (agreeing.length ? agreeing : stages).reduce((a, b) => Math.abs(b.weighted) > Math.abs(a.weighted) ? b : a);
  return { total, s1: dayun.score, s2: liunian.score, s3: liuyue.score, dominant };
}
// What the strongest stage says, in words.
function describeMonthFactor(d) {
  const rel = d.relation === 'clash' ? [', and its branch clashes your day branch', '，地支冲日支'] : d.relation === 'harmony' ? [', and its branch combines with your day branch', '，地支合日支'] : d.relation === 'harmony-unfav' ? [', and its branch combines with your day branch into an unfavourable element', '，地支合日支而化忌'] : ['', ''];
  return { en: `has ${d.favourable ? 'a favourable' : 'an unfavourable'} stem element for you${rel[0]}`, zh: `天干五行属${d.favourable ? '有利' : '不利'}${rel[1]}` };
}

// Liu Yue (流月, flowing month) stem/branch for a given Liu Nian stem and calendar month, reusing the
// SAME "Five Tigers Escaping the Year" (五虎遁) formula already used for the natal BaZi month stem
// elsewhere in this file (see month1Stem in getBaZiPillars), plus a fixed month-branch-by-calendar-
// month correspondence consistent with this file's own solar-month convention (solarMonthNumber 1 =
// Yin/寅, branch idx 2, beginning in February) - i.e. branchIdx = mod(calendarMonth, 12) gives
// Jan->Chou(1)...Feb->Yin(2)...Dec->Zi(0), matching the same Yin-starts-February anchor already
// verified in getBaZiPillars, without requiring a fresh solar-term lookup for a 3-year forward
// projection. This deliberately mirrors the same "calendar month directly, no fresh solar-term
// correction" simplification this app's own Flying Star Monthly overlay (computeMonthlyFlyingStar)
// already uses for its own "month" concept.
function computeLiuYuePillar(liuNianStemIdx, calendarMonth) {
  const branchIdx = mod(calendarMonth, 12);
  const solarMonthNumber = mod(branchIdx - 2, 12) + 1;
  const month1Stem = mod(2 * ((liuNianStemIdx % 5) + 1), 10);
  const stemIdx = mod(month1Stem + (solarMonthNumber - 1), 10);
  return { stemIdx, branchIdx };
}

// Full 36-month (current calendar month + next 35) Da Yun forecast for a profile. Liu Nian (流年) uses
// this file's own existing Gregorian-year pillar lookup (computeYearPillar, already used elsewhere for
// "current year" concepts e.g. computeDetailedReadingAnalysis's curYearPillar) rather than a fresh
// lookup, and the current Da Yun pillar for each of those years is found via each cycle's own
// `calendarYearStart` (already computed on p.daYunPillars) - the same age/year-window pattern already
// used by calculateTrueCompatibility's own Da Yun logic above, just keyed by calendar year directly
// (more robust across a Dec/Jan boundary than re-deriving age from a birthdate string here).
// The solar month that begins in this calendar month is judged by the cycle in force at its middle.
function solarMonthMiddleMs(year, month) {
  const next = month === 12 ? jieMoment(year + 1, 1) : jieMoment(year, month + 1);
  return (jieMoment(year, month).getTime() + next.getTime()) / 2;
}
function compute3YearDaYunMonthly(p) {
  const dmStemIdx = p.bazi.dayStemIdx, dmBranchIdx = p.bazi.dayBranchIdx;
  const fav = p.favElems;
  const now = new Date();
  // The first month is the solar month now running: before this month's 节 it is still the previous one.
  const startYear = now.getFullYear(), startMonth = now.getMonth() + 1 - (now.getTime() < jieMoment(now.getFullYear(), now.getMonth() + 1).getTime() ? 1 : 0);
  const months = [];
  for (let i = 0; i < 36; i++) {
    const totalIdx = (startMonth - 1) + i;
    const year = startYear + Math.floor(totalIdx / 12);
    const month = ((totalIdx % 12) + 12) % 12 + 1;
    // January is the last (丑) month of the previous BaZi year, so it takes that year's Liu Nian and month stem.
    const liuNian = computeYearPillar(month === 1 ? year - 1 : year);
    const liuYue = computeLiuYuePillar(liuNian.stemIdx, month);
    const cycle = daYunCycleAt(p, solarMonthMiddleMs(year, month));
    const scored = scoreDaYunMonth(fav, dmBranchIdx, cycle && cycle.stemIdx, cycle && cycle.branchIdx, liuNian.stemIdx, liuNian.branchIdx, liuYue.stemIdx, liuYue.branchIdx);
    const tier = classifyMonthlyTier(scored.total);
    months.push({
      year, month,
      dayunStemIdx: cycle ? cycle.stemIdx : null, dayunBranchIdx: cycle ? cycle.branchIdx : null,
      liuNianStemIdx: liuNian.stemIdx, liuNianBranchIdx: liuNian.branchIdx,
      liuYueStemIdx: liuYue.stemIdx, liuYueBranchIdx: liuYue.branchIdx,
      score: scored.total, tier, dominant: scored.dominant
    });
  }
  let best = months[0], worst = months[0];
  months.forEach(m => { if (m.score > best.score) best = m; if (m.score < worst.score) worst = m; });
  return { months, best, worst };
}

// ENHANCEMENT (reported: "for Da Yun, the annual reason for the 3 year forecast is generic. It should
// show full deep details like the annual details"): the 3-Year Monthly Da Yun table above gives each
// month only a one-line "dominant stage" reason. This is the BaZi counterpart of the Western
// computeAnnualDeepReading below: for the current calendar year and the following (yearsCount - 1),
// it gathers everything needed for a full per-year deep reading, all from real, already-verified
// building blocks - nothing new is invented:
//   - the year's Liu Nian pillar (computeYearPillar - this app's existing Gregorian-year convention,
//     not the Li Chun boundary), its Ten God relative to the Day Master (getTenGod) and its hidden-stem
//     Ten Gods (HIDDEN_STEMS_BY_BRANCH);
//   - the Da Yun pillar governing that year (same calendarYearStart lookup as compute3YearDaYunMonthly);
//   - Useful God (用神) favourability of the year's element, from the SAME computeUsefulGod verdict the
//     Detailed Reading already uses (so the two readings can never disagree about "favourable");
//   - the year's branch against each of the 4 natal branches and the governing Da Yun branch, using
//     only the Six Clash (六冲) / Six Harmony (六合) tables already used by every other BaZi scorer here;
//   - all 12 calendar months of that year scored by the SAME scoreDaYunMonth cascade as the table, so the
//     year's overall tier is the mean of its 12 monthly scores on the SAME 7-tier scale - the annual
//     view and the monthly table cannot contradict each other.
// Returns raw data only (indices/flags); wording is composed at render time in app.js where bt() exists.
function computeDaYunAnnualDeepReading(p, yearsCount) {
  yearsCount = yearsCount || 3;
  const bazi = p.bazi;
  const dmStemIdx = bazi.dayStemIdx;
  const analysis = computeDetailedReadingAnalysis(p);
  const favourableElems = analysis.usefulGod.favourable;
  const natalBranches = [
    { key: 'year', idx: bazi.yearBranchIdx }, { key: 'month', idx: bazi.monthBranchIdx },
    { key: 'day', idx: bazi.dayBranchIdx }, { key: 'hour', idx: bazi.hourBranchIdx }
  ];
  const cycles = p.daYunPillars || [];
  const cycleFor = (year) => cycles.find(dy => year >= dy.calendarYearStart && year < dy.calendarYearStart + 10) || null;
  const relate = (a, b) => (SIX_CLASH[a] === b ? 'clash' : (SIX_HARMONY[a] === b ? 'harmony' : (a === b ? 'same' : null)));
  const nowY = currentBaZiYear();
  const years = [];
  for (let i = 0; i < yearsCount; i++) {
    const year = nowY + i;
    const liuNian = computeYearPillar(year);
    const cycle = cycleFor(year);
    const god = getTenGod(dmStemIdx, liuNian.stemIdx);
    const hiddenGods = HIDDEN_STEMS_BY_BRANCH[liuNian.branchIdx].map(si => ({ stemIdx: si, tenGod: getTenGod(dmStemIdx, si) }));
    const interactions = [];
    natalBranches.forEach(nb => {
      const type = relate(liuNian.branchIdx, nb.idx);
      if (type) interactions.push({ palace: nb.key, natalBranchIdx: nb.idx, type });
    });
    const cycleInteraction = cycle ? relate(liuNian.branchIdx, cycle.branchIdx) : null;
    // Punishment, harm, break and three-way combinations, by the same rules Yearly Insights uses.
    const otherInteractions = computeFlowInteractions({ stemIdx: liuNian.stemIdx, branchIdx: liuNian.branchIdx }, [
      { key: 'year', stemIdx: bazi.yearStemIdx, branchIdx: bazi.yearBranchIdx }, { key: 'month', stemIdx: bazi.monthStemIdx, branchIdx: bazi.monthBranchIdx },
      { key: 'day', stemIdx: bazi.dayStemIdx, branchIdx: bazi.dayBranchIdx }, { key: 'hour', stemIdx: bazi.hourStemIdx, branchIdx: bazi.hourBranchIdx }
    ], []).filter(i => ['punish', 'self-punish', 'harm', 'break', 'trine', 'half-trine', 'season'].includes(i.kind));
    const months = [];
    // The twelve solar months of the Li Chun year: February to the following January.
    for (const m of [2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 1]) {
      const calendarYear = m === 1 ? year + 1 : year;
      const liuYue = computeLiuYuePillar(liuNian.stemIdx, m);
      const inForce = daYunCycleAt(p, solarMonthMiddleMs(calendarYear, m));
      const scored = scoreDaYunMonth(favourableElems, bazi.dayBranchIdx, inForce && inForce.stemIdx, inForce && inForce.branchIdx, liuNian.stemIdx, liuNian.branchIdx, liuYue.stemIdx, liuYue.branchIdx);
      months.push({
        year: calendarYear, month: m, liuYueStemIdx: liuYue.stemIdx, liuYueBranchIdx: liuYue.branchIdx,
        liuYueGod: getTenGod(dmStemIdx, liuYue.stemIdx),
        dayBranchRelation: relate(liuYue.branchIdx, bazi.dayBranchIdx) === 'harmony' && combineSign(liuYue.branchIdx, bazi.dayBranchIdx, favourableElems) < 0 ? 'harmony-unfav' : relate(liuYue.branchIdx, bazi.dayBranchIdx),
        score: scored.total, tier: classifyMonthlyTier(scored.total), dominant: scored.dominant
      });
    }
    // The year's rating follows the Useful God verdict on its own stem: months and the decade can weaken it to Neutral,
    // not reverse it.
    const mean = months.reduce((s, m) => s + m.score, 0) / months.length;
    const avg = favourableElems.includes(computeElementIdxFromStemIdx(liuNian.stemIdx)) ? Math.max(0, mean) : Math.min(0, mean);
    const sorted = months.slice().sort((a, b) => b.score - a.score);
    const tierCounts = {};
    months.forEach(m => { tierCounts[m.tier.en] = (tierCounts[m.tier.en] || 0) + 1; });
    years.push({
      year, liuNian, god, hiddenGods,
      elemIdx: computeElementIdxFromStemIdx(liuNian.stemIdx),
      favourable: favourableElems.includes(computeElementIdxFromStemIdx(liuNian.stemIdx)),
      cycle, cycleGod: cycle ? getTenGod(dmStemIdx, cycle.stemIdx) : null, cycleInteraction,
      cycleFavourable: cycle ? favourableElems.includes(computeElementIdxFromStemIdx(cycle.stemIdx)) : null,
      firstCycle: cycle ? null : (cycles.find(dy => dy.calendarYearStart > year) || null),
      isCycleStartYear: !!cycle && year === cycle.calendarYearStart,
      cycleChange: cycles.find(dy => Date.parse(dy.startISO) >= jieMoment(year, 2).getTime() && Date.parse(dy.startISO) < jieMoment(year + 1, 2).getTime()) || null,
      isCycleFinalYear: !!cycle && year === cycle.calendarYearStart + 9 && cycles.some(dy => dy.calendarYearStart === cycle.calendarYearStart + 10),
      interactions, otherInteractions, months, avgScore: avg, tier: classifyMonthlyTier(avg),
      bestMonths: sorted.slice(0, 2), worstMonths: sorted.slice(-2).reverse(), tierCounts
    });
  }
  return { years, usefulGod: analysis.usefulGod, dmStrength: analysis.dmStrength };
}

// ============================================================
// YEARLY INSIGHTS ENGINE (reported: "attached sample reading from another provider ... incorporate the missing items
// into the app by reading the profile and not making things up")
// ============================================================
// Everything in this block is a classical, table-driven Zi Ping rule applied to the person's OWN four pillars - no
// number is invented and nothing is read from the sample reading itself (the sample was only used afterwards as a
// cross-check, see tests/test_yearly_insights.js). Sources, as cited in each table below: 子平真诠 (the twelve growth
// phases, the interaction types, the ten-god patterns), 三命通会 / 渊海子平 (the symbolic stars) and 协纪辨方书 (太岁,
// 岁破, 三煞). Where schools differ the choice made here is named in a comment, never picked silently.
// Returns raw indices only; wording is composed in app.js where bt() exists.

// ---- 十二长生 (the twelve growth phases) ----
// Convention: 火土同宫 (Earth stems 戊/己 follow Fire's 寅/酉 cycle) - the most widely taught school; the other school
// (水土同宫) starts Earth at 申/卯. Yang stems run the phases forward through the branches, yin stems backward.
const GROWTH_PHASE_LABELS = [
  { en: 'Growth', zh: '长生' }, { en: 'Bathing', zh: '沐浴' }, { en: 'Capping', zh: '冠带' }, { en: 'Office', zh: '临官' },
  { en: 'Prime', zh: '帝旺' }, { en: 'Decline', zh: '衰' }, { en: 'Illness', zh: '病' }, { en: 'Death', zh: '死' },
  { en: 'Tomb', zh: '墓' }, { en: 'Extinction', zh: '绝' }, { en: 'Conception', zh: '胎' }, { en: 'Nurture', zh: '养' }
];
// Branch where each stem's 长生 falls: 甲亥 乙午 丙寅 丁酉 戊寅 己酉 庚巳 辛子 壬申 癸卯.
const GROWTH_START_BRANCH_BY_STEM = [11, 6, 2, 9, 2, 9, 5, 0, 8, 3];
function computeGrowthPhase(stemIdx, branchIdx) {
  const start = GROWTH_START_BRANCH_BY_STEM[stemIdx];
  const k = (stemIdx % 2 === 0) ? mod(branchIdx - start, 12) : mod(start - branchIdx, 12);
  return { index: k, en: GROWTH_PHASE_LABELS[k].en, zh: GROWTH_PHASE_LABELS[k].zh };
}

// ---- 刑冲合害破 and the stem relations ----
const STEM_BOND = { 0: 5, 5: 0, 1: 6, 6: 1, 2: 7, 7: 2, 3: 8, 8: 3, 4: 9, 9: 4 };        // 甲己 乙庚 丙辛 丁壬 戊癸
const STEM_CLASH_PAIR = { 0: 6, 6: 0, 1: 7, 7: 1, 2: 8, 8: 2, 3: 9, 9: 3 };              // 甲庚 乙辛 丙壬 丁癸
const BRANCH_BOND_ELEM = { '0-1': 2, '2-11': 0, '3-10': 1, '4-9': 3, '5-8': 4, '6-7': null }; // 子丑土 寅亥木 卯戌火 辰酉金 巳申水 午未(school-dependent)
const BRANCH_HARM = { 0: 7, 7: 0, 1: 6, 6: 1, 2: 5, 5: 2, 3: 4, 4: 3, 8: 11, 11: 8, 9: 10, 10: 9 };   // 子未 丑午 寅巳 卯辰 申亥 酉戌
const BRANCH_BREAK = { 0: 9, 9: 0, 6: 3, 3: 6, 8: 5, 5: 8, 2: 11, 11: 2, 4: 1, 1: 4, 10: 7, 7: 10 }; // 子酉 午卯 申巳 寅亥 辰丑 戌未
const PUNISH_GROUPS = [[2, 5, 8], [1, 10, 7], [0, 3]];                                       // 寅巳申 丑戌未 子卯
const SELF_PUNISH_BRANCHES = [4, 6, 9, 11];                                                  // 辰午酉亥
// Trine groups as [生, 旺, 墓, element]: 申子辰水 亥卯未木 寅午戌火 巳酉丑金. Seasonal groups: 寅卯辰木 巳午未火 申酉戌金 亥子丑水.
const TRINE_GROUPS = [[8, 0, 4, 4], [11, 3, 7, 0], [2, 6, 10, 1], [5, 9, 1, 3]];
const SEASON_GROUPS = [[2, 3, 4, 0], [5, 6, 7, 1], [8, 9, 10, 3], [11, 0, 1, 4]];
const STORE_ELEMENT = { 4: 4, 10: 1, 1: 3, 7: 0 };                                          // 辰(水库) 戌(火库) 丑(金库) 未(木库)
// 天克地冲 = the stems overcome each other (same polarity) AND the branches clash.
function stemOvercomeSamePolarity(a, b) {
  if (a % 2 !== b % 2) return false;
  const ea = Math.floor(a / 2), eb = Math.floor(b / 2);
  return mod(ea + 2, 5) === eb || mod(eb + 2, 5) === ea;
}
function branchBondElem(a, b) { const k = a < b ? `${a}-${b}` : `${b}-${a}`; return Object.prototype.hasOwnProperty.call(BRANCH_BOND_ELEM, k) ? { bond: true, elem: BRANCH_BOND_ELEM[k] } : null; }
// A pair that is already a clash (寅申, 丑未) is reported as a clash only - not additionally as a punishment - which is how the
// partial (two-of-three) punishments are normally read.
function branchPunishKind(a, b) {
  if (a === b) return SELF_PUNISH_BRANCHES.includes(a) ? 'self' : null;
  if (SIX_CLASH[a] === b) return null;
  for (let i = 0; i < PUNISH_GROUPS.length; i++) if (PUNISH_GROUPS[i].includes(a) && PUNISH_GROUPS[i].includes(b)) return ['ungrateful', 'bully', 'rude'][i];
  return null;
}
// flow = { stemIdx, branchIdx }; natal = [{ key, stemIdx, branchIdx }]; flowTargets = [{ key, stemIdx, branchIdx }] (other moving
// periods, e.g. the decade or the year, compared more lightly - only repeat / clash / double clash, as is customary).
// Returns [{ kind, tgt, part, sub?, elem?, with? }].
function computeFlowInteractions(flow, natal, flowTargets) {
  const out = [];
  const add = (o) => out.push(o);
  natal.forEach(t => {
    if (STEM_BOND[flow.stemIdx] === t.stemIdx) add({ kind: 'stem-bond', tgt: t.key, part: 'stem' });
    if (STEM_CLASH_PAIR[flow.stemIdx] === t.stemIdx) add({ kind: 'stem-clash', tgt: t.key, part: 'stem' });
  });
  natal.forEach(t => {
    const fb = flow.branchIdx, nb = t.branchIdx;
    if (fb === nb) add({ kind: 'repeat', tgt: t.key, part: 'branch' });
    if (SIX_CLASH[fb] === nb) {
      add({ kind: 'clash', tgt: t.key, part: 'branch' });
      if (STORE_ELEMENT[nb] !== undefined) add({ kind: 'store-open', tgt: t.key, part: 'branch', elem: STORE_ELEMENT[nb] });
    }
    const bond = branchBondElem(fb, nb);
    if (bond) add({ kind: 'branch-bond', tgt: t.key, part: 'branch', elem: bond.elem });
    const pk = branchPunishKind(fb, nb);
    if (pk === 'self') add({ kind: 'self-punish', tgt: t.key, part: 'branch' });
    else if (pk) add({ kind: 'punish', tgt: t.key, part: 'branch', sub: pk });
    if (BRANCH_HARM[fb] === nb) add({ kind: 'harm', tgt: t.key, part: 'branch' });
    if (BRANCH_BREAK[fb] === nb) add({ kind: 'break', tgt: t.key, part: 'branch' });
    // pillar-level
    if (flow.stemIdx === t.stemIdx && fb === nb) add({ kind: 'repeat-pillar', tgt: t.key, part: 'pillar' });
    const overcome = stemOvercomeSamePolarity(flow.stemIdx, t.stemIdx);
    if (overcome && SIX_CLASH[fb] === nb) add({ kind: 'double-clash', tgt: t.key, part: 'pillar' });
    else if (overcome && fb === nb) add({ kind: 'same-branch-stem-clash', tgt: t.key, part: 'pillar' });
    else if (flow.stemIdx === t.stemIdx && SIX_CLASH[fb] === nb) add({ kind: 'same-stem-branch-clash', tgt: t.key, part: 'pillar' });
  });
  // three-way combinations: the flowing branch plus branches already present in the natal chart
  const keysWith = (b) => natal.filter(t => t.branchIdx === b).map(t => t.key);
  TRINE_GROUPS.forEach(g => {
    if (!g.slice(0, 3).includes(flow.branchIdx)) return;
    const others = g.slice(0, 3).filter(b => b !== flow.branchIdx);
    if (others.every(b => keysWith(b).length)) {
      add({ kind: 'trine', tgt: others.map(keysWith).flat().filter((k, i, a) => a.indexOf(k) === i).join(','), part: 'branch', elem: g[3] });
    } else {
      // 半合: the 旺 branch together with its 生 or 墓 partner
      const wang = g[1];
      const partners = flow.branchIdx === wang ? [g[0], g[2]] : (others.includes(wang) ? [wang] : []);
      partners.forEach(b => { const ks = keysWith(b); if (ks.length) add({ kind: 'half-trine', tgt: ks.join(','), part: 'branch', elem: g[3] }); });
    }
  });
  SEASON_GROUPS.forEach(g => {
    if (!g.slice(0, 3).includes(flow.branchIdx)) return;
    const others = g.slice(0, 3).filter(b => b !== flow.branchIdx);
    if (others.every(b => keysWith(b).length)) add({ kind: 'season', tgt: others.map(keysWith).flat().filter((k, i, a) => a.indexOf(k) === i).join(','), part: 'branch', elem: g[3] });
  });
  (flowTargets || []).forEach(t => {
    if (flow.stemIdx === t.stemIdx && flow.branchIdx === t.branchIdx) add({ kind: 'repeat-pillar', tgt: t.key, part: 'pillar' });
    const overcome = stemOvercomeSamePolarity(flow.stemIdx, t.stemIdx);
    if (overcome && SIX_CLASH[flow.branchIdx] === t.branchIdx) add({ kind: 'double-clash', tgt: t.key, part: 'pillar' });
    if (SIX_CLASH[flow.branchIdx] === t.branchIdx) add({ kind: 'clash', tgt: t.key, part: 'branch' });
  });
  return out;
}
// Polarity of an interaction kind in the classical reading: bonds/combinations are supportive, clashes/punishments/
// harms/breaks are cautionary, repeats are neutral ("a recurring theme").
const INTERACTION_POLARITY = { 'stem-bond': 1, 'branch-bond': 1, trine: 1, 'half-trine': 1, season: 1, 'stem-clash': -1, clash: -1, punish: -1, 'self-punish': -1, harm: -1, break: -1, 'double-clash': -1, 'same-branch-stem-clash': -1, 'same-stem-branch-clash': -1, 'store-open': 0, repeat: 0, 'repeat-pillar': 0 };
// A combination is good or bad by the element it forms (滴天髓·战合论: 合有宜不宜).
function yiFormsUnfavourable(i, p) { return ['branch-bond', 'trine', 'half-trine', 'season'].includes(i.kind) && !!(p && p.unfavElems && p.unfavElems.includes(i.elem)); }
function yiInteractionPolarity(i, p) { return yiFormsUnfavourable(i, p) ? -1 : INTERACTION_POLARITY[i.kind]; }

// ---- ten-god patterns triggered by the flowing stem (子平真诠) ----
// A pattern is reported when the flowing stem's ten god is one of its components AND the natal chart (visible stems plus
// every hidden stem) supplies the other. Wealth stems trigger 比劫夺财 / 财破印; peers/rob-wealth stems do not.
function computeTenGodCombos(dmStemIdx, flowStemIdx, bazi) {
  const natalGods = new Set();
  [bazi.yearStemIdx, bazi.monthStemIdx, bazi.hourStemIdx].forEach(s => natalGods.add(getTenGod(dmStemIdx, s).abbr));
  [bazi.yearBranchIdx, bazi.monthBranchIdx, bazi.dayBranchIdx, bazi.hourBranchIdx].forEach(b => HIDDEN_STEMS_BY_BRANCH[b].forEach(s => natalGods.add(getTenGod(dmStemIdx, s).abbr)));
  const g = getTenGod(dmStemIdx, flowStemIdx).abbr;
  const has = (...a) => a.some(x => natalGods.has(x));
  const out = [];
  if ((g === 'EG' && has('IR')) || (g === 'IR' && has('EG'))) out.push('xiaoshen');
  if ((g === 'DO' && has('DR', 'IR')) || ((g === 'DR' || g === 'IR') && has('DO'))) out.push('guanyin');
  if ((g === '7K' && has('DR', 'IR')) || ((g === 'DR' || g === 'IR') && has('7K'))) out.push('shayin');
  if ((g === 'HO' && has('DR', 'IR')) || ((g === 'DR' || g === 'IR') && has('HO'))) out.push('shangguanpeiyin');
  if ((g === 'DO' && has('7K')) || (g === '7K' && has('DO'))) out.push('guansha');
  if ((g === 'DW' || g === 'IW') && has('P', 'RW')) out.push('bijie');
  if ((g === 'DW' || g === 'IW') && has('DR', 'IR')) out.push('caipoyin');
  return out;
}
const TEN_GOD_COMBO_INFO = {
  xiaoshen: { zh: '枭神夺食', en: 'Indirect Seal blocks Eating God', pol: -1 },
  guanyin: { zh: '官印相生', en: 'Direct Officer feeds the Seal', pol: 1 },
  shayin: { zh: '杀印相生', en: 'Seven Killings feed the Seal', pol: 1 },
  shangguanpeiyin: { zh: '伤官配印', en: 'Hurting Officer paired with the Seal', pol: 1 },
  guansha: { zh: '官杀混杂', en: 'Officer and Killings mixed', pol: -1 },
  bijie: { zh: '比劫夺财', en: 'Peers and Rob Wealth contest Wealth', pol: -1 },
  caipoyin: { zh: '财破印', en: 'Wealth damages the Seal', pol: -1 }
};

// ---- 神煞 (symbolic stars) - a curated set whose lookup rules are standard in 三命通会 / 渊海子平 ----
// Anchors: group stars (驿马 桃花 华盖 将星 劫煞 亡神 灾煞) are looked up from the YEAR branch and the DAY branch against the
// OTHER branches (a star is a relation to another pillar, so the anchoring pillar itself is skipped on the natal chart);
// 孤辰/寡宿/红鸾/天喜 from the year branch; 天乙/太极/文昌/福星 and 禄 / 羊刃 / 飞刃 / 学堂 / 金舆 / 红艳
// from the day stem; 月德 / 天德 from the month branch. (Some schools also look 天乙/太极/文昌/福星 up from the year stem; this app
// uses the day stem only, the stricter and more widely used anchor.) Some stars have more than one table in circulation (红艳 especially);
// the most commonly printed table is used. Deliberately NOT included: 德秀, 金匮, 学士, 隔角, 大耗 - their rules differ
// between sources too much to state one defensibly.
const SHEN_SHA_INFO = {
  tianyi: { zh: '天乙贵人', en: 'Noble Helper', nature: 'auspicious', mean: { en: 'a helpful senior or benefactor tends to appear when you need one', zh: '需要时常有长辈或贵人相助' } },
  taiji: { zh: '太极贵人', en: 'Insight Star', nature: 'auspicious', mean: { en: 'a bent for inquiry, study and the inner life', zh: '偏好探究、学问与内在世界' } },
  wenchang: { zh: '文昌', en: 'Scholar Star', nature: 'auspicious', mean: { en: 'study, writing, exams and clear thinking', zh: '利学业、文书、考试与清明思路' } },
  fuxing: { zh: '福星贵人', en: 'Fortune Star', nature: 'auspicious', mean: { en: 'ease and comfort - blessings that come with less strain', zh: '安逸舒适，福分来得不费力' } },
  lushen: { zh: '禄神', en: 'Prosperity Root', nature: 'auspicious', mean: { en: 'livelihood steadied by your own effort', zh: '凭自身努力而生计安稳' } },
  xuetang: { zh: '学堂', en: 'Study Hall', nature: 'auspicious', mean: { en: 'aptitude for learning and training', zh: '利学习与进修' } },
  jinyu: { zh: '金舆', en: 'Golden Carriage', nature: 'auspicious', mean: { en: 'comfort, vehicles and support from a partner', zh: '安适、车驾与伴侣助力' } },
  yuede: { zh: '月德贵人', en: "Moon's Virtue", nature: 'auspicious', mean: { en: 'protection - difficulties tend to soften', zh: '有护佑，难事易转轻' } },
  tiande: { zh: '天德', en: "Heaven's Virtue", nature: 'auspicious', mean: { en: 'protection - difficulties tend to soften', zh: '有护佑，难事易转轻' } },
  jiangxing: { zh: '将星', en: 'General Star', nature: 'auspicious', mean: { en: 'leadership and being given authority', zh: '领导力，易被托以权责' } },
  hongluan: { zh: '红鸾', en: 'Red Phoenix', nature: 'auspicious', mean: { en: 'romance and the joy of partnership', zh: '感情与姻缘喜事' } },
  tianxi: { zh: '天喜', en: 'Heavenly Joy', nature: 'auspicious', mean: { en: 'celebrations and happy occasions', zh: '喜庆之事' } },
  yima: { zh: '驿马', en: 'Travelling Horse', nature: 'neutral', mean: { en: 'movement - travel, relocation, a change of scene', zh: '变动——出行、迁移、转换环境' } },
  taohua: { zh: '桃花', en: 'Peach Blossom', nature: 'neutral', mean: { en: 'social appeal and romance - charm that can also complicate', zh: '人缘与恋情——有魅力，亦可能添纠葛' } },
  huagai: { zh: '华盖', en: 'Canopy Star', nature: 'neutral', mean: { en: 'solitude, study, art and the spiritual - set slightly apart', zh: '孤高、学问、艺术与灵性——与人略有距离' } },
  hongyan: { zh: '红艳', en: 'Allure Star', nature: 'neutral', mean: { en: 'magnetism and attraction', zh: '魅力与吸引力' } },
  yangren: { zh: '羊刃', en: 'The Blade', nature: 'caution', mean: { en: 'force and sharpness - courage, but rashness and injury risk when the Day Master is already strong', zh: '锋芒与冲劲——有胆识，日主偏强时防冲动与受伤' } },
  feiren: { zh: '飞刃', en: 'Flying Blade', nature: 'caution', mean: { en: 'a sudden sharp edge - care with conflict and accidents', zh: '突发的锋芒——留意冲突与意外' } },
  jiesha: { zh: '劫煞', en: 'Seizing Star', nature: 'caution', mean: { en: 'being taken advantage of or money slipping away', zh: '易被占便宜或钱财外流' } },
  wangshen: { zh: '亡神', en: 'Hidden Loss', nature: 'caution', mean: { en: 'loss through carelessness or things left unwatched', zh: '因疏忽或未留意而生损耗' } },
  zaisha: { zh: '灾煞', en: 'Storm Star', nature: 'caution', mean: { en: 'sudden mishaps - take extra care of health and safety', zh: '突发状况——多留意健康与安全' } },
  guchen: { zh: '孤辰', en: 'Solitude Star', nature: 'caution', mean: { en: 'distance and self-reliance in relationships', zh: '感情中偏疏离、重自立' } },
  guasu: { zh: '寡宿', en: 'Stillness Star', nature: 'caution', mean: { en: 'distance and self-reliance in relationships', zh: '感情中偏疏离、重自立' } },
  yinyangcuocuo: { zh: '阴阳差错', en: 'Crossed Signals', nature: 'caution', mean: { en: 'friction in intimate and family arrangements - say things plainly', zh: '亲密与家庭关系易有误会——话要说明白' } }
};
const SS_TIANYI = { 0: [1, 7], 4: [1, 7], 6: [1, 7], 1: [0, 8], 5: [0, 8], 2: [11, 9], 3: [11, 9], 8: [5, 3], 9: [5, 3], 7: [6, 2] };
const SS_TAIJI = { 0: [0, 6], 1: [0, 6], 2: [3, 9], 3: [3, 9], 4: [4, 10, 1, 7], 5: [4, 10, 1, 7], 6: [2, 11], 7: [2, 11], 8: [5, 8], 9: [5, 8] };
const SS_WENCHANG = { 0: 5, 1: 6, 2: 8, 3: 9, 4: 8, 5: 9, 6: 11, 7: 0, 8: 2, 9: 3 };
const SS_FUXING = { 0: [2, 0], 2: [2, 0], 1: [3, 1], 9: [3, 1], 4: [8], 5: [7], 3: [11], 6: [6], 7: [5], 8: [4] };
const SS_LU = { 0: 2, 1: 3, 2: 5, 3: 6, 4: 5, 5: 6, 6: 8, 7: 9, 8: 11, 9: 0 };
const SS_YANGREN = { 0: 3, 2: 6, 4: 6, 6: 9, 8: 0 };
const SS_XUETANG = { 0: 11, 1: 6, 2: 2, 3: 9, 4: 2, 5: 9, 6: 5, 7: 0, 8: 8, 9: 3 };
const SS_JINYU = { 0: 4, 1: 5, 2: 7, 3: 8, 4: 7, 5: 8, 6: 10, 7: 11, 8: 1, 9: 2 };
const SS_HONGYAN = { 0: 6, 1: 6, 2: 2, 3: 7, 4: 4, 5: 4, 6: 10, 7: 9, 8: 0, 9: 8 };
// group stars, indexed by TRINE_GROUPS order (申子辰, 亥卯未, 寅午戌, 巳酉丑)
const SS_GROUP = {
  yima: [2, 5, 8, 11], taohua: [9, 0, 3, 6], huagai: [4, 7, 10, 1], jiangxing: [0, 3, 6, 9],
  jiesha: [5, 8, 11, 2], wangshen: [11, 2, 5, 8], zaisha: [6, 9, 0, 3]
};
const SS_YUEDE_STEM_BY_TRINE = [8, 0, 2, 6]; // 申子辰壬 亥卯未甲 寅午戌丙 巳酉丑庚
const SS_TIANDE_BY_MONTH = { 2: ['s', 3], 3: ['b', 8], 4: ['s', 8], 5: ['s', 7], 6: ['b', 11], 7: ['s', 0], 8: ['s', 9], 9: ['b', 2], 10: ['s', 2], 11: ['s', 1], 0: ['b', 5], 1: ['s', 6] };
const SS_YINYANG_DAY_PILLARS = ['2-0', '3-1', '4-2', '7-3', '8-4', '9-5', '2-6', '3-7', '4-8', '7-9', '8-10', '9-11']; // stem-branch: 丙子 丁丑 戊寅 辛卯 壬辰 癸巳 丙午 丁未 戊申 辛酉 壬戌 癸亥
function trineGroupIndex(b) { return TRINE_GROUPS.findIndex(g => g.slice(0, 3).includes(b)); }
function seasonGroupIndexOf(b) { return [[11, 0, 1], [2, 3, 4], [5, 6, 7], [8, 9, 10]].findIndex(g => g.includes(b)); }
// ctx = { dayStemIdx, yearStemIdx, yearBranchIdx, dayBranchIdx, monthBranchIdx }; `skip` = 'year' | 'day' | null names the
// anchoring pillar that must not look itself up.
function computeStarsForPillar(ctx, stemIdx, branchIdx, skip, isNatalDay) {
  const out = [];
  const push = (id) => { if (!out.includes(id)) out.push(id); };
  [ctx.dayStemIdx].forEach(a => {
    if ((SS_TIANYI[a] || []).includes(branchIdx)) push('tianyi');
    if ((SS_TAIJI[a] || []).includes(branchIdx)) push('taiji');
    if (SS_WENCHANG[a] === branchIdx) push('wenchang');
    if ((SS_FUXING[a] || []).includes(branchIdx)) push('fuxing');
  });
  const d = ctx.dayStemIdx;
  if (SS_LU[d] === branchIdx) push('lushen');
  if (SS_YANGREN[d] !== undefined) { if (SS_YANGREN[d] === branchIdx) push('yangren'); if (SIX_CLASH[SS_YANGREN[d]] === branchIdx) push('feiren'); }
  if (SS_XUETANG[d] === branchIdx) push('xuetang');
  if (SS_JINYU[d] === branchIdx) push('jinyu');
  if (SS_HONGYAN[d] === branchIdx) push('hongyan');
  const anchors = [];
  if (skip !== 'year') anchors.push(ctx.yearBranchIdx);
  if (skip !== 'day') anchors.push(ctx.dayBranchIdx);
  anchors.forEach(ab => { const gi = trineGroupIndex(ab); Object.keys(SS_GROUP).forEach(id => { if (SS_GROUP[id][gi] === branchIdx) push(id); }); });
  if (skip !== 'year') {
    const gi = seasonGroupIndexOf(ctx.yearBranchIdx);
    if ([2, 5, 8, 11][gi] === branchIdx) push('guchen');
    if ([10, 1, 4, 7][gi] === branchIdx) push('guasu');
    const hl = mod(3 - ctx.yearBranchIdx, 12);
    if (hl === branchIdx) push('hongluan');
    if (mod(hl + 6, 12) === branchIdx) push('tianxi');
  }
  // 月德 / 天德 are looked up from the natal month branch against stems (月德) or stem-or-branch (天德)
  if (SS_YUEDE_STEM_BY_TRINE[trineGroupIndex(ctx.monthBranchIdx)] === stemIdx) push('yuede');
  const td = SS_TIANDE_BY_MONTH[ctx.monthBranchIdx];
  if (td && ((td[0] === 's' && td[1] === stemIdx) || (td[0] === 'b' && td[1] === branchIdx))) push('tiande');
  if (isNatalDay && SS_YINYANG_DAY_PILLARS.includes(`${stemIdx}-${branchIdx}`)) push('yinyangcuocuo');
  return out;
}
function computeNatalStars(bazi) {
  const ctx = { dayStemIdx: bazi.dayStemIdx, yearStemIdx: bazi.yearStemIdx, yearBranchIdx: bazi.yearBranchIdx, dayBranchIdx: bazi.dayBranchIdx, monthBranchIdx: bazi.monthBranchIdx };
  return {
    year: computeStarsForPillar(ctx, bazi.yearStemIdx, bazi.yearBranchIdx, 'year', false),
    month: computeStarsForPillar(ctx, bazi.monthStemIdx, bazi.monthBranchIdx, null, false),
    day: computeStarsForPillar(ctx, bazi.dayStemIdx, bazi.dayBranchIdx, 'day', true),
    hour: computeStarsForPillar(ctx, bazi.hourStemIdx, bazi.hourBranchIdx, null, false)
  };
}

// ---- 太岁 / 岁破 / 三煞 (协纪辨方书) ----
// Compass sector of each branch on the 8-direction grid this app uses: 子N 丑NE 寅NE 卯E 辰SE 巳SE 午S 未SW 申SW 酉W 戌NW 亥NW.
const BRANCH_COMPASS = ['N', 'NE', 'NE', 'E', 'SE', 'SE', 'S', 'SW', 'SW', 'W', 'NW', 'NW'];
// 三煞 sits in the three branches of the season the year's trine group does NOT start in: 申子辰年 -> 巳午未 (S); 亥卯未年 ->
// 申酉戌 (W); 寅午戌年 -> 亥子丑 (N); 巳酉丑年 -> 寅卯辰 (E).
const SAN_SHA_COMPASS = ['S', 'W', 'N', 'E'];
function computeYearGuardians(yearBranchIdx) {
  return { taiSui: BRANCH_COMPASS[yearBranchIdx], suiPo: BRANCH_COMPASS[SIX_CLASH[yearBranchIdx]], sanSha: SAN_SHA_COMPASS[trineGroupIndex(yearBranchIdx)] };
}
// The nine sectors of the annual flying-star chart with the three guardians marked.
function computeAnnualSectorGuide(year) {
  const chart = computeAnnualFlyingStar(year);
  const g = computeYearGuardians(computeYearPillar(year).branchIdx);
  return ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW', 'center'].map(dir => ({ dir, star: chart[dir], taiSui: dir === g.taiSui, suiPo: dir === g.suiPo, sanSha: dir === g.sanSha }));
}

// ---- balancing element (扶抑: restrain or drain an excess element using a favourable one) ----
// For an element that is UNFAVOURABLE to this chart: the favourable element that overcomes it, else the favourable element it
// produces; null if neither is favourable (then simply keep steady).
function computeBalancingElement(elemIdx, favourable) {
  const controller = mod(elemIdx - 2, 5), produced = mod(elemIdx + 1, 5);
  if (favourable.includes(controller)) return { elem: controller, how: 'restrain' };
  if (favourable.includes(produced)) return { elem: produced, how: 'drain' };
  return null;
}

// ---- ten-god counts: the 15 marks (3 visible stems + 12 hidden stems; the Day Master is not counted) ----
function computeTenGodCounts(bazi) {
  const dm = bazi.dayStemIdx, counts = {};
  const bump = (s) => { const g = getTenGod(dm, s); counts[g.abbr] = (counts[g.abbr] || 0) + 1; };
  [bazi.yearStemIdx, bazi.monthStemIdx, bazi.hourStemIdx].forEach(bump);
  [bazi.yearBranchIdx, bazi.monthBranchIdx, bazi.dayBranchIdx, bazi.hourBranchIdx].forEach(b => HIDDEN_STEMS_BY_BRANCH[b].forEach(bump));
  return counts;
}

// ---- the whole yearly reading for one Li Chun year ----
// `year` = the Li Chun year (2027 runs from Li Chun 2027 to Li Chun 2028). Months follow the real solar-term (Jie) boundaries
// from this file's own astronomical jieMoment, NOT Gregorian months. The decade for a month is the one covering the month's
// midpoint using the exact Jiao Yun date (p.daYunPillars[i].startISO), so a month that straddles a cycle change says so.
function computeYearlyInsights(p, year) {
  const bazi = p.bazi, dm = bazi.dayStemIdx;
  const analysis = computeDetailedReadingAnalysis(p);
  const fav = analysis.usefulGod.favourable;
  const natal = [
    { key: 'year', stemIdx: bazi.yearStemIdx, branchIdx: bazi.yearBranchIdx }, { key: 'month', stemIdx: bazi.monthStemIdx, branchIdx: bazi.monthBranchIdx },
    { key: 'day', stemIdx: bazi.dayStemIdx, branchIdx: bazi.dayBranchIdx }, { key: 'hour', stemIdx: bazi.hourStemIdx, branchIdx: bazi.hourBranchIdx }
  ];
  const ctx = { dayStemIdx: dm, yearStemIdx: bazi.yearStemIdx, yearBranchIdx: bazi.yearBranchIdx, dayBranchIdx: bazi.dayBranchIdx, monthBranchIdx: bazi.monthBranchIdx };
  const cycles = (p.daYunPillars || []).map(c => ({ ...c, startMs: c.startISO ? Date.parse(c.startISO) : Date.UTC(c.calendarYearStart, 0, 1) }));
  const cycleAtMs = (ms) => { let cur = null; cycles.forEach(c => { if (c.startMs <= ms) cur = c; }); return cur; };
  const liuNian = computeYearPillar(year);
  const yearStartMs = jieMoment(year, 2).getTime(), yearEndMs = jieMoment(year + 1, 2).getTime();
  // the cycle covering most of the Li Chun year (the convention used to call a year "year 1 of 10" of its cycle)
  const cycleMajority = (() => { let best = null, bestLen = -1; cycles.forEach((c, i) => { const s = Math.max(c.startMs, yearStartMs), e = Math.min(i + 1 < cycles.length ? cycles[i + 1].startMs : Infinity, yearEndMs); if (e - s > bestLen) { bestLen = e - s; best = c; } }); return best; })();
  const elemOfStem = (s) => computeElementIdxFromStemIdx(s);
  const flowTarget = (key, c) => c ? { key, stemIdx: c.stemIdx, branchIdx: c.branchIdx } : null;
  const yearFlow = { stemIdx: liuNian.stemIdx, branchIdx: liuNian.branchIdx };
  const yearTargets = [flowTarget('cycle', cycleMajority)].filter(Boolean);
  const yearInteractions = computeFlowInteractions(yearFlow, natal, []).concat(
    // the year against its decade: the full set of stem/branch bonds and clashes, since this is the headline relation
    cycleMajority ? [
      ...(STEM_BOND[yearFlow.stemIdx] === cycleMajority.stemIdx ? [{ kind: 'stem-bond', tgt: 'cycle', part: 'stem' }] : []),
      ...(STEM_CLASH_PAIR[yearFlow.stemIdx] === cycleMajority.stemIdx ? [{ kind: 'stem-clash', tgt: 'cycle', part: 'stem' }] : []),
      ...(branchBondElem(yearFlow.branchIdx, cycleMajority.branchIdx) ? [{ kind: 'branch-bond', tgt: 'cycle', part: 'branch', elem: branchBondElem(yearFlow.branchIdx, cycleMajority.branchIdx).elem }] : []),
      ...computeFlowInteractions(yearFlow, [], yearTargets)
    ] : []);
  const monthKeys = [2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 1];
  const months = monthKeys.map((key, i) => {
    const startMs = jieMoment(key === 1 ? year + 1 : year, key).getTime();
    const endMs = i === 11 ? yearEndMs : jieMoment(monthKeys[i + 1] === 1 ? year + 1 : year, monthKeys[i + 1]).getTime();
    const ly = computeLiuYuePillar(liuNian.stemIdx, key);
    const cyc = cycleAtMs((startMs + endMs) / 2);
    const cycStart = cycleAtMs(startMs), cycEnd = cycleAtMs(endMs - 1);
    const flow = { stemIdx: ly.stemIdx, branchIdx: ly.branchIdx };
    const targets = [{ key: 'flowYear', stemIdx: liuNian.stemIdx, branchIdx: liuNian.branchIdx }, flowTarget('cycle', cyc)].filter(Boolean);
    const elem = elemOfStem(ly.stemIdx);
    const favourable = fav.includes(elem);
    const inForce = daYunCycleAt(p, solarMonthMiddleMs(key === 1 ? year + 1 : year, key));
    const scored = scoreDaYunMonth(fav, bazi.dayBranchIdx, inForce && inForce.stemIdx, inForce && inForce.branchIdx, liuNian.stemIdx, liuNian.branchIdx, ly.stemIdx, ly.branchIdx);
    return {
      score: scored.total, tier: classifyMonthlyTier(scored.total),
      key, calendarMonth: key, startMs, endMs, stemIdx: ly.stemIdx, branchIdx: ly.branchIdx,
      stemGod: getTenGod(dm, ly.stemIdx), branchGod: getTenGod(dm, HIDDEN_STEMS_BY_BRANCH[ly.branchIdx][0]),
      elem, favourable, balancing: favourable ? null : computeBalancingElement(elem, fav),
      phase: computeGrowthPhase(dm, ly.branchIdx),
      interactions: computeFlowInteractions(flow, natal, targets), combos: computeTenGodCombos(dm, ly.stemIdx, bazi),
      stars: computeStarsForPillar(ctx, ly.stemIdx, ly.branchIdx, null, false),
      cycle: cyc, cycleChanges: !!(cycStart && cycEnd && cycStart !== cycEnd)
    };
  });
  return {
    year, liuNian, startMs: yearStartMs, endMs: yearEndMs, cycle: cycleMajority,
    cycleYearNumber: (() => { if (!cycleMajority) return null; const sY = new Date(cycleMajority.startMs).getUTCFullYear(); const lyY = cycleMajority.startMs < jieMoment(sY, 2).getTime() ? sY - 1 : sY; const a = jieMoment(lyY, 2).getTime(), b = jieMoment(lyY + 1, 2).getTime(); const y0 = (b - cycleMajority.startMs) > (cycleMajority.startMs - a) ? lyY : lyY + 1; return year - y0 + 1; })(),
    stemGod: getTenGod(dm, liuNian.stemIdx), branchGod: getTenGod(dm, HIDDEN_STEMS_BY_BRANCH[liuNian.branchIdx][0]),
    elem: elemOfStem(liuNian.stemIdx), favourable: fav.includes(elemOfStem(liuNian.stemIdx)),
    phase: computeGrowthPhase(dm, liuNian.branchIdx), interactions: yearInteractions, combos: computeTenGodCombos(dm, liuNian.stemIdx, bazi),
    stars: computeStarsForPillar(ctx, liuNian.stemIdx, liuNian.branchIdx, null, false),
    guardians: computeYearGuardians(liuNian.branchIdx), sectors: computeAnnualSectorGuide(year),
    months, usefulGod: analysis.usefulGod, dmStrength: analysis.dmStrength
  };
}

// ============================================================
// Sun-sign element and modality relation (one layer of the Monthly Deep Reading)
// ============================================================
// HONESTY NOTE (see getAstrologySign's own comment above and app.js's Western Astrology section for
// this app's existing honesty convention): this app has NO planetary-ephemeris/transit engine - `astro`
// is only a Sun-sign lookup. What IS genuinely, deterministically computable without external
// astronomical data is which zodiac sign the Sun transits during any given calendar date (accurate to
// within about a day), using the exact same sign-date table `getAstrologySign` itself already uses -
// reused directly here (via getAstrologySign(month, 15), a safe mid-month day nowhere near any of that
// table's boundary dates) rather than a second, possibly-inconsistent copy of the same table.
//
// Standard, fixed astrological convention for each sign's Element and Modality - cross-checked for
// internal consistency: exactly 3 signs per Element (Fire/Earth/Air/Water) and exactly 4 per Modality
// (Cardinal/Fixed/Mutable), spread one-per-modality-per-element around the wheel as classically defined.
const ZODIAC_ELEMENT_MODALITY = {
  Aries: { element: 'Fire', modality: 'Cardinal' }, Taurus: { element: 'Earth', modality: 'Fixed' },
  Gemini: { element: 'Air', modality: 'Mutable' }, Cancer: { element: 'Water', modality: 'Cardinal' },
  Leo: { element: 'Fire', modality: 'Fixed' }, Virgo: { element: 'Earth', modality: 'Mutable' },
  Libra: { element: 'Air', modality: 'Cardinal' }, Scorpio: { element: 'Water', modality: 'Fixed' },
  Sagittarius: { element: 'Fire', modality: 'Mutable' }, Capricorn: { element: 'Earth', modality: 'Cardinal' },
  Aquarius: { element: 'Air', modality: 'Fixed' }, Pisces: { element: 'Water', modality: 'Mutable' }
};
// Standard Western-astrology element-pair compatibility: Fire/Air and Earth/Water are the two
// classically "complementary" (generally easy) cross-element pairings; any other cross-element
// pairing is the more classically "challenging" one.
const ELEMENT_COMPLEMENT = { Fire: 'Air', Air: 'Fire', Earth: 'Water', Water: 'Earth' };
function astroElementRelation(elemA, elemB) {
  if (elemA === elemB) return 'same';
  if (ELEMENT_COMPLEMENT[elemA] === elemB) return 'complementary';
  return 'challenging';
}
// Score for one transiting sign against a natal sign, by the aspect between the two signs. Ptolemy, Tetrabiblos I.16
// ("Mutual Configurations of the Signs"): only opposition, trine, square and sextile are configurations; trine and
// sextile are harmonious, opposition and square discordant. I.19 ("Signs Inconjunct"): signs one or five apart have
// no familiarity, so they score nothing. Aspect points follow ASPECT_BASE_SCORE; the 5 points for the same sign
// are this app's own.
const SIGN_ASPECT_BY_DISTANCE = ['conjunction', null, 'sextile', 'square', 'trine', null, 'opposition'];
const SIGN_ASPECT_SCORE = { conjunction: 5, sextile: 2, square: -2, trine: 3, opposition: -2.5 };
function scoreAstroMonth(natalKey, transitKey) {
  const signs = Object.keys(ZODIAC_ELEMENT_MODALITY);
  const apart = Math.abs(signs.indexOf(natalKey) - signs.indexOf(transitKey));
  const aspect = SIGN_ASPECT_BY_DISTANCE[Math.min(apart, 12 - apart)];
  return { score: aspect ? SIGN_ASPECT_SCORE[aspect] : 0, aspect, sameSign: natalKey === transitKey };
}

// Drawings for SVGs
// BUG FIX (this round): previously derived all 6 lines directly from hexNo's raw binary bits, which
// made sense only when hexNo was an arbitrary checksum value with no real trigram meaning behind it.
// Now that hexNo is derived from actual cast trigrams (see castMeiHuaNatalHexagram), the SVG is built
// directly from the real upper/lower trigram line patterns instead, so what's drawn genuinely matches
// what was cast (lower trigram forms the bottom 3 lines, upper trigram the top 3, per the classical
// convention of reading a hexagram bottom-to-top).
function getHexagramSVG(upperTrigramNum, lowerTrigramNum, movingLine) {
  const allLines = [...TRIGRAMS[lowerTrigramNum].lines, ...TRIGRAMS[upperTrigramNum].lines]; // bottom to top, 6 total
  let lines = [];
  for (let i = 0; i < 6; i++) {
    const isSolid = allLines[i];
    const isMoving = (i + 1) === movingLine; // movingLine is 1-indexed from the bottom
    const color = isMoving ? 'var(--gold)' : 'var(--plum)';
    const y = 14 + (5 - i) * 14;
    if (isSolid) lines.push(`<line x1="15" y1="${y}" x2="85" y2="${y}" stroke="${color}" stroke-width="8" stroke-linecap="round"/>`);
    else lines.push(`<line x1="15" y1="${y}" x2="42" y2="${y}" stroke="${color}" stroke-width="8" stroke-linecap="round"/><line x1="58" y1="${y}" x2="85" y2="${y}" stroke="${color}" stroke-width="8" stroke-linecap="round"/>`);
  }
  return `<svg viewBox="0 0 100 100" width="80" height="80" style="background:var(--sand);border-radius:12px;padding:5px;border:1px solid var(--goldsoft)">${lines.join('')}</svg>`;
}

// HONESTY FIX (Phase 5 full-app audit): both of these SVGs used to be 100%-static decorative
// templates - byte-identical for every single user regardless of their real chart - despite being
// named/placed as if they rendered a "calculated"/"natal" chart. This app already has a REAL
// astronomical Sun-longitude calculation (computeNatalSunLongitude, using the person's actual
// birthMomentUTC via the same Meeus-style ecliptic-position math the 3-year transit reading uses -
// see compute3YearAstroMonthly/computeYearlyTransitReport) that was going entirely unused here. Both
// wheels now plot a real marker at the person's own real natal Sun longitude (converted straight to
// an angle around the circle - not claiming to match any specific professional chart-wheel
// convention's zero-point/rotation direction, just genuinely derived from this person's own real
// birth data rather than fixed), so the "calculated"/"natal" naming is now actually true.
// ENHANCEMENT (requested directly: "continue with the western astrology chart"): both wheels used to
// plot only a single Sun marker on an otherwise-empty circle. They now also plot the person's real
// NATAL positions of the 5 outer planets (see computeNatalOuterPlanetPositions above), each as its own
// small marker with a one-letter glyph and distinct color, plus 12 spoke lines marking the zodiac sign
// boundaries (every 30 degrees, running anticlockwise from the Ascendant at 9 o'clock) so the wheel
// genuinely reads as a chart with houses/divisions rather than a plain decorated circle.
const OUTER_PLANET_GLYPH = { jupiter: { glyph: '♃', color: '#7a5cff' }, saturn: { glyph: '♄', color: '#8a6d3b' }, uranus: { glyph: '♅', color: '#2ba7a0' }, neptune: { glyph: '♆', color: '#3b6fd6' }, pluto: { glyph: '♇', color: '#a33b6f' } };
// The standard Western wheel: longitude runs anticlockwise and the Ascendant sits at 9 o'clock. With no Ascendant on
// file (asc 0), 0 degrees Aries sits there instead. SVG y grows downward, hence the minus on the sine.
function wheelPoint(cx, cy, r, lon, asc) {
  const rad = ((180 + lon - (asc || 0)) * Math.PI) / 180;
  return { x: cx + r * Math.cos(rad), y: cy - r * Math.sin(rad) };
}
function planetMarkerPoint(cx, cy, r, lon, asc) {
  const pt = wheelPoint(cx, cy, r, lon, asc);
  return { x: pt.x.toFixed(1), y: pt.y.toFixed(1) };
}
function zodiacSpokeLinesSVG(cx, cy, rOuter, rInner, stroke, asc) {
  let out = '';
  for (let i = 0; i < 12; i++) {
    const { x: x1, y: y1 } = planetMarkerPoint(cx, cy, rInner, i * 30, asc);
    const { x: x2, y: y2 } = planetMarkerPoint(cx, cy, rOuter, i * 30, asc);
    out += `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="${stroke}" stroke-width="0.75" opacity="0.6"/>`;
  }
  return out;
}
// ENHANCEMENT (requested directly: a 12-house wheel sketch + "There should be 12 houses to plot out",
// with the user then choosing real Ascendant-based houses): draws the 12 EQUAL HOUSE cusp lines (see
// computeEqualHouseCusps above) as a visually distinct layer from the zodiac-sign spokes above (a
// different stroke style/color) plus small house-number labels (1-12, starting at the Ascendant) at the
// midpoint of each house slice - only drawn when this profile has houses on file (computeNatalHouses
// returned non-null), i.e. it has a birth latitude. Returns '' otherwise, same honest-omission pattern as
// the marker functions above.
function houseCuspLinesSVG(cx, cy, rOuter, rInner, stroke, ascendant) {
  let out = '';
  for (let i = 0; i < 12; i++) {
    const lon = astroRev(ascendant + i * 30);
    const { x: x1, y: y1 } = planetMarkerPoint(cx, cy, rInner, lon, ascendant);
    const { x: x2, y: y2 } = planetMarkerPoint(cx, cy, rOuter, lon, ascendant);
    out += `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="${stroke}" stroke-width="${i === 0 ? 1.6 : 1}" opacity="0.85"/>`;
  }
  return out;
}
function houseNumberLabelsSVG(cx, cy, r, ascendant, textColor) {
  let out = '';
  for (let i = 0; i < 12; i++) {
    const midLon = astroRev(ascendant + i * 30 + 15);
    const { x, y } = planetMarkerPoint(cx, cy, r, midLon, ascendant);
    out += `<text x="${x}" y="${y}" font-size="6" fill="${textColor}" text-anchor="middle" dominant-baseline="central" opacity="0.8">${i + 1}</text>`;
  }
  return out;
}
function outerPlanetMarkersSVG(p, cx, cy, r, textColor) {
  if (!p?.bazi?.birthMomentUTC) return '';
  const natal = computeNatalOuterPlanetPositions(p.bazi.birthMomentUTC);
  return Object.keys(natal).map(planet => {
    const { lon } = natal[planet];
    const { glyph, color } = OUTER_PLANET_GLYPH[planet];
    const pt = planetMarkerPoint(cx, cy, r, lon, p.houses?.ascendant);
    return `<circle cx="${pt.x}" cy="${pt.y}" r="6" fill="${color}"/><text x="${pt.x}" y="${pt.y}" font-size="8" fill="${textColor}" text-anchor="middle" dominant-baseline="central" font-weight="bold">${glyph}</text>`;
  }).join('');
}
// ENHANCEMENT (requested directly: "why are there only 5 planets plotted in the chart, plot all and
// include the eclipse and the eclipse trail as 2 separate planets"): the wheels used to plot only the
// Sun (its own special large marker, unchanged below) plus the 5 outer planets via outerPlanetMarkersSVG
// above (kept, unchanged, for backward compatibility - it is no longer called by the wheels below). This
// plots the remaining 6 points a full natal chart needs - Moon, Mercury, Venus, Mars (the "personal"
// planets), Jupiter/Saturn (the "social" planets, already covered above but included here too for a
// single unified pass) and the North/South Node (the eclipse axis) - reusing computeFullNatalChart, the
// same real, verified computation already powering the Full Natal Chart Deep Reading. Markers are spread
// across 3 concentric rings by category (personal planets nearest the rim, the Nodes and social planets
// in the middle, the slow-moving transpersonal planets nearest the centre) purely to reduce glyph overlap
// when several points share a similar longitude - it carries no astrological meaning of its own.
function fullChartMarkersSVG(p, cx, cy, rMax, textColor) {
  if (!p?.bazi?.birthMomentUTC) return '';
  const natal = computeFullNatalChart(p.bazi.birthMomentUTC);
  const RING_R = {
    moon: rMax, mercury: rMax, venus: rMax, mars: rMax,
    jupiter: rMax * 0.72, saturn: rMax * 0.72, northnode: rMax * 0.72, southnode: rMax * 0.72,
    uranus: rMax * 0.46, neptune: rMax * 0.46, pluto: rMax * 0.46
  };
  return Object.keys(RING_R).map(key => {
    const { lon } = natal[key];
    const info = PLANET_INFO_FULL[key];
    const pt = planetMarkerPoint(cx, cy, RING_R[key], lon, p.houses?.ascendant);
    return `<circle cx="${pt.x}" cy="${pt.y}" r="5.5" fill="${info.color}"/><text x="${pt.x}" y="${pt.y}" font-size="7.5" fill="${textColor}" text-anchor="middle" dominant-baseline="central" font-weight="bold">${info.glyph}</text>`;
  }).join('');
}
// ENHANCEMENT (requested directly: real Ascendant-based houses) - a small shared helper so both wheels
// below draw the same house-cusp layer (12 lines + house-number labels + an "ASC" tag at the house-1
// cusp) consistently, only when this profile actually has houses on file (see computeNatalHouses).
function houseWheelLayer(p, cx, cy, rOuter, rLabel, stroke) {
  if (!p?.houses) return '';
  const ascPt = planetMarkerPoint(cx, cy, rOuter, p.houses.ascendant, p.houses.ascendant);
  return `${houseCuspLinesSVG(cx, cy, rOuter, rLabel - 6, stroke, p.houses.ascendant)}${houseNumberLabelsSVG(cx, cy, rLabel, p.houses.ascendant, stroke)}<text x="${ascPt.x}" y="${ascPt.y}" font-size="6.5" fill="${stroke}" text-anchor="middle" font-weight="bold">${typeof lang !== 'undefined' && lang === 'zh' ? '上升' : 'ASC'}</text>`;
}
function getCalculatedAstrologyChartHTML(p) {
  const lon = (p?.bazi?.birthMomentUTC) ? computeNatalSunLongitude(p.bazi.birthMomentUTC) : 0;
  const sunPt = planetMarkerPoint(80, 80, 65, lon, p?.houses?.ascendant);
  return `<svg viewBox="0 0 160 160" width="130" height="130" style="background:#fff;border-radius:50%;border:2px solid var(--gold);box-shadow:inset 0 0 10px rgba(184,134,53,0.2)"><circle cx="80" cy="80" r="74" fill="none" stroke="var(--plum)" stroke-width="1.5" stroke-dasharray="3,3"/><circle cx="80" cy="80" r="56" fill="none" stroke="var(--line)" stroke-width="1"/>${zodiacSpokeLinesSVG(80, 80, 74, 56, 'var(--line)', p?.houses?.ascendant)}<line x1="80" y1="6" x2="80" y2="154" stroke="var(--line)" stroke-width="1"/><line x1="6" y1="80" x2="154" y2="80" stroke="var(--line)" stroke-width="1"/>${houseWheelLayer(p, 80, 80, 55, 50, 'var(--plum)')}${fullChartMarkersSVG(p, 80, 80, 42, '#fff')}<circle cx="${sunPt.x}" cy="${sunPt.y}" r="8" fill="var(--gold)"/><text x="${sunPt.x}" y="${sunPt.y}" font-size="9" fill="#fff" text-anchor="middle" dominant-baseline="central" font-weight="bold">☉</text></svg>`;
}
function getNatalChartDiagramHTML(p) {
  const lon = (p?.bazi?.birthMomentUTC) ? computeNatalSunLongitude(p.bazi.birthMomentUTC) : 0;
  const sunPt = planetMarkerPoint(80, 80, 58, lon, p?.houses?.ascendant);
  return `<svg viewBox="0 0 160 160" width="130" height="130" style="background:#20273b;border-radius:50%;border:2px solid var(--plum)"><circle cx="80" cy="80" r="72" fill="none" stroke="var(--gold)" stroke-width="2"/><circle cx="80" cy="80" r="45" fill="none" stroke="var(--goldsoft)" stroke-width="1" stroke-dasharray="4,2"/>${zodiacSpokeLinesSVG(80, 80, 72, 45, 'var(--goldsoft)', p?.houses?.ascendant)}${houseWheelLayer(p, 80, 80, 38, 34, '#f2c98a')}${fullChartMarkersSVG(p, 80, 80, 30, '#20273b')}<circle cx="${sunPt.x}" cy="${sunPt.y}" r="6" fill="#f2c98a"/><text x="80" y="84" font-size="9" fill="#f2c98a" text-anchor="middle" font-weight="bold">${(p?.astro?.en || 'Aro').slice(0,3)}</text></svg>`;
}
// The legend + sign-by-sign breakdown shown alongside the two wheels above, so the (now full-chart, 12-
// point) markers are actually legible (a 7.5px glyph on its own doesn't communicate which point or which
// sign it's in) rather than being decorative dots with no accompanying text. Expanded (this round) from
// the 5 outer planets to every point the wheels now plot - Sun through the North/South Node.
function getNatalOuterPlanetsLegendHTML(p) {
  if (!p?.bazi?.birthMomentUTC) return '';
  const natal = computeFullNatalChart(p.bazi.birthMomentUTC);
  // ENHANCEMENT (requested directly: real Ascendant-based houses) - shows each point's house number
  // alongside its sign whenever this profile has houses on file (see computeNatalHouses/computeNatalPointHouses).
  const pointHouses = p?.houses ? computeNatalPointHouses(natal, p.houses) : null;
  const rows = NATAL_ASPECT_PLANET_ORDER.map(key => {
    const info = PLANET_INFO_FULL[key];
    const sign = natal[key].sign;
    const houseNote = pointHouses ? bt(` (House ${pointHouses[key]})`, `（第${pointHouses[key]}宫）`) : '';
    return `<div style="font-size:11px;padding:2px 0">
      <span style="display:inline-block;width:16px;height:16px;line-height:16px;text-align:center;margin-right:6px;border-radius:50%;background:${info.color};color:#fff;font-size:10px;font-weight:bold">${info.glyph}</span>
      <span>${bt(`${info.en}: ${sign.en}`, `${info.zh}：${sign.zh}`)}${houseNote}</span>
    </div>`;
  }).join('');
  const ascRow = p?.houses ? `<div style="font-size:11px;padding:2px 0;border-top:1px dashed var(--goldsoft);margin-top:4px;padding-top:4px">
      <span style="display:inline-block;width:16px;height:16px;line-height:16px;text-align:center;margin-right:6px;border-radius:50%;background:var(--plum);color:#fff;font-size:9px;font-weight:bold">${typeof lang !== 'undefined' && lang === 'zh' ? '升' : 'ASC'}</span>
      <span>${bt(`Ascendant: ${p.houses.ascendantSign.en}`, `上升星座：${p.houses.ascendantSign.zh}`)}</span>
    </div>` : '';
  return `<div style="min-width:150px">${rows}${ascRow}</div>`;
}

// ============================================================
// ENHANCEMENT (requested directly: "go deeper for the western astrology section... chart out all
// planets into a natal chart and provide a natal reading", plus a real annual and monthly deep reading
// "based on the movements of the planets and how it impacts the natal chart"). This extends the
// planetary-position engine above (Sun + 5 outer planets, already real/verified) to also cover Mercury,
// Venus, Mars, and the Moon - the remaining classical "planets" a natal chart conventionally includes.
// The Ascendant/houses remain OUT OF SCOPE and are not silently approximated: that specifically needs
// precise sidereal time AND geographic latitude (see the honesty note above computeTransitingPositions),
// and this app still only collects birth longitude, not latitude. Every reading below is built from
// real computed planetary longitudes/aspects for the specific profile, not template text.
// ============================================================

// Mercury/Venus/Mars: the SAME unperturbed 2-body Kepler orbit already used above for Neptune/Pluto
// (this tutorial's own method applies no further correction terms to these three either, at this
// precision level). heliocentricToGeocentricLongitude already generalizes to ANY planet's heliocentric
// position - it is a plain vector addition (Earth->Planet = Earth->Sun + Sun->Planet) - so no new
// geocentric-conversion logic is required to add them.
PLANET_ORBITAL_ELEMENTS.mercury = d => ({ N: 48.3313+3.24587E-5*d, i: 7.0047+5.00E-8*d, w: 29.1241+1.01444E-5*d, a: 0.387098, e: 0.205635+5.59E-10*d, M: astroRev(168.6562+4.0923344368*d) });
PLANET_ORBITAL_ELEMENTS.venus   = d => ({ N: 76.6799+2.46590E-5*d, i: 3.3946+2.75E-8*d, w: 54.8910+1.38374E-5*d, a: 0.723330, e: 0.006773-1.302E-9*d, M: astroRev(48.0052+1.6021302244*d) });
PLANET_ORBITAL_ELEMENTS.mars    = d => ({ N: 49.5574+2.11081E-5*d, i: 1.8497-1.78E-8*d, w: 286.5016+2.92961E-5*d, a: 1.523688, e: 0.093405+2.516E-9*d, M: astroRev(18.6021+0.5240207766*d) });

// Geocentric ecliptic longitude of the Moon - the Moon orbits Earth directly (no heliocentric step),
// and its raw 2-body orbit position can be off by more than a degree, which the Sun/outer-planet code
// above never needed to worry about (they're all being checked against much wider, multi-degree orbs).
// The Moon moves ~13deg/day, so a set of well-known correction terms (Evection, Variation, the Yearly
// Equation, and further named/unnamed periodic terms) is applied on top of the unperturbed orbit, using
// the same standard low-precision lunar theory this file's other planetary code is already drawn from.
function computeMoonEclipticLongitude(d) {
  const elems = { N: astroRev(125.1228-0.0529538083*d), i: 5.1454, w: astroRev(318.0634+0.1643573223*d), a: 60.2666, e: 0.054900, M: astroRev(115.3654+13.0649929509*d) };
  const E = solveKeplerEquation(elems.M, elems.e);
  const xv = elems.a*(astroCosd(E)-elems.e), yv = elems.a*(Math.sqrt(1-elems.e*elems.e)*astroSind(E));
  const v = astroAtan2d(yv, xv), r = Math.sqrt(xv*xv+yv*yv);
  const vw = v + elems.w;
  const xh = r*(astroCosd(elems.N)*astroCosd(vw) - astroSind(elems.N)*astroSind(vw)*astroCosd(elems.i));
  const yh = r*(astroSind(elems.N)*astroCosd(vw) + astroCosd(elems.N)*astroSind(vw)*astroCosd(elems.i));
  let lon = astroAtan2d(yh, xh);
  const Ms = astroRev(356.0470+0.9856002585*d); // Sun's mean anomaly
  const wSun = 282.9404+4.70935E-5*d;           // Sun's argument of perihelion
  const Ls = astroRev(wSun + Ms);               // Sun's mean longitude
  const Mm = elems.M;                           // Moon's mean anomaly
  const Lm = astroRev(elems.N + elems.w + Mm);  // Moon's mean longitude
  const D = astroRev(Lm - Ls);                  // Moon's mean elongation from the Sun
  const F = astroRev(Lm - elems.N);             // Moon's argument of latitude
  lon += -1.274*astroSind(Mm-2*D) + 0.658*astroSind(2*D) - 0.186*astroSind(Ms) - 0.059*astroSind(2*Mm-2*D)
       - 0.057*astroSind(Mm-2*D+Ms) + 0.053*astroSind(Mm+2*D) + 0.046*astroSind(2*D-Ms) + 0.041*astroSind(Mm-Ms)
       - 0.035*astroSind(D) - 0.031*astroSind(Mm+Ms) - 0.015*astroSind(2*F-2*D) + 0.011*astroSind(Mm-4*D);
  return astroRev(lon);
}

// ENHANCEMENT (requested directly: "why are there only 5 planets plotted in the chart, plot all and
// include the eclipse and the eclipse trail as 2 separate planets"): the Moon's ascending-node longitude
// is already computed above as part of the Moon's own orbital elements (elems.N, the "N" in the standard
// {N,i,w,a,e,M} orbital-element set) - it is the same quantity classically called the (Mean) North Node,
// and it is the point where solar/lunar eclipses occur (the Moon must be near one of its two nodes for
// an eclipse to happen - hence "the eclipse point"). The South Node ("the eclipse trail") is, by
// definition, always exactly 180 degrees opposite it. This uses the MEAN node (a smooth, steadily-
// regressing point, ~19.3 degrees/year retrograde) rather than the astronomically "true" (osculating)
// node, which oscillates around the mean by as much as ~1.5 degrees on a roughly-monthly cycle - a
// standard, disclosed simplification (the same precision tier as the rest of this file's low-precision
// orbital-mechanics method), verified directly against a real independent ephemeris (prokerala.com) for
// 2026-09-28: this formula placed the North Node at Aquarius 27.9 degrees against that source's TRUE
// node position of Aquarius 29.4 degrees - a 1.5-degree gap, exactly the expected mean-vs-true amplitude,
// confirming the formula itself is correct for what it claims to compute (the mean node).
function computeLunarNodes(d) {
  const northNode = astroRev(125.1228 - 0.0529538083*d);
  return { northnode: northNode, southnode: astroRev(northNode + 180) };
}

// All 12 natal points this app charts (the 10 classical planets - Sun, Moon, Mercury, Venus, Mars,
// Jupiter, Saturn, Uranus, Neptune, Pluto - plus the Moon's North and South Node, the two "eclipse
// points"), each with its real longitude and zodiac sign, from one real birth moment. Sun + the 5 outer
// planets reuse computeTransitingPositions directly (the exact same verified, perturbation-corrected
// path already used by computeNatalOuterPlanetPositions above) rather than a second implementation.
const NATAL_ASPECT_PLANET_ORDER = ['sun','moon','mercury','venus','mars','jupiter','saturn','uranus','neptune','pluto','northnode','southnode'];
function computeFullNatalChart(birthMomentUTC) {
  const y = birthMomentUTC.getUTCFullYear(), m = birthMomentUTC.getUTCMonth()+1, dd = birthMomentUTC.getUTCDate();
  const ut = birthMomentUTC.getUTCHours() + birthMomentUTC.getUTCMinutes()/60;
  const d = astroDayNumber(y, m, dd, ut);
  const transiting = computeTransitingPositions(y, m, dd, ut);
  const result = {};
  ['sun','jupiter','saturn','uranus','neptune','pluto'].forEach(k => { result[k] = { lon: transiting[k], sign: zodiacSignForLongitude(transiting[k]) }; });
  const moonLon = computeMoonEclipticLongitude(d);
  result.moon = { lon: moonLon, sign: zodiacSignForLongitude(moonLon) };
  const sunPos = computeSunEclipticPosition(d);
  ['mercury','venus','mars'].forEach(name => {
    const helio = computeHeliocentricPosition(PLANET_ORBITAL_ELEMENTS[name](d));
    const lon = heliocentricToGeocentricLongitude(helio.lon, helio.lat, helio.r, sunPos.lon, sunPos.r);
    result[name] = { lon, sign: zodiacSignForLongitude(lon) };
  });
  const nodes = computeLunarNodes(d);
  result.northnode = { lon: nodes.northnode, sign: zodiacSignForLongitude(nodes.northnode) };
  result.southnode = { lon: nodes.southnode, sign: zodiacSignForLongitude(nodes.southnode) };
  return result;
}

// ============================================================
// ENHANCEMENT (requested directly: a whiteboard sketch of a 12-house wheel + "There should be 12 houses
// to plot out" -> the user then explicitly chose "Real Ascendant-based houses (Placidus/Equal from true
// Ascendant)" when asked, over a no-new-data Whole-Sign/Equal-from-Sun shortcut). The Ascendant (the
// zodiac degree rising on the eastern horizon at the birth moment) is the one natal-chart quantity this
// app genuinely could not compute before now, because it needs TWO things the rest of this file's
// planetary math never required: (1) a genuinely real UTC birth instant - NOT the true-solar-time
// birthMomentUTC used everywhere else in this file, since Local Sidereal Time advances a full 360 degrees
// every ~23h56m, so even an hour of mislabeling shifts the Ascendant by ~15 degrees (see
// computeRealBirthUTCMoment above); and (2) the birth LATITUDE, which this app is only now (this round)
// collecting as an optional per-profile field (see autoPopulateLonTz/readLatitude in app.js) - longitude
// alone was never enough.
//
// METHOD: standard low-precision sidereal-time formulas (the same tier of method, and the same author's
// convention, as the rest of this file's Sun/planet positions): Greenwich Mean Sidereal Time at 0h UT is
// derived from the Sun's own mean longitude (GMST0 = Ls + 180 degrees), advanced by the sidereal rate
// (~1.0027379 degrees of sidereal time per degree of solar time) for the real UT time-of-day, then shifted
// by the birth longitude to get the Right Ascension of the Midheaven (RAMC, aka Local Sidereal Time). The
// Ascendant is then the standard RAMC/obliquity/latitude formula below. Verified by construction (each
// intermediate quantity - GMST0, RAMC, obliquity - matches this file's/the standard convention's own
// formulas) rather than against a second independent ephemeris source, since (unlike the planetary
// positions) this app does not currently have a birth-latitude test profile to cross-check against a
// public chart-calculation site - flagged honestly in the natal reading's caveats below.
//
// HOUSE SYSTEM: this uses the EQUAL HOUSE system (each house is a full, undistorted 30-degree slice
// starting at the Ascendant) rather than Placidus (the most common system among professional astrologers,
// which uses unequal, latitude-and-declination-dependent house sizes and requires an iterative numerical
// solution with no simple closed-form formula). This is the specific, disclosed convention chosen here -
// consistent with this file's established pattern of naming which specific convention is used wherever
// professional astrologers genuinely differ (aspect orbs, the Mean vs True Lunar Node, etc.) - not a
// silent substitute presented as Placidus.
function astroDayNumberAtUT0(y, m, dd) { return astroDayNumber(y, m, dd, 0); }
function computeAscendant(realBirthMomentUTC, lonDeg, latDeg) {
  const y = realBirthMomentUTC.getUTCFullYear(), m = realBirthMomentUTC.getUTCMonth() + 1, dd = realBirthMomentUTC.getUTCDate();
  const utHours = realBirthMomentUTC.getUTCHours() + realBirthMomentUTC.getUTCMinutes() / 60 + realBirthMomentUTC.getUTCSeconds() / 3600;
  // GMST0: Greenwich Mean Sidereal Time at 0h UT for this calendar date, from the Sun's own mean longitude.
  const d0 = astroDayNumberAtUT0(y, m, dd);
  const wSun0 = 282.9404 + 4.70935E-5 * d0;
  const MSun0 = astroRev(356.0470 + 0.9856002585 * d0);
  const Ls0 = astroRev(MSun0 + wSun0);
  const GMST0 = astroRev(Ls0 + 180);
  // Advance by the real UT time-of-day at the true sidereal rate, then shift by birth longitude (east
  // positive) to get RAMC (Right Ascension of the Midheaven), i.e. the Local Sidereal Time.
  const GMST = astroRev(GMST0 + utHours * 15.04106864);
  const RAMC = astroRev(GMST + lonDeg);
  // Obliquity of the ecliptic at the real birth moment (this file's own formula, reused for consistency).
  const dFull = astroDayNumber(y, m, dd, utHours);
  const obliquity = 23.4393 - 3.563E-7 * dFull;
  const ascendant = astroRev(astroAtan2d(astroCosd(RAMC), -(astroSind(RAMC) * astroCosd(obliquity) + astroTand(latDeg) * astroSind(obliquity))));
  return { ascendant, ramc: RAMC, obliquity };
}
// Equal House cusps: 12 cusps of exactly 30 degrees each, starting at the Ascendant (house 1 cusp).
function computeEqualHouseCusps(ascendant) {
  const cusps = [];
  for (let i = 0; i < 12; i++) cusps.push(astroRev(ascendant + i * 30));
  return cusps;
}
// Which of the 12 equal houses a given ecliptic longitude falls into (1-12).
function assignHouseNumber(lon, ascendant) {
  return Math.floor(astroRev(lon - ascendant) / 30) + 1;
}
// Top-level entry point: computes the Ascendant/house-cusp data for a profile, or returns null when the
// profile has no birth latitude on file yet (an older profile, or one where a country/city was never
// (re)selected) - an honest "unavailable" rather than a guessed/defaulted latitude.
function computeNatalHouses(p) {
  if (!p?.bazi?.realBirthMomentUTC || typeof p.birthLatitude !== 'number' || isNaN(p.birthLatitude)) return null;
  const lon = Number(p.birthLongitude);
  if (isNaN(lon)) return null;
  const { ascendant, ramc, obliquity } = computeAscendant(p.bazi.realBirthMomentUTC, lon, p.birthLatitude);
  const cusps = computeEqualHouseCusps(ascendant);
  return { ascendant, ascendantSign: zodiacSignForLongitude(ascendant), cusps, ramc, obliquity };
}
// Assigns each of the 12 natal points in a computeFullNatalChart() result to its house number, given the
// houses object above (computeNatalHouses) - kept separate so callers that already have both objects
// don't need to recompute the Ascendant.
function computeNatalPointHouses(natalChart, houses) {
  if (!houses) return null;
  const result = {};
  NATAL_ASPECT_PLANET_ORDER.forEach(key => { result[key] = assignHouseNumber(natalChart[key].lon, houses.ascendant); });
  return result;
}
// The traditional 12 astrological houses' real-world life domains - a standard, classically-established
// convention (the same kind of public reference this file already uses for SIGN_PROFILE_TABLE/Element-
// Modality associations), not fabricated per profile. WHICH natal points fall in which house IS genuinely
// computed per profile (computeNatalPointHouses above).
const HOUSE_LIFE_AREAS = {
  1: EZ('the self: identity, appearance, and how you come across to others', '自我：身份认同、外在形象及给他人的第一印象'),
  2: EZ('money, possessions, personal values, and income', '金钱、财物、个人价值观及收入'),
  3: EZ('communication, siblings, short trips, and everyday learning', '沟通、手足关系、短程旅行及日常学习'),
  4: EZ('home, family roots, and one parent', '家庭、根源及双亲之一'),
  5: EZ('romance, creativity, self-expression, and children', '恋爱、创造力、自我表达及子女'),
  6: EZ('daily work, health routines, and habits of service', '日常工作、健康习惯及服务性事务'),
  7: EZ('partnerships, marriage, and one-to-one relationships/contracts', '伴侣关系、婚姻及一对一的关系／合约'),
  8: EZ('shared resources, intimacy, and deep transformation', '共享资源、亲密关系及深层转化'),
  9: EZ('higher learning, long-distance travel, philosophy, and belief systems', '高等教育、长途旅行、哲学及信仰体系'),
  10: EZ('career, public reputation, and authority', '事业、公众声誉及权威地位'),
  11: EZ('friendships, community, and hopes/goals', '友谊、社群及愿望目标'),
  12: EZ('the subconscious, solitude, and matters that stay hidden', '潜意识、独处及隐而未显的事务')
};

// Full natal aspect grid (all 45 unique pairs among the 10 points above), tightest orb first - the
// real basis for "characteristics" text below, not just a list of isolated sign placements.
function computeNatalAspectGrid(natalChart) {
  const nodePair = (a, b) => (a === 'northnode' && b === 'southnode') || (a === 'southnode' && b === 'northnode');
  const aspects = [];
  for (let i = 0; i < NATAL_ASPECT_PLANET_ORDER.length; i++) {
    for (let j = i + 1; j < NATAL_ASPECT_PLANET_ORDER.length; j++) {
      const a = NATAL_ASPECT_PLANET_ORDER[i], b = NATAL_ASPECT_PLANET_ORDER[j];
      const found = findAspect(natalChart[a].lon, natalChart[b].lon);
      if (found && !nodePair(a, b)) aspects.push({ a, b, ...found });
    }
  }
  aspects.sort((x, y) => x.orbUsed - y.orbUsed);
  return aspects;
}

// Display info (glyph/color/theme) for all 10 natal points - the 5 outer planets reuse OUTER_PLANET_INFO
// / OUTER_PLANET_GLYPH directly (single source of truth), Sun/Moon/Mercury/Venus/Mars are added here.
const PLANET_INFO_FULL = {
  sun: { en: 'Sun', zh: '太阳', glyph: '☉', color: '#e6a817', themeEN: 'core identity, vitality, and ego', themeZH: '核心身份、活力与自我' },
  moon: { en: 'Moon', zh: '月亮', glyph: '☾', color: '#8ea9c9', themeEN: 'emotions, instinct, and inner needs', themeZH: '情绪、本能与内在需求' },
  mercury: { en: 'Mercury', zh: '水星', glyph: '☿', color: '#7fae6a', themeEN: 'communication, thinking, and reasoning style', themeZH: '沟通、思维与推理方式' },
  venus: { en: 'Venus', zh: '金星', glyph: '♀', color: '#d883a8', themeEN: 'love, values, and attraction', themeZH: '爱情、价值观与吸引力' },
  mars: { en: 'Mars', zh: '火星', glyph: '♂', color: '#c1443c', themeEN: 'drive, assertiveness, and competition', themeZH: '动力、进取心与竞争方式' }
};
Object.keys(OUTER_PLANET_INFO).forEach(k => { PLANET_INFO_FULL[k] = { ...OUTER_PLANET_INFO[k], glyph: OUTER_PLANET_GLYPH[k].glyph, color: OUTER_PLANET_GLYPH[k].color }; });
// ENHANCEMENT (requested directly: "plot all [planets] and include the eclipse and the eclipse trail as
// 2 separate planets"): the North Node ("the eclipse point" - see computeLunarNodes above) and South
// Node ("the eclipse trail", always exactly opposite it) are added here as their own full chart points,
// alongside the 10 classical planets above, so every downstream consumer of PLANET_INFO_FULL (the chart
// wheels, the legend, the natal reading, and the annual/monthly transit interpretations below) treats
// them as first-class natal points rather than a special case.
PLANET_INFO_FULL.northnode = { en: 'North Node', zh: '北交点', glyph: '☊', color: '#c9a227', themeEN: "your karmic growth direction - the eclipse point, and the qualities life is pushing you to develop", themeZH: '业力成长方向——日月食点，也是生命正推动您去发展的特质' };
PLANET_INFO_FULL.southnode = { en: 'South Node', zh: '南交点', glyph: '☋', color: '#6b6b6b', themeEN: "your inherited comfort zone - the eclipse trail, and the familiar patterns you are better served releasing than clinging to", themeZH: '与生俱来的舒适圈——日月食的轨迹，也是您宜释放而非执着的熟悉模式' };

// ENHANCEMENT (requested directly: "the descriptions ... only mentions the planet movements. Explain in
// detail what those mean to the profile"): the annual/monthly deep readings used to just name an aspect
// ("Transiting Jupiter Trine your natal Venus") plus a one-clause theme mash-up. That named the movement
// but never spelled out what it actually means for this person's life. PLANET_IMPACT_AREAS gives each
// natal point's concrete, real-world domains (not just an abstract theme word), and TRANSIT_VERB_PHRASES
// gives each transiting planet's characteristic effect depending on whether the aspect it forms is
// harmonious (Trine/Sextile), challenging (Square/Opposition), or a Conjunction (which blends the two
// planets' energies, so its own tone follows CONJUNCTION_VALENCE below rather than being fixed).
// describeTransitAspectMeaning combines the two into one concrete, profile-specific sentence.
const PLANET_IMPACT_AREAS = {
  sun: EZ('your sense of self, vitality, and overall life direction', '您的自我认同、活力与整体人生方向'),
  moon: EZ('your emotional life, home, and sense of inner security', '您的情绪生活、家庭及内心安全感'),
  mercury: EZ('communication, contracts, negotiations, and day-to-day decisions', '沟通、合约、谈判及日常决策事务'),
  venus: EZ('relationships, romance, finances, and personal values', '人际关系、恋爱、财务及个人价值观'),
  mars: EZ('drive, physical energy, conflict, and how assertively you pursue what you want', '行动力、体能、冲突处理及争取所求时的积极程度'),
  jupiter: EZ('growth, opportunity, education, travel, and overall luck', '成长、机会、教育、旅行及整体运势'),
  saturn: EZ('career structure, long-term responsibilities, and major commitments', '事业架构、长期责任及重大承诺'),
  uranus: EZ('independence, technology, and sudden, unplanned change', '独立自主、科技及突发的计划外变化'),
  neptune: EZ('intuition, creativity, boundaries, and spiritual/emotional clarity', '直觉、创造力、界限感及灵性／情感层面的清晰度'),
  pluto: EZ('deep transformation, power dynamics, and matters you cannot easily control', '深层转化、权力动态及难以轻易掌控的事务'),
  northnode: EZ('the growth direction you are being called toward - new, sometimes unfamiliar territory worth leaning into', '正被召唤前往的成长方向——值得把握的全新且或感陌生的领域'),
  southnode: EZ('old, familiar patterns and past investments you may be asked to release or rebalance', '过往熟悉的模式与既有投入，可能需要您释放或重新调整平衡')
};
const TRANSIT_VERB_PHRASES = {
  sun: { harmonious: EZ('brings a welcome boost of confidence, visibility, and energy to', '带来一股受欢迎的信心、能见度与活力'),
    challenging: EZ('creates friction around self-assertion and ego - a good moment to check whether you are being heard, or overreaching, in', '在自我表达与自尊层面产生摩擦，宜检视自己是被听见，还是用力过猛'),
    conjunction: EZ('puts a spotlight directly on', '带来直接的聚焦') },
  jupiter: { harmonious: EZ('opens up a genuine window for growth, lucky breaks, and expansion in', '打开成长、机遇与扩展的窗口'),
    challenging: EZ('tempts you toward overconfidence or overcommitting in', '容易使您过度自信或承担过多'),
    conjunction: EZ('markedly expands and amplifies (for better AND for excess, if unchecked)', '显著扩大并放大（若不加节制，可能好事与过度并存）') },
  saturn: { harmonious: EZ('rewards patient, disciplined effort with real, lasting structure in', '以扎实而持久的成果回报耐心与自律'),
    challenging: EZ('applies real pressure and tests your staying power in', '带来实质压力，考验您的持久力'),
    conjunction: EZ('adds weight, responsibility, and a hard-but-fair reality check to', '增添分量与责任，带来严峻而公允的现实检验') },
  uranus: { harmonious: EZ('brings a liberating, positive surprise or upgrade to', '带来突破性的惊喜或提升'),
    challenging: EZ('can trigger sudden, destabilizing disruption in', '可能引发突然而动荡的变化'),
    conjunction: EZ('electrifies and destabilizes (in a way that ultimately modernizes)', '带来激荡与不稳（但最终有助于革新）') },
  neptune: { harmonious: EZ('adds inspiration, compassion, and a sense of flow to', '增添灵感、同理心与顺势之感'),
    challenging: EZ('risks confusion, over-idealization, or blurred boundaries in', '有困惑、过度理想化或界限模糊的风险'),
    conjunction: EZ('dissolves hard edges - inspiring, but easy to lose clarity around', '软化了原有的界线——富启发性，但容易因此失去清晰的判断') },
  pluto: { harmonious: EZ('unlocks a deep, empowering transformation in', '开启一场深刻且赋能的转化'),
    challenging: EZ('can force an intense, all-or-nothing confrontation in', '可能引发强烈且不容妥协的对峙'),
    conjunction: EZ('intensifies and compels genuine, no-going-back change in', '强化并促成真实、不可逆的改变') },
  northnode: { harmonious: EZ('aligns smoothly with your growth path, making it easier to lean into', '与您的成长方向一致，让机会更容易把握'),
    challenging: EZ('nudges you (not always comfortably) to grow past your habitual pattern in', '促使您（未必舒适地）跨越惯性而成长'),
    conjunction: EZ('spotlights as a genuine, karmically-significant growth opportunity in', '标示出一个具业力意义的成长机会') },
  southnode: { harmonious: EZ('lets you comfortably draw on past strengths in', '让您能自在地运用过往累积的优势'),
    challenging: EZ('tempts you to retreat into an over-familiar, less productive pattern in', '容易使您退回熟悉却成效较低的旧模式'),
    conjunction: EZ('surfaces a familiar, past-oriented theme worth consciously releasing in', '浮现一个熟悉的旧主题，值得有意识地放下') }
};
function transitAspectBucket(aspectName) {
  if (aspectName === 'Conjunction') return 'conjunction';
  return (aspectName === 'Trine' || aspectName === 'Sextile') ? 'harmonious' : 'challenging';
}
function describeTransitAspectMeaning(a) {
  const transitInfo = PLANET_INFO_FULL[a.transitKey], natalInfo = PLANET_INFO_FULL[a.natalKey];
  const areas = PLANET_IMPACT_AREAS[a.natalKey];
  const bucket = transitAspectBucket(a.name);
  const verb = (TRANSIT_VERB_PHRASES[a.transitKey] || TRANSIT_VERB_PHRASES.sun)[bucket];
  // ENHANCEMENT (house activation, requested/prioritized directly: "Houses into Annual/Monthly astrology
  // first"): when this natal point's house is known (p.houses on file), name it and its real-world life
  // area (HOUSE_LIFE_AREAS) - a second, independent confirmation of which part of life this transit
  // actually touches, alongside the planet-based PLANET_IMPACT_AREAS phrase above.
  const houseNote = a.natalHouse
    ? { en: ` This also activates your House ${a.natalHouse} - ${HOUSE_LIFE_AREAS[a.natalHouse].en}.`, zh: `此相位同时触动您的第${a.natalHouse}宫——${HOUSE_LIFE_AREAS[a.natalHouse].zh}。` }
    : { en: '', zh: '' };
  return bt(`Transiting ${transitInfo.en} ${a.name} your natal ${natalInfo.en}: this ${verb.en} ${areas.en}.${houseNote.en}`,
    `行运${transitInfo.zh}${a.nameZh}本命${natalInfo.zh}：此相位${verb.zh}。涉及范畴：${areas.zh}。${houseNote.zh}`);
}
// Same idea as describeTransitAspectMeaning above, but for the Monthly Deep Reading's own transiting-Sun-
// sign-vs-natal-point layer (see computeMonthlyDeepReading/scoreAstroMonth) rather than a full aspect -
// reuses the Sun's own harmonious/challenging phrasing from TRANSIT_VERB_PHRASES, since this layer is
// specifically the transiting Sun's monthly sign.
function describeMonthlyHighlightMeaning(m, h) {
  const natalInfo = PLANET_INFO_FULL[h.natalKey];
  const areas = PLANET_IMPACT_AREAS[h.natalKey];
  const bucket = h.sameSign ? 'conjunction' : (h.score > 0 ? 'harmonious' : 'challenging');
  const verb = TRANSIT_VERB_PHRASES.sun[bucket];
  // BUG FIX (caught by this round's new house-activation test): this used to call bt() here directly,
  // which resolves to a plain STRING for the CURRENT language rather than an {en,zh} pair - so
  // relNote.en/relNote.zh below were always undefined, silently inserting the literal text "undefined"
  // into every monthly highlight description. Fixed by building a real {en,zh} pair instead, exactly
  // like houseNote just below, and resolving it with bt() only once, at the final return.
  const relNote = h.sameSign ? { en: ' (the Sun is in the same sign as this natal point)', zh: '（太阳行至此本命点所在星座）' }
    : { en: ` (${h.aspect} by sign)`, zh: `（星座${{ sextile: '六分', square: '四分', trine: '三分', opposition: '对分' }[h.aspect]}相）` };
  // ENHANCEMENT (house activation - see describeTransitAspectMeaning above for the same technique applied
  // to the Annual Deep Reading): names this natal point's house/life-area when the profile has house data.
  const houseNote = h.natalHouse
    ? { en: ` This also activates your House ${h.natalHouse} - ${HOUSE_LIFE_AREAS[h.natalHouse].en}.`, zh: `此相位同时触动您的第${h.natalHouse}宫——${HOUSE_LIFE_AREAS[h.natalHouse].zh}。` }
    : { en: '', zh: '' };
  return bt(`The transiting Sun in ${m.transitSign.en} against your natal ${natalInfo.en}${relNote.en}: this ${verb.en} ${areas.en}.${houseNote.en}`,
    `行运太阳位于${m.transitSign.zh}，对照本命${natalInfo.zh}${relNote.zh}：此相位${verb.zh}。涉及范畴：${areas.zh}。${houseNote.zh}`);
}

// Per-sign reference table for the natal deep reading's career/industry/health/relationship/parenting
// content - standard, classically-established Western-astrology sign associations (the same kind of
// public, widely-cited convention this file already relies on for Element/Modality and Compatible/
// Incompatible sign lists above), not fabricated per profile. What IS genuinely computed per profile is
// WHICH of these 12 rows applies to which planet for this specific person, and which planets are
// blended together for each life-domain (career = Sun + Mars + Saturn; health = Sun + Mars; etc.).
//
// LOAD-ORDER FIX: this table (and the luck-template tables just below it) must NOT resolve their text
// via app.js's bt() at module-load time - index.html loads engine-metaphysics.js BEFORE app.js, so
// bt() does not exist yet when this file's top-level code runs (unlike the bt() calls elsewhere in
// this file, which all sit safely inside FUNCTION BODIES that are only ever called later, once app.js
// has finished loading). EZ() is a plain, load-order-safe {en, zh} pair-builder - callers resolve the
// actual display language later, at render time in app.js, via bt(pair.en, pair.zh).
function EZ(en, zh) { return { en, zh }; }
const SIGN_PROFILE_TABLE = {
  Aries: { careerTraits: EZ('pioneering, decisive, and thrives on competition and fast starts', '开拓进取、当机立断，喜好竞争与快速起步'),
    careers: EZ('entrepreneur, sales/business development, sports & fitness, military/emergency services, surgery', '创业者、业务拓展、体育与健身、军警／急救、外科医疗'),
    industries: EZ('startups, sports, defence & emergency response, direct sales', '初创企业、体育、国防与紧急救援、直销'),
    bodyArea: EZ('the head (headaches/migraines) and a tendency toward cuts, burns, or fevers from impulsiveness', '头部（头痛／偏头痛），及因冲动行事而易生的割伤、烫伤或发热'),
    relationshipStyle: EZ('passionate and direct, needs excitement, can be impatient in partnership', '热烈直接，需要新鲜刺激，在关系中可能较缺乏耐性'),
    parentingStyle: EZ('energetic and encourages independence, should guard against impatience with a slower-paced child', '充满活力、鼓励独立，需留意对步调较慢的孩子保持耐性') },
  Taurus: { careerTraits: EZ('steady, patient, and values security and tangible results', '稳重耐心，重视安全感与实质成果'),
    careers: EZ('finance/banking, real estate, agriculture, culinary arts, luxury goods & design', '金融银行、房地产、农业、餐饮／厨艺、奢侈品与设计'),
    industries: EZ('banking & finance, real estate, food & agriculture, luxury retail', '银行金融、房地产、食品与农业、奢侈品零售'),
    bodyArea: EZ('the throat and thyroid, with neck tension and a risk of overindulgence', '喉咙与甲状腺，易有颈部紧绷及饮食过量的倾向'),
    relationshipStyle: EZ('loyal and sensual, values stability, can be possessive or stubborn', '忠诚且感官细腻，重视稳定，可能较为占有欲强或固执'),
    parentingStyle: EZ('nurturing and provides material security, may resist a child\'s push for change', '养育性强、提供物质保障，可能较难适应孩子求变的诉求') },
  Gemini: { careerTraits: EZ('quick-witted, versatile, and thrives on variety and communication', '机智灵活、多才多艺，喜好多样性与沟通交流'),
    careers: EZ('journalism/writing, marketing, teaching, sales, media & broadcasting', '新闻／写作、市场营销、教学、销售、媒体与广播'),
    industries: EZ('media & publishing, telecoms, education, marketing', '媒体出版、电信、教育、市场营销'),
    bodyArea: EZ('the lungs, nervous system, and hands/arms, with anxiety-related issues', '肺部、神经系统与手臂，易有焦虑相关问题'),
    relationshipStyle: EZ('playful, needs mental stimulation, can appear inconsistent', '风趣活泼，需要思想上的刺激，有时显得反复不定'),
    parentingStyle: EZ('communicative and curious, a co-explorer with their children, may need to provide more routine/structure', '善于沟通、好奇心强，是孩子的探索伙伴，需留意提供更多常规与架构') },
  Cancer: { careerTraits: EZ('nurturing, intuitive, and protective of team and home', '养育性强、直觉敏锐，重视团队与家庭的保护'),
    careers: EZ('healthcare/nursing, hospitality, real estate, human resources, food service', '医疗护理、餐旅服务、房地产、人力资源、餐饮业'),
    industries: EZ('healthcare, hospitality & food, real estate, childcare & education', '医疗保健、餐旅与食品、房地产、幼教'),
    bodyArea: EZ('the stomach and digestion, chest, and emotional-eating patterns', '肠胃消化、胸部，及情绪性饮食倾向'),
    relationshipStyle: EZ('deeply caring, needs emotional security, can be moody or clingy', '深具关怀，需要情感上的安全感，可能情绪化或较依赖对方'),
    parentingStyle: EZ('highly nurturing and home-centred, may be overprotective', '养育性极强、以家庭为重，可能过度保护子女') },
  Leo: { careerTraits: EZ('charismatic, a natural leader, and thrives in the spotlight', '魅力十足、天生的领导者，喜好站在焦点之中'),
    careers: EZ('management/executive roles, performing arts, entertainment, public relations, entrepreneurship', '管理／高管职位、表演艺术、娱乐业、公关、创业'),
    industries: EZ('entertainment, media, luxury brands, executive leadership', '娱乐业、媒体、奢侈品牌、企业领导层'),
    bodyArea: EZ('the heart, spine/back, and circulatory system', '心脏、脊椎／背部及循环系统'),
    relationshipStyle: EZ('generous and warm, needs admiration, can be prideful', '慷慨热情，需要被欣赏认可，可能较为自尊心强'),
    parentingStyle: EZ('warm and encouraging, proud of their children\'s achievements, may push for the spotlight', '温暖且富鼓励性，为子女的成就感到自豪，可能较推崇子女展现自我') },
  Virgo: { careerTraits: EZ('analytical, detail-oriented, and service-minded', '善于分析、注重细节、乐于服务他人'),
    careers: EZ('accounting/analysis, healthcare & allied health, quality assurance, editing, operations & admin', '会计／分析、医疗保健相关、质量管理、编辑、行政营运'),
    industries: EZ('healthcare, finance & accounting, publishing & editing, operations & logistics', '医疗保健、财务会计、出版编辑、营运物流'),
    bodyArea: EZ('the digestive system, gut sensitivity, and stress-related issues', '消化系统、肠胃敏感及压力相关问题'),
    relationshipStyle: EZ('devoted and practical, can be overly critical of a partner', '忠诚务实，可能对伴侣过于苛求挑剔'),
    parentingStyle: EZ('attentive and detail-focused, may set very high standards', '细心周到、注重细节，可能对子女要求过高') },
  Libra: { careerTraits: EZ('diplomatic, fair-minded, and works well in partnership', '善于外交、公正持平，适合合作性质的工作'),
    careers: EZ('law, diplomacy & human resources, design, counselling, public relations', '法律、外交与人力资源、设计、咨询辅导、公关'),
    industries: EZ('legal services, design & aesthetics, human resources, diplomacy & public relations', '法律服务、设计美学、人力资源、外交公关'),
    bodyArea: EZ('the kidneys, lower back, and hormonal balance', '肾脏、下背部及荷尔蒙平衡'),
    relationshipStyle: EZ('romantic and harmony-seeking, can avoid necessary conflict', '浪漫、追求和谐，可能回避必要的冲突'),
    parentingStyle: EZ('fair and seeks balance among children, may struggle to enforce firm rules', '公平且力求子女间的平衡，可能较难坚持严格规范') },
  Scorpio: { careerTraits: EZ('intense, strategic, and comfortable with high stakes and transformation', '强烈专注、善于谋略，能坦然面对高风险与蜕变'),
    careers: EZ('research, psychology, investigation & finance, surgery, crisis management', '研究、心理学、调查与金融、外科医疗、危机管理'),
    industries: EZ('finance & investment, research & science, security & investigation, psychology', '金融投资、研究科学、安全调查、心理学'),
    bodyArea: EZ('the reproductive/urinary system and a tendency to suppress stress internally', '生殖／泌尿系统，及压抑压力于内的倾向'),
    relationshipStyle: EZ('deeply loyal and passionate, can be possessive or secretive', '深情忠诚，可能较占有欲强或隐秘'),
    parentingStyle: EZ('protective and deeply bonded, may struggle to let go and grant independence', '保护性强、亲子连结深厚，可能较难放手让子女独立') },
  Sagittarius: { careerTraits: EZ('adventurous, philosophical, and a big-picture thinker', '冒险进取、富哲思、擅长把握大局'),
    careers: EZ('travel & tourism, higher education, publishing, international business, coaching', '旅游业、高等教育、出版业、国际商务、教练培训'),
    industries: EZ('travel & tourism, education, publishing, international trade', '旅游业、教育、出版业、国际贸易'),
    bodyArea: EZ('the hips/thighs and liver, with overindulgence-related issues', '髋部／大腿及肝脏，易有饮食过量相关问题'),
    relationshipStyle: EZ('freedom-loving and honest, may resist commitment or routine', '崇尚自由、坦率真诚，可能较抗拒承诺或例行常规'),
    parentingStyle: EZ('encourages exploration and independence, may need to provide more consistency', '鼓励探索与独立，需留意提供更多的一致性') },
  Capricorn: { careerTraits: EZ('disciplined, ambitious, and plays a long game', '自律进取、雄心壮志，善于长远布局'),
    careers: EZ('management/executive roles, engineering, government & administration, corporate finance', '管理／高管职位、工程、政府行政、企业财务'),
    industries: EZ('government & public administration, engineering & construction, corporate finance', '政府公共行政、工程建筑、企业财务'),
    bodyArea: EZ('the knees, bones/joints, and skin, with stress from overwork', '膝盖、骨骼关节及皮肤，易因过度操劳而生压力'),
    relationshipStyle: EZ('committed and responsible, can be reserved or work-focused', '忠诚负责，可能较为内敛或专注于事业'),
    parentingStyle: EZ('structured and sets clear expectations, may need to soften strictness', '有条理、期望明确，需留意适度放宽严格程度') },
  Aquarius: { careerTraits: EZ('innovative, independent, and drawn to causes and ideas', '创新独立，热衷于理念与社会议题'),
    careers: EZ('technology & engineering, science, social work & activism, research', '科技工程、科学研究、社会工作与倡议、研究'),
    industries: EZ('technology, science & research, non-profit & social impact', '科技业、科学研究、非营利与社会公益'),
    bodyArea: EZ('the circulatory system and ankles, with nervous-system stress', '循环系统与脚踝，易有神经系统方面的压力'),
    relationshipStyle: EZ('values friendship-based connection and independence, can seem emotionally detached', '重视友谊为基础的连结与独立空间，有时显得情感疏离'),
    parentingStyle: EZ('encourages individuality and treats children as equals, may need to provide more warmth and routine', '鼓励个性发展、平等对待子女，需留意提供更多温暖与常规') },
  Pisces: { careerTraits: EZ('imaginative, empathetic, and drawn to creative or healing work', '富想象力、感同身受，倾向创意或疗愈性质的工作'),
    careers: EZ('creative arts, music, counselling & therapy, healthcare (nursing), non-profit work', '创意艺术、音乐、咨询治疗、医疗护理、非营利工作'),
    industries: EZ('arts & entertainment, healthcare, non-profit & social services', '艺术娱乐、医疗保健、非营利与社会服务'),
    bodyArea: EZ('the feet and immune system, with sensitivity to stress and escapism', '双脚及免疫系统，对压力与逃避现实较为敏感'),
    relationshipStyle: EZ('romantic and compassionate, can lose boundaries or over-idealize a partner', '浪漫富同理心，可能界限模糊或过度理想化伴侣'),
    parentingStyle: EZ('gentle and imaginative, may need firmer boundaries', '温柔富想象力，需留意建立更明确的界限') }
};

// Element/Modality-driven "luck" flavour templates (Direct Luck = Jupiter's own natal sign, Indirect/
// Hard-Won Luck = Saturn's own natal sign) - genuinely derived per profile from that planet's real
// natal Element+Modality, not fixed text, while keeping the underlying template compact and reusable
// across all 12 signs rather than 12 bespoke, harder-to-verify paragraphs per luck type.
const LUCK_ELEMENT_ARRIVAL = {
  Fire: EZ('through bold action and visibility - opportunities favour those who move first and put themselves forward', '透过果敢行动与展现自我而来——率先行动、勇于展现自身的人更容易把握机会'),
  Earth: EZ('through steady, tangible effort and real assets - opportunities compound slowly but reliably', '透过踏实积累与实质资产而来——机会虽积累缓慢，但稳健可靠'),
  Air: EZ('through networks, ideas, and communication - opportunities arrive via the right conversation or connection', '透过人脉、想法与沟通而来——机会往往经由适当的对话或人脉而至'),
  Water: EZ('through intuition, emotional connection, and good timing - opportunities arrive when the mood/moment feels right', '透过直觉、情感连结与恰当时机而来——当氛围与时机对了，机会便随之而至')
};
const LUCK_MODALITY_TIMING = {
  Cardinal: EZ('tends to arrive at the START of new ventures', '往往在新事业起步之初出现'),
  Fixed: EZ('builds and compounds the longer you stay the course', '随着坚持到底的时间越长而不断累积增强'),
  Mutable: EZ('arrives through adapting and seizing unplanned openings', '透过灵活应变、把握计划外的机会而来')
};
const DISCIPLINE_ELEMENT_FOCUS = {
  Fire: EZ('tempering impulsiveness and following through past the initial burst of enthusiasm', '克制冲动、在最初的热情消退后仍持续坚持到底'),
  Earth: EZ('avoiding excess rigidity and being too risk-averse when change is genuinely needed', '避免过度僵化，在确实需要改变时不过度规避风险'),
  Air: EZ('following through on ideas rather than moving on to the next one too soon', '将想法落实到底，而非过早转向下一个念头'),
  Water: EZ('setting clear emotional boundaries rather than letting feelings dictate every decision', '建立清晰的情感界限，而非任由情绪主导每个决定')
};
function describeDirectLuck(jupiterSign) {
  const em = ZODIAC_ELEMENT_MODALITY[jupiterSign.en];
  const arrival = LUCK_ELEMENT_ARRIVAL[em.element], timing = LUCK_MODALITY_TIMING[em.modality];
  return bt(`Jupiter in ${jupiterSign.en}: your Direct Luck - the growth and opportunity that arrives with comparatively little resistance - ${arrival.en}. It also ${timing.en}.`,
    `木星在${jupiterSign.zh}：您的直接福气——阻力相对较小的成长与机会——${arrival.zh}，且${timing.zh}。`);
}
function describeIndirectLuck(saturnSign) {
  const em = ZODIAC_ELEMENT_MODALITY[saturnSign.en];
  const focus = DISCIPLINE_ELEMENT_FOCUS[em.element];
  return bt(`Saturn in ${saturnSign.en}: your Indirect (Hard-Won) Luck - success that requires real discipline first - depends on ${focus.en}, but rewards compound over time once that discipline is in place.`,
    `土星在${saturnSign.zh}：您的间接福气（须努力而得）——需先付出真正自律才能获致的成功——关键在于${focus.zh}，一旦建立此自律，回报将随时间持续累积。`);
}

// ============================================================
// 5-tier scale shared by the new Annual Deep Reading and Monthly Deep Reading below, using the exact
// wording requested ("Very Auspicious, Auspicious, Neutral, Inauspicious, Very Inauspicious") - a
// distinct scale from this file's other 6/7-tier readings (DAYUN_TIER_LABELS/MONTHLY_TIER_LABELS),
// since this one is driven by a different, disclosed heuristic (real transiting-aspect scoring against
// the FULL natal chart, weighted by aspect type/orb/planet significance - a documented convention, not
// the only one in use among astrologers).
// ============================================================
const WESTERN_5TIER_LABELS = [
  { min: 4,          en: 'Very Auspicious',   zh: '非常吉利', abbr: 'VA', abbrZh: '大吉', color: '#1b5e20' },
  { min: 1.25,       en: 'Auspicious',        zh: '吉利',     abbr: 'A',  abbrZh: '吉',   color: '#66bb6a' },
  { min: -1.25,      en: 'Neutral',           zh: '中性',     abbr: 'N',  abbrZh: '中',   color: '#9e9e9e' },
  { min: -4,         en: 'Inauspicious',      zh: '不吉',     abbr: 'I',  abbrZh: '不吉', color: '#ef6c00' },
  { min: -Infinity,  en: 'Very Inauspicious', zh: '非常不吉', abbr: 'VI', abbrZh: '大凶', color: '#b71c1c' }
];
function classifyWestern5Tier(score) { return WESTERN_5TIER_LABELS.find(t => score >= t.min); }

// Aspect-quality scoring for a transiting planet forming a real aspect to a natal point. Trine/Sextile
// are traditionally flowing/supportive, Square/Opposition traditionally more challenging; a Conjunction
// blends the two planets' energies, so its valence depends on which TRANSITING planet is involved
// (Jupiter/Venus conjunctions read positively, Saturn/Mars/Pluto more challenging, Uranus/Neptune mixed
// - a standard, disclosed convention). Orb tightness scales the effect (closer to exact = stronger), and
// slower-moving transiting planets carry more multi-year/month significance than the Sun's own snapshot.
const ASPECT_BASE_SCORE = { Trine: 3, Sextile: 2, Conjunction: 0, Square: -2, Opposition: -2.5 };
// ENHANCEMENT (requested directly: "include the eclipse and the eclipse trail as 2 separate planets"):
// the transiting Moon's North/South Node (the eclipse axis) is now checked against the full natal chart
// too, alongside the Sun and 5 outer planets. A North Node conjunction is traditionally read as a
// genuinely significant, karmically-favourable alignment (a moderate positive valence); a South Node
// conjunction leans mildly toward release/loss themes (a moderate negative valence) - both intentionally
// kept less extreme than Jupiter/Saturn's valence, since the Nodes are points of destiny/direction rather
// than planets exerting their own gravitational-style "pressure".
const CONJUNCTION_VALENCE = { sun: 1, moon: 1, mercury: 0.5, venus: 2.5, mars: -1.5, jupiter: 3, saturn: -2, uranus: -1, neptune: -0.5, pluto: -2, northnode: 1.5, southnode: -1 };
// The Nodes regress about 19.3 degrees/year (slower than the Sun, faster than Saturn) - weighted here
// between the Sun and the slower outer planets to reflect that pace and their traditionally significant,
// but not dominant, role in a whole-year reading.
const TRANSIT_PLANET_WEIGHT = { sun: 0.6, jupiter: 1.0, saturn: 1.3, uranus: 1.2, neptune: 1.1, pluto: 1.5, northnode: 0.9, southnode: 0.9 };
function scoreTransitAspect(a) {
  const base = a.name === 'Conjunction' ? CONJUNCTION_VALENCE[a.transitKey] : ASPECT_BASE_SCORE[a.name];
  const orbMultiplier = 1 - (a.orbUsed / a.orb) * 0.5;
  const weight = TRANSIT_PLANET_WEIGHT[a.transitKey] || 1;
  return base * orbMultiplier * weight;
}

// Couple compatibility by the points method of Ciro Discepolo and Luigi Miele, as Discepolo sets it out at
// cirodiscepolo.blogspot.com/2010/05/three-aimed-solar-returns-for-andrea.html: 8 points when one person's Sun is
// conjunct the other's Moon (11 within 2 degrees); 4 for every other aspect linking the Sun, Moon or Ascendant of one
// with the Sun, Moon or Ascendant of the other; 5 for "destiny signs" (Sun signs of the same quality: the same, the
// opposite or the square); 4 for an aspect between one person's Venus and the other's Mars. Orbs are Discepolo's set
// as recorded by the Kerykeion library. The Ascendant counts only when it is known for that person. The bands are his.
const DISCEPOLO_ASPECTS = [
  { name: 'Conjunction', nameZh: '合相', angle: 0, orb: 8 }, { name: 'Opposition', nameZh: '对分相', angle: 180, orb: 8 },
  { name: 'Trine', nameZh: '三分相', angle: 120, orb: 7 }, { name: 'Square', nameZh: '四分相', angle: 90, orb: 5 },
  { name: 'Sextile', nameZh: '六分相', angle: 60, orb: 4 }, { name: 'Semi-sextile', nameZh: '半六分相', angle: 30, orb: 2 },
  { name: 'Semi-square', nameZh: '半四分相', angle: 45, orb: 2 }, { name: 'Sesquiquadrate', nameZh: '补八分相', angle: 135, orb: 2 }
];
function discepoloAspect(lon1, lon2) {
  let diff = Math.abs(astroRev(lon1 - lon2));
  if (diff > 180) diff = 360 - diff;
  const asp = DISCEPOLO_ASPECTS.find((x) => Math.abs(diff - x.angle) <= x.orb);
  return asp ? { ...asp, orbUsed: Math.abs(diff - asp.angle) } : null;
}
function discepoloBand(points) {
  if (points > 20) return { en: 'excellent', zh: '极佳' };
  if (points >= 15) return { en: 'very important', zh: '非常重要' };
  if (points >= 10) return { en: 'important', zh: '重要' };
  if (points >= 5) return { en: 'mediocre', zh: '平常' };
  return { en: 'negligible', zh: '几乎没有联系' };
}
// p1/p2 supply the Sun sign and, when birth latitude is on file, the Ascendant (p.houses). Symmetric in the two people.
function computePairSynastry(pA, pB, chartA, chartB) {
  const ascA = !pA.timeUnknown && pA.houses ? pA.houses.ascendant : null, ascB = !pB.timeUnknown && pB.houses ? pB.houses.ascendant : null;
  const points = (chart, asc) => [['sun', chart.sun.lon], ['moon', chart.moon.lon], ...(asc === null ? [] : [['asc', asc]])];
  const contacts = [];
  const add = (keyA, keyB, asp, value) => contacts.push({ keyA, keyB, name: asp.name, nameZh: asp.nameZh, orbUsed: asp.orbUsed, points: value });
  points(chartA, ascA).forEach(([keyA, lonA]) => points(chartB, ascB).forEach(([keyB, lonB]) => {
    const asp = discepoloAspect(lonA, lonB);
    if (!asp) return;
    const sunMoon = asp.name === 'Conjunction' && ((keyA === 'sun' && keyB === 'moon') || (keyA === 'moon' && keyB === 'sun'));
    add(keyA, keyB, asp, sunMoon ? (asp.orbUsed <= 2 ? 11 : 8) : 4);
  }));
  [['venus', 'mars'], ['mars', 'venus']].forEach(([keyA, keyB]) => {
    const asp = discepoloAspect(chartA[keyA].lon, chartB[keyB].lon);
    if (asp) add(keyA, keyB, asp, 4);
  });
  const signIndex = (chart) => Math.floor(astroRev(chart.sun.lon) / 30);
  const destiny = signIndex(chartA) % 3 === signIndex(chartB) % 3;
  const total = contacts.reduce((t, c) => t + c.points, 0) + (destiny ? 5 : 0);
  contacts.sort((x, y) => y.points - x.points || x.orbUsed - y.orbUsed);
  return { points: total, band: discepoloBand(total), contacts, destiny, ascendants: (ascA !== null) + (ascB !== null) };
}

// ENHANCEMENT (requested directly, and previously scoped via AskUserQuestion as the recommended first
// follow-on item: "Houses into Annual/Monthly astrology first"): when a profile has real house data on
// file (p.houses - requires a birth latitude, see computeNatalHouses above), each transiting aspect below
// also names WHICH of the person's 12 houses the aspected natal point sits in - i.e. which real-world
// life area (HOUSE_LIFE_AREAS) that year's/month's transit is actually activating, a standard technique
// in real astrological practice ("house activation"). It also lets that house's ANGULARITY genuinely
// affect the weighted score: the 4 angular houses (1/4/7/10 - self, home, partnerships, career) are the
// traditionally most outwardly-impactful ones, the 4 succedent houses (2/5/8/11) a baseline middle
// ground, and the 4 cadent houses (3/6/9/12) traditionally more internal/adaptive and thus a touch less
// impactful - a real, disclosed, classically-established convention (the same kind of public reference
// this file already relies on for aspect-type/orb/planet-weight scoring), not a fabricated per-profile
// adjustment. Profiles with NO house data on file (p.houses === null) are handled honestly: no house
// note is added and no angularity multiplier is applied - the score and reading fall back exactly to
// this feature's pre-house behavior, never a guessed or defaulted house.
function houseAngularityMultiplier(houseNum) {
  if (houseNum === 1 || houseNum === 4 || houseNum === 7 || houseNum === 10) return 1.15; // angular
  if (houseNum === 2 || houseNum === 5 || houseNum === 8 || houseNum === 11) return 1.0;  // succedent
  return 0.9; // 3, 6, 9, 12 - cadent
}
// Annual Deep Reading: for each of `yearsCount` years (current year forward), checks the REAL
// geocentric positions of the 5 outer planets and the Nodes (mid-year snapshot, as computeYearlyTransitReport
// above already does; the Sun is left out because it stands at the same longitude every 1 July) against ALL natal points (not just the natal Sun, as the older yearly forecast
// did) - the genuine, disclosed convention of "transiting outer planets aspecting the full natal chart"
// used for a yearly overview in real astrological practice.
// The year's rating is the balance of the points: (supportive - challenging) / (supportive + challenging), from -1 to
// +1. A plain sum grew with the number of aspects found and put two years in three at an extreme. The cut-offs are
// this app's own, set on 1,260 sample years so that about one year in ten is at each end.
function annualTransitTier(scored) {
  const gross = scored.reduce((s, a) => s + Math.abs(a.weightedScore), 0);
  const balance = gross ? scored.reduce((s, a) => s + a.weightedScore, 0) / gross : 0;
  const i = balance >= 0.29 ? 0 : balance >= 0.1 ? 1 : balance > -0.1 ? 2 : balance > -0.29 ? 3 : 4;
  return WESTERN_5TIER_LABELS[i];
}
function computeAnnualDeepReading(p, yearsCount, startYear) {
  yearsCount = yearsCount || 3;
  const natalChart = computeFullNatalChart(p.bazi.birthMomentUTC);
  const houses = p.houses || null;
  const natalPointHouses = houses ? computeNatalPointHouses(natalChart, houses) : null;
  // The year-by-year Western section runs by calendar year. A caller printing under Li Chun year headings passes the year.
  const nowY = startYear || new Date().getFullYear();
  const years = [];
  for (let i = 0; i < yearsCount; i++) {
    const yr = nowY + i;
    const positions = computeTransitingPositions(yr, 7, 1, 0);
    // The transiting North/South Node (the eclipse axis) - see computeLunarNodes - checked alongside the
    // 5 outer planets, against every one of the 12 natal points.
    const nodePositions = computeLunarNodes(astroDayNumber(yr, 7, 1, 0));
    const allTransitPositions = { ...positions, ...nodePositions };
    const found = [];
    ['jupiter', 'saturn', 'uranus', 'neptune', 'pluto', 'northnode', 'southnode'].forEach(transitKey => {
      NATAL_ASPECT_PLANET_ORDER.forEach(natalKey => {
        const asp = findAspect(allTransitPositions[transitKey], natalChart[natalKey].lon);
        if (asp) {
          const entry = { transitKey, natalKey, ...asp };
          if (natalPointHouses) entry.natalHouse = natalPointHouses[natalKey];
          found.push(entry);
        }
      });
    });
    const scored = found.map(a => {
      const raw = scoreTransitAspect(a);
      const weightedScore = a.natalHouse ? raw * houseAngularityMultiplier(a.natalHouse) : raw;
      return { ...a, weightedScore };
    });
    scored.sort((x, y) => y.weightedScore - x.weightedScore);
    const total = scored.reduce((s, a) => s + a.weightedScore, 0);
    const tier = annualTransitTier(scored);
    years.push({ year: yr, aspects: scored, score: total, tier, hasHouses: !!houses });
  }
  return { natalChart, years, houses };
}

// Monthly Deep Reading: blends that same year's outer-planet backdrop (spread evenly across its 12
// months) with a month-specific layer - the transiting Sun's own zodiac sign for that month (mid-month
// snapshot, exactly as compute3YearAstroMonthly's own honestly-scoped Sun-sign-transit method already
// does) checked against EVERY natal point's sign (not just the natal Sun), each weighted by how
// personally significant that natal point is to a "how does this month feel" reading (Sun/Moon weighted
// highest, outer planets lowest, since a natal outer-planet placement is a generational, not personal,
// signature).
const NATAL_PLANET_MONTHLY_WEIGHT = { sun: 1.5, moon: 1.5, mercury: 1.0, venus: 1.0, mars: 1.0, jupiter: 0.5, saturn: 0.5, uranus: 0.3, neptune: 0.3, pluto: 0.3, northnode: 0.6, southnode: 0.6 };
function computeMonthlyDeepReading(p, monthsCount) {
  monthsCount = monthsCount || 24;
  const natalChart = computeFullNatalChart(p.bazi.birthMomentUTC);
  const houses = p.houses || null;
  // Same house-activation technique as computeAnnualDeepReading above, applied here to each month's
  // natal-point highlights: which house that natal point sits in (an honest "unavailable" - not a
  // guessed default - when the profile has no birth latitude on file) and the same angular/succedent/
  // cadent weighting convention.
  const natalPointHouses = houses ? computeNatalPointHouses(natalChart, houses) : null;
  const annual = computeAnnualDeepReading(p, Math.ceil(monthsCount / 12) + 1);
  const now = new Date();
  const startYear = now.getFullYear(), startMonth = now.getMonth() + 1;
  const months = [];
  for (let i = 0; i < monthsCount; i++) {
    const totalIdx = (startMonth - 1) + i;
    const year = startYear + Math.floor(totalIdx / 12);
    const month = (totalIdx % 12) + 1;
    const yearData = annual.years.find(y => y.year === year) || annual.years[annual.years.length - 1];
    const backdropScore = yearData.score / 12;
    const transitSign = getAstrologySign(month, 15);
    const transitKey = transitSign.en;
    let monthlyScore = 0, weightSum = 0;
    const highlights = [];
    NATAL_ASPECT_PLANET_ORDER.forEach(natalKey => {
      const natalSignKey = natalChart[natalKey].sign.en;
      const weight = NATAL_PLANET_MONTHLY_WEIGHT[natalKey] || 0.5;
      const scoredRel = scoreAstroMonth(natalSignKey, transitKey);
      const natalHouse = natalPointHouses ? natalPointHouses[natalKey] : null;
      const s = scoredRel.score * weight * (natalHouse ? houseAngularityMultiplier(natalHouse) : 1);
      monthlyScore += s;
      weightSum += weight * (natalHouse ? houseAngularityMultiplier(natalHouse) : 1);
      if (Math.abs(s) >= weight * 1.4) highlights.push({ natalKey, score: s, aspect: scoredRel.aspect, sameSign: scoredRel.sameSign, natalHouse });
    });
    highlights.sort((a, b) => Math.abs(b.score) - Math.abs(a.score));
    // Weighted average over the natal points, so the month stays on the aspect-point scale the rating cut-offs use
    // (a plain sum over 12 points put almost every month at one extreme or the other).
    monthlyScore /= weightSum;
    const total = backdropScore + monthlyScore;
    const tier = classifyWestern5Tier(total);
    // The factor named for a month is the strongest one that points the same way as its rating.
    const lean = tier.en === 'Neutral' ? 0 : Math.sign(total);
    if (lean) highlights.sort((a, b) => (Math.sign(b.score) === lean) - (Math.sign(a.score) === lean));
    if (lean && highlights.length && Math.sign(highlights[0].score) !== lean) highlights.length = 0;
    months.push({ year, month, transitSign, transitKey, backdropScore, monthlyScore, score: total, tier, topYearAspects: yearData.aspects.slice(0, 2), highlights: highlights.slice(0, 3), hasHouses: !!houses });
  }
  let best = months[0], worst = months[0];
  months.forEach(m => { if (m.score > best.score) best = m; if (m.score < worst.score) worst = m; });
  return { natalChart, months, best, worst, houses };
}

// ============================================================
// Current Flying Star period and star timeliness (玄空飞星 当运／生气／进气／退气)
// ============================================================
// Twenty-year periods of the San Yuan cycle, changing at Li Chun: Period 9 runs from Li Chun 2024 to Li Chun 2044.
function computeCurrentFlyingStarPeriod(date) {
  const y = date.getUTCFullYear();
  return computeFlyingStarPeriod(date.getTime() < jieMoment(y, 2).getTime() ? y - 1 : y);
}
// Convention used: the period star is prosperous (旺), the next is growing (生气), the one after is approaching
// (进气) and the previous one is retreating (退气). Schools differ on the finer grades of the other stars.
function flyingStarTimeliness(star, period) {
  const offset = mod(star - period, 9);
  if (offset === 0) return { key: 'wang', en: `the prosperous (旺) star of Period ${period}`, zh: `${period}运当旺之星` };
  if (offset === 1) return { key: 'sheng', en: `the growing (生气) star of Period ${period}`, zh: `${period}运生气星` };
  if (offset === 2) return { key: 'jin', en: `an approaching (进气) star in Period ${period}`, zh: `${period}运进气星` };
  if (offset === 8) return { key: 'tui', en: `a retreating (退气) star in Period ${period}`, zh: `${period}运退气星` };
  return null;
}

// ============================================================
// NaYin (纳音) of a Stem-Branch pair: the standard 60 Jiazi table, two pairs to each name.
// ============================================================
const NAYIN_NAMES = ['海中金','炉中火','大林木','路旁土','剑锋金','山头火','涧下水','城头土','白蜡金','杨柳木','泉中水','屋上土','霹雳火','松柏木','长流水',
  '沙中金','山下火','平地木','壁上土','金箔金','覆灯火','天河水','大驿土','钗钏金','桑柘木','大溪水','沙中土','天上火','石榴木','大海水'];
const NAYIN_NAMES_EN = ['Sea Metal','Furnace Fire','Great Forest Wood','Roadside Earth','Sword-Edge Metal','Mountain-Top Fire','Stream Water','City-Wall Earth','White Wax Metal','Willow Wood',
  'Spring Water','Roof Earth','Thunderbolt Fire','Pine and Cypress Wood','Long River Water','Metal in Sand','Foot-of-Mountain Fire','Plain Wood','Wall Earth','Gold-Foil Metal',
  'Lamp Fire','Sky River Water','Great Post-Road Earth','Hairpin Metal','Mulberry Wood','Great Stream Water','Earth in Sand','Heavenly Fire','Pomegranate Wood','Great Sea Water'];
function getNaYin(stemIdx, branchIdx) {
  const i = Math.floor(mod(6 * stemIdx - 5 * branchIdx, 60) / 2);
  return { zh: NAYIN_NAMES[i], en: NAYIN_NAMES_EN[i] };
}

// The eight visible characters of the chart counted by element (0 Wood, 1 Fire, 2 Earth, 3 Metal, 4 Water).
// Hidden stems are not counted here; they are shown pillar by pillar in the chart itself.
const BRANCH_MAIN_ELEMENT = [4,2,0,0,2,1,1,2,3,3,2,4]; // Zi..Hai
function countBaziElements(bazi) {
  const counts = [0, 0, 0, 0, 0];
  [bazi.yearStemIdx, bazi.monthStemIdx, bazi.dayStemIdx, bazi.hourStemIdx].forEach(s => { counts[Math.floor(s / 2)]++; });
  [bazi.yearBranchIdx, bazi.monthBranchIdx, bazi.dayBranchIdx, bazi.hourBranchIdx].forEach(b => { counts[BRANCH_MAIN_ELEMENT[b]]++; });
  return counts;
}

// The hour pillar and bone weight as they would be read from the clock, returned only when the clock hour falls
// in a different two-hour block from the true solar hour the chart uses. null when they agree.
function computeClockHourAlternative(birthdate, birthtime, bazi, boneWeight) {
  if (!birthdate || !birthtime) return null;
  const [y, m, d] = birthdate.split('-').map(Number);
  const hh = Number(birthtime.split(':')[0]);
  const branchIdx = getShiChenIndex(hh);
  if (branchIdx === bazi.hourBranchIdx) return null;
  const dayStemIdx = mod(Math.floor(Date.UTC(y, m - 1, d) / 86400000) + 17, 10);
  const hourW = BONE_HOUR_WEIGHTS[SHI_CHEN_NAMES[branchIdx]];
  return { stemIdx: mod((dayStemIdx + (hh === 23 ? 1 : 0)) * 2 + branchIdx, 10), branchIdx, hourW,
    boneTotal: (Math.round(boneWeight.total * 10) - Math.round(boneWeight.hourW * 10) + Math.round(hourW * 10)) / 10 };
}

// The eight guardian Bodhisattvas and Buddha by birth animal (八大本命佛), a widely kept folk Buddhist custom.
const ZODIAC_GUARDIANS = (() => {
  const g = {
    guanyin: { zh: '千手观音菩萨', en: 'Thousand-Armed Guanyin (Avalokiteshvara)', theme: ['compassion and protection through difficulty', '慈悲护佑、化解困厄'] },
    akasagarbha: { zh: '虚空藏菩萨', en: 'Akasagarbha Bodhisattva', theme: ['wisdom, patience and abundance', '智慧、耐心与福德'] },
    manjushri: { zh: '文殊菩萨', en: 'Manjushri Bodhisattva', theme: ['wisdom and clear learning', '智慧与学业清明'] },
    samantabhadra: { zh: '普贤菩萨', en: 'Samantabhadra Bodhisattva', theme: ['practice, perseverance and putting good intentions into action', '行愿、毅力、知行合一'] },
    mahasthamaprapta: { zh: '大势至菩萨', en: 'Mahasthamaprapta Bodhisattva', theme: ['strength of mind and direction', '心力与方向'] },
    vairocana: { zh: '大日如来', en: 'Vairocana Buddha', theme: ['clarity and light', '光明与清明'] },
    acala: { zh: '不动明王', en: 'Acala, the Immovable Wisdom King', theme: ['steadfastness against distraction', '坚定不移、降伏干扰'] },
    amitabha: { zh: '阿弥陀佛', en: 'Amitabha Buddha', theme: ['peace of mind and good fortune', '安乐与福报'] },
  };
  return [g.guanyin, g.akasagarbha, g.akasagarbha, g.manjushri, g.samantabhadra, g.samantabhadra, g.mahasthamaprapta, g.vairocana, g.vairocana, g.acala, g.amitabha, g.amitabha];
})();

// Ba Zhai house group (宅卦). A house is named by the trigram it SITS on, opposite the way its main door faces;
// sitting N/E/SE/S is an East-group house (东四宅), SW/NW/W/NE a West-group house (西四宅), matched to the person's Kua.
const OPPOSITE_DIRECTION = { North:'South', South:'North', East:'West', West:'East', Northeast:'Southwest', Southwest:'Northeast', Southeast:'Northwest', Northwest:'Southeast' };
const SITTING_HOUSE = { North:['坎','Kan'], Northeast:['艮','Gen'], East:['震','Zhen'], Southeast:['巽','Xun'], South:['离','Li'], Southwest:['坤','Kun'], West:['兑','Dui'], Northwest:['乾','Qian'] };
const EAST_GROUP_DIRECTIONS = ['North','East','Southeast','South'];
function computeHouseMatch(kuaNum, facing) {
  if (!BAZHAI_STARS[kuaNum] || !OPPOSITE_DIRECTION[facing]) return null;
  const sitting = OPPOSITE_DIRECTION[facing];
  const personEast = [1, 3, 4, 9].includes(kuaNum), houseEast = EAST_GROUP_DIRECTIONS.includes(sitting);
  const byStar = Object.entries(BAZHAI_STARS[kuaNum]).map(([direction, star]) => ({ direction, star }));
  const order = ['Sheng Qi','Tian Yi','Yan Nian','Fu Wei','Huo Hai','Liu Sha','Wu Gui','Jue Ming'];
  byStar.sort((a, b) => order.indexOf(a.star) - order.indexOf(b.star));
  return {
    sitting, houseTrigram: SITTING_HOUSE[sitting], personEast, houseEast, match: personEast === houseEast,
    good: byStar.slice(0, 4), bad: byStar.slice(4),
    recommendedFacings: Object.keys(OPPOSITE_DIRECTION).filter(f => EAST_GROUP_DIRECTIONS.includes(OPPOSITE_DIRECTION[f]) === personEast),
  };
}
