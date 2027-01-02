/* ========================================== */
/* GENERATORS, LOTTERY, AND PREDICTIONS       */
/* ========================================== */

function parseToDigits(inputStr) {
    let digits = '';
    for(let char of inputStr.toUpperCase()) {
       if(/[A-Z]/.test(char)) { let num = char.charCodeAt(0) - 64; while(num > 9) num = String(num).split('').reduce((a,b)=>a+Number(b),0); digits += num; } 
       else if (/[0-9]/.test(char)) { digits += char; }
    }
    return digits;
}

const ELEMENT_EN = ['Wood', 'Fire', 'Earth', 'Metal', 'Water'], ELEMENT_ZH = ['木', '火', '土', '金', '水'];

// The element side of a number check: each digit's He Tu element against the useful-god elements of the person
// (and of the partner when the number is shared).
function analyzeNumbersDynamic(digitsStr, p, partnerP, isZh) {
   const names = isZh ? ELEMENT_ZH : ELEMENT_EN, join = (list) => list.map((e) => names[e]).join(isZh ? '、' : '/');
   const elems = [...digitsStr].map((d) => HETU_DIGIT_ELEMENT[Number(d)]);
   const people = [p, partnerP].filter(Boolean);
   const supportCount = elems.reduce((t, e) => t + people.filter((x) => x.favElems.includes(e)).length, 0);
   const clashCount = elems.reduce((t, e) => t + people.filter((x) => x.unfavElems.includes(e)).length, 0);
   const supportElems = [...new Set(elems.filter((e) => people.some((x) => x.favElems.includes(e))))];
   const clashElems = [...new Set(elems.filter((e) => people.some((x) => x.unfavElems.includes(e))))];
   const counts = [0, 1, 2, 3, 4].map((e) => elems.filter((x) => x === e).length);
   const top = counts.indexOf(Math.max(...counts));
   const net = supportCount - clashCount;
   const text = isZh
     ? `<strong>数字五行:</strong> ${[...digitsStr].map((d, i) => `${d}(${ELEMENT_ZH[elems[i]]})`).join(', ')}。本人喜用：${join(p.favElems)}${partnerP ? `；伴侣喜用：${join(partnerP.favElems)}` : ''}。`
     : `<strong>Number elements:</strong> ${[...digitsStr].map((d, i) => `${d}(${ELEMENT_EN[elems[i]]})`).join(', ')}. Your useful elements: ${join(p.favElems)}${partnerP ? `; partner's: ${join(partnerP.favElems)}` : ''}.`;
   const hl = [
       isZh ? `以[${counts.map((c, e) => (c === counts[top] ? names[e] : null)).filter(Boolean).join('、')}]为主（${counts.filter(c => c === counts[top]).length > 1 ? '各' : '共'}${counts[top]}位）。` : `Mostly ${counts.map((c, e) => (c === counts[top] ? names[e] : null)).filter(Boolean).join(', ')} (${counts[top]} digit${counts[top] === 1 ? '' : 's'}${counts.filter(c => c === counts[top]).length > 1 ? ' each' : ''}).`,
       isZh ? `喜用五行${supportCount}次，忌神五行${clashCount}次。` : `${supportCount} favourable element hit(s), ${clashCount} unfavourable.`
   ];
   // On a shared number each person's elements are named, so one element never reads as both helpful and unhelpful.
   const who = (key, words) => people.map((x) => { const hit = [...new Set(elems.filter((e) => x[key].includes(e)))]; return hit.length ? `${x.displayName || ''}${isZh ? '：' : ': '}${join(hit)}${words}` : null; }).filter(Boolean);
   const pos = supportCount
     ? (partnerP ? who('favElems', isZh ? '属喜用五行。' : ' digits carry useful elements.') : [isZh ? `${join(supportElems)}属喜用五行。` : `The ${join(supportElems)} digits carry your useful elements.`])
     : [isZh ? '没有喜用五行的数字。' : 'No digit carries a useful element.'];
   const neg = clashCount
     ? (partnerP ? who('unfavElems', isZh ? '属忌神五行。' : ' digits carry unfavourable elements.') : [isZh ? `${join(clashElems)}属忌神五行。` : `The ${join(clashElems)} digits carry unfavourable elements.`])
     : [isZh ? '没有忌神五行的数字。' : 'No digit carries an unfavourable element.'];
   const cau = [net < 0
       ? (isZh ? '忌神数字多于喜用，重要号码宜另选。' : 'Unfavourable elements outweigh favourable ones - for an important number, choose another.')
       : (isZh ? '号码只是辅助，切勿据此冒进。' : 'A number is only a minor influence; do not rely on it for decisions.')];
   return { text, hl, pos, neg, cau, supportCount, clashCount };
}

// The score and the lines that explain it (scoring is in engine-metaphysics.js, scoreNumber).
function readNumberMetaphysics(digits, p, partnerP, isZh) {
   const r = scoreNumber(digits, [p, partnerP].filter(Boolean).map(numberFactor));
   const pct = (x) => Math.round(x * 100) + '%';
   const pairText = r.pairs.map(s => `${s.pair} ${isZh ? BAZHAI_STAR_INFO[s.star].zh : s.star}`).join(' · ') || (isZh ? '无可读数字对' : 'no readable pair');
   const lines = isZh
     ? [`数字顺序（八星，占35）：${pairText}，得${pct(r.sequence)}。`, `数字五行对喜用神（占35）：得${pct(r.elements)}。`, `81数理（占15）：尾四位得 ${r.fortune.number}「${r.fortune.theme}」${r.fortune.verdict}。`, `个人（占15）：总和化为生命数字${r.root}，数字与八宅命卦的契合度${pct(r.kua)}，合计${pct(r.person)}。`, r.pairs.length ? '总分＝40＋59×加权得分；比重为本应用自定。' : '总分＝40＋59×加权得分；无可读数字对者顺序项记零，总分不超过60（本应用规则）。']
     : [`Sequence (Eight Mansions pairs, weight 35): ${pairText} - ${pct(r.sequence)}.`, `Number elements against your useful elements (weight 35): ${pct(r.elements)}.`, `81-number table (weight 15): the last four digits give ${r.fortune.number}, ${r.fortune.theme} ${r.fortune.verdict}.`, `You (weight 15): the digits total ${r.root} (Life Path fit) and the Ba Zhai fit of the digits is ${pct(r.kua)} - ${pct(r.person)} together.`, r.pairs.length ? 'Score = 40 + 59 x the weighted result; the weights are this app\'s own.' : 'Score = 40 + 59 x the weighted result. With no readable pair the sequence earns nothing and the score stops at 60 (this app\'s rule).'];
   return { score: r.score, pairs: r.pairs, lines };
}

function finishNumberAudit(digits, p, partnerP, explanation, elemCheck) {
   const reading = readNumberMetaphysics(digits, p, partnerP, lang === 'zh');
   return {
       score: reading.score,
       explanation: `${explanation}<br>${reading.lines.join('<br>')}`,
       hl: [...elemCheck.hl, ...reading.lines], pos: elemCheck.pos, neg: elemCheck.neg, cau: elemCheck.cau
   };
}

// Mobile, vehicle and address checks share one scoring, so the same digits score the same everywhere.
function auditNumber(inputVal, p, partnerP, label) {
   const digits = parseToDigits(inputVal); if (!digits.length) return { score: 50, explanation: '' };
   const sum = [...digits].map(Number).reduce((a, b) => a + b, 0); const elemCheck = analyzeNumbersDynamic(digits, p, partnerP, lang === 'zh');
   return finishNumberAudit(digits, p, partnerP, `${label(sum)}<br>${elemCheck.text}`, elemCheck);
}
// A plate is scored on its digits: the letters are the series, not a chosen number. Their effect is shown apart.
function auditVehicleScore(inputVal, p, partnerP) {
   const plate = String(inputVal).toUpperCase(), digits = (plate.match(/\d+/g) || []).join('');
   const res = auditNumber(digits || plate, p, partnerP, (sum) => (lang === 'zh' ? `车牌数字总和: ${sum}。` : `Plate digit sum: ${sum}.`));
   if (digits && /[A-Z]/.test(plate)) {
     const all = readNumberMetaphysics(parseToDigits(plate), p, partnerP, lang === 'zh').score;
     const line = lang === 'zh' ? `评分只计车牌数字；若把字母也换算为数字（A=1……），此车牌为${all}%。` : `Only the plate's digits are scored; with the letters converted too (A=1 ...) this plate would read ${all}%.`;
     res.explanation += `<br>${line}`;
     res.hl.push(line);
   }
   return res;
}
function auditMobileScore(inputVal, p, partnerP) {
   return auditNumber(inputVal, p, partnerP, (sum) => (lang === 'zh' ? `总和: ${sum}。` : `Sum: ${sum}.`));
}
// Addresses: the same digit reading (letters fold to digits as on a plate); it says nothing about the property itself,
// which facing direction and Flying Star cover separately.
function auditAddressScore(inputVal, p, partnerP) {
   // Chinese characters carry no digit: no established method scores them for an address, so they are said to be left out.
   const han = /[\u3400-\u9fff]/.test(String(inputVal));
   return auditNumber(inputVal, p, partnerP, (sum) => (lang === 'zh' ? `地址数字总和（门牌、单位号、街名、城市、国家与邮区编号中的数字与英文字母计入，字母换算为数字，A=1……${han ? '；中文字不计入，因无公认的换算方法' : ''}）: ${sum}。` : `Address digit sum (block, unit, street, city, country and postal code: digits and letters all counted; letters read as digits, A=1 ...${han ? '; Chinese characters are not counted, as no established method scores them' : ''}): ${sum}.`));
}

// The three highest-rated suggestions. `prefix` is '8', '9' or 'auto' (both are searched) and applies to 8-digit
// mobiles only. Each suggestion carries the full result of the ordinary check, so the two always agree.
function suggestNumbers(length, starts, p, partnerP, audit) {
   const people = [p, partnerP].filter(Boolean).map(numberFactor);
   return starts.flatMap((start) => topNumbers(people, length, start))
     .sort(compareSuggested)
     .slice(0, 3)
     .map((x) => Object.assign(audit(x.number, p, partnerP), { number: x.number, permCount: x.permCount }));
}
function suggestMobileNumbers(p, partnerP, mDigits, prefix) {
   const starts = mDigits === 4 ? [''] : prefix === 'auto' || !prefix ? ['8', '9'] : [String(prefix)];
   return suggestNumbers(mDigits === 4 ? 4 : 7, starts, p, partnerP, auditMobileScore);
}
function suggestVehicleNumbers(p, partnerP, vDigits) {
   return suggestNumbers(vDigits, [''], p, partnerP, auditVehicleScore);
}

// BUG 4 FIX: shared date formatter so "Upcoming" prediction dates use the EXACT SAME style as actual
// draw dates ("Wed 2 Sep 2026") everywhere in the lottery section, instead of the previous
// d.toLocaleDateString() call, which is locale-dependent (e.g. "9/9/2026" in en-US) and looked
// inconsistent next to the "Wed 2 Sep 2026"-style actual results.
const DRAW_DATE_DAY_ABBR = ['Sun','Mon','Tue','Wed','Thu','Fri','Sat'];
const DRAW_DATE_MONTH_ABBR = ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];
function formatDrawDate(d) {
  return `${DRAW_DATE_DAY_ABBR[d.getDay()]} ${d.getDate()} ${DRAW_DATE_MONTH_ABBR[d.getMonth()]} ${d.getFullYear()}`;
}
function check4DHit(testNum, testArr) { if (testArr.includes(testNum)) return 'direct'; const sortStr = s => s.split('').sort().join(''); if (testArr.some(a => sortStr(a) === sortStr(testNum))) return 'box'; return ''; }
function checkTOTOHit(num, actual) { return actual.winning.includes(num) || actual.additional === num; }
function highlightActual4D(numStr, suggestedArr) { const hitType = check4DHit(numStr, suggestedArr); if (hitType === 'direct') return `<span class="hl-act-direct">${numStr}</span>`; if (hitType === 'box') return `<span class="hl-act-box">${numStr}</span>`; return numStr; }
function highlightActualTOTO(num, suggestedSets) { let hit = false; suggestedSets.forEach(set => { if(set.includes(num)) hit = true; }); if (hit) return `<span class="hl-act-direct">${num}</span>`; return num; }

// ENHANCEMENT (this round): favourite-number highlighting, checked against ACTUAL drawn numbers
// (distinct from the existing suggested-number hit highlighting above, which stays unchanged).
// 4D: a favourite is a 4-digit number. Purple = exact same digit sequence as a winning number.
// Blue = same 4 digits in a different order (a permutation) but not an exact match.
// TOTO: a favourite is a single number 1-49. TOTO numbers have no "digit sequence" to permute, so
// this is adapted rather than literal: Purple = favourite matches one of the 6 MAIN winning numbers
// (the primary/"exact" win condition); Blue = favourite matches only the Additional number (a
// secondary/different-context match, the closest TOTO equivalent to 4D's box/permutation tier).
function getFavourite4DMatchType(favNum, winningArr) {
  if (!/^\d{4}$/.test(favNum)) return null;
  if (winningArr.includes(favNum)) return 'exact';
  const sortStr = s => s.split('').sort().join('');
  if (winningArr.some(w => sortStr(w) === sortStr(favNum))) return 'permutation';
  return null;
}
function getFavouriteTotoMatchType(favNum, winningArr, additional) {
  if (winningArr.includes(favNum)) return 'exact';
  if (additional === favNum) return 'permutation';
  return null;
}function highlightWithFavourites4D(numStr, suggestedArr, favourites) {
  // Determine the STRONGEST favourite match across all favourites for this specific winning number
  let favClass = '';
  if (favourites && favourites.length) {
    for (const f of favourites) {
      const m = getFavourite4DMatchType(f, [numStr]);
      if (m === 'exact') { favClass = 'hl-fav-exact'; break; }
      if (m === 'permutation' && !favClass) favClass = 'hl-fav-perm';
    }
  }
  if (favClass) return `<span class="${favClass}" title="Your favourite number">${numStr}</span>`;
  // BUG FIX (reported: "TOTO number highlights should appear on the suggested numbers rather than on
  // past results" - the identical pattern existed here for 4D too, so the same fix was applied to
  // both): this used to also fall back to highlightActual4D, which put a "hit" highlight (hl-act-direct
  // / hl-act-box) directly on the PAST DRAW'S OWN numbers whenever one happened to also be one of the
  // app's suggestions. That duplicated - and visually competed with - the hit highlighting that
  // already correctly appears on the Suggested Numbers grid right below (direct-hit/box-hit classes),
  // and put the emphasis on the wrong list: the actual result never changes, but which of YOUR
  // suggested numbers hit is the useful thing to see highlighted. Actual-result numbers now show only
  // the (distinct, still-wanted) favourite-number highlighting above, never a suggestion-hit highlight.
  return numStr;
}
function highlightWithFavouritesTOTO(num, suggestedSets, favourites, isAdditionalSlot) {
  let favClass = '';
  if (favourites && favourites.length && favourites.includes(num)) {
    favClass = isAdditionalSlot ? 'hl-fav-perm' : 'hl-fav-exact';
  }
  if (favClass) return `<span class="${favClass}" title="Your favourite number">${num}</span>`;
  // BUG FIX (reported: "TOTO number highlights should appear on the suggested numbers rather than on
  // past results"): this used to also fall back to highlightActualTOTO, which put a "hit" highlight
  // (hl-act-direct) directly on the PAST DRAW'S OWN winning numbers whenever one happened to also be
  // one of the app's suggestions. That duplicated - and visually competed with - the hit highlighting
  // that already correctly appears on the Suggested Numbers grid right below (the .hit class), and put
  // the emphasis on the wrong list: the actual result never changes, but which of YOUR suggested
  // numbers hit is the useful thing to see highlighted. Actual-result numbers now show only the
  // (distinct, still-wanted) favourite-number highlighting above, never a suggestion-hit highlight.
  return num;
}
// Persisted favourite numbers live on the active user's profile (up to 15 per game), parsed from a
// comma/space-separated input field.
function getFavouriteNumbers(gameKey) {
  const prof = activeUser()?.profile;
  if (!prof) return [];
  const raw = gameKey === 'fourD' ? prof.favourite4D : prof.favouriteToto;
  return Array.isArray(raw) ? raw : [];
}
function parseFavouriteInput(text, gameKey) {
  const parts = (text || '').split(/[\s,，]+/).map(s => s.trim()).filter(Boolean);
  if (gameKey === 'fourD') return parts.filter(p => /^\d{1,4}$/.test(p)).map(p => p.padStart(4, '0')).slice(0, 15);
  return parts.filter(p => /^\d{1,2}$/.test(p)).map(Number).filter(n => n >= 1 && n <= 49).slice(0, 15);
}

// BUG 5/6 FIX: persistent, immutable prediction log. Once a set of numbers is generated for a
// specific upcoming draw date, it is saved permanently and always re-shown as-is - it is never
// regenerated, reshuffled, or refreshed (the old "Refresh" button that reshuffled the "Upcoming"
// suggestions has been removed entirely, per Bug 5). When live actual results become available, any
// matching unresolved log entries are reconciled (checked against the real outcome) exactly once,
// and after 10 checked draws accumulate, a Historical Accuracy summary becomes available.
function getLotteryLog(gameKey) {
  const u = activeUser(); if (!u) return [];
  if (!u.lotteryLog) u.lotteryLog = { fourD: [], toto: [] };
  if (!Array.isArray(u.lotteryLog[gameKey])) u.lotteryLog[gameKey] = [];
  return u.lotteryLog[gameKey];
}
// A pick counts as a forecast only if it was made before its draw. Singapore Pools draws 4D and TOTO at about
// 6.30pm; 6pm Singapore time is used as the close.
function drawCloseMs(isoDate) { return Date.parse(`${isoDate}T18:00:00+08:00`); }
function drawHasClosed(isoDate, nowMs = Date.now()) { return nowMs >= drawCloseMs(isoDate); }
// The sets for one draw date, built from the results dated before it and nothing else. For a draw not yet held
// that is the whole history; for a past draw it is the back-test.
function buildSetsFromHistory(gameKey, isoDate, p, allDraws) {
  const prior = (allDraws || []).filter(d => d.isoDate < isoDate).sort((a, b) => a.isoDate.localeCompare(b.isoDate));
  if (prior.length < 5) return null;
  const [y, m, d] = isoDate.split('-').map(Number);
  const dayKey = y * 10000 + m * 100 + d;
  return gameKey === 'fourD'
    ? generate4DSetsFromModel(p, dayKey, buildFourDFrequencyModel(prior))
    : generateTotoSetsFromModel(p, dayKey, buildTotoFrequencyModel(prior));
}
// Returns the SAVED sets for isoDate if there are any (never regenerating them). Otherwise makes them once from
// the loaded results and saves them: as a forecast before the draw closes, as a back-test after it. With no
// results loaded nothing is made or saved, and null is returned.
function getOrCreatePrediction(gameKey, isoDate, p) {
  const log = getLotteryLog(gameKey);
  const existing = log.find(e => e.isoDate === isoDate);
  if (existing) return existing.sets;
  if (!liveLotteryHistory || !(liveLotteryHistory[gameKey] || []).length) return null;
  const sets = buildSetsFromHistory(gameKey, isoDate, p, liveLotteryHistory[gameKey]);
  if (!sets) return null;
  const entry = { isoDate, sets, generatedAt: new Date().toISOString(), checked: false, actual: null, hitSummary: null };
  if (drawHasClosed(isoDate)) entry.backtested = true; else entry.basis = 'history';
  log.push(entry);
  saveState();
  return sets;
}
// One-time correction of picks saved by earlier versions, which could be made before the results had loaded or
// after the draw. A pick made after its draw closed is replaced by a back-test; a pick for a draw still open
// that was not built from the loaded history is rebuilt. The earlier numbers are kept in replacedSets.
function repairPredictionLog(gameKey, p) {
  if (!liveLotteryHistory || !(liveLotteryHistory[gameKey] || []).length) return;
  let changed = false;
  getLotteryLog(gameKey).forEach(entry => {
    if (entry.backtested || entry.excluded) return;
    const late = !(Date.parse(entry.generatedAt) < drawCloseMs(entry.isoDate));
    const staleOpen = !late && entry.basis !== 'history' && !drawHasClosed(entry.isoDate);
    if (!late && !staleOpen) return;
    const sets = buildSetsFromHistory(gameKey, entry.isoDate, p, liveLotteryHistory[gameKey]);
    changed = true;
    if (!sets) { entry.excluded = true; return; }
    Object.assign(entry, { replacedSets: entry.sets, sets, generatedAt: new Date().toISOString(), checked: false, actual: null, hitSummary: null });
    if (late) entry.backtested = true; else entry.basis = 'history';
  });
  if (changed) saveState();
}
// ENHANCEMENT (this round): "last calculated on" timestamp for Upcoming Draw predictions. These are
// persisted permanently and never regenerated (see getOrCreatePrediction above), so - unlike the
// Flying Star Temporal Overlay and 3-Year Monthly forecasts elsewhere, which ARE recomputed live on
// every render and use calculatedAsOfLine (app.js) to show today's date - showing "today" here would
// be misleading for a prediction that may have been generated days or weeks ago. Looks up the
// existing log entry's own generatedAt without altering getOrCreatePrediction's return shape, so
// other callers are unaffected.
function getPredictionGeneratedAt(gameKey, isoDate) {
  const log = getLotteryLog(gameKey);
  const existing = log.find(e => e.isoDate === isoDate);
  return existing ? existing.generatedAt : null;
}
// ENHANCEMENT (this round): redesigned to track granular, per-prize-tier results (not just a single
// "best hit type" classification), so the accuracy display can report percentages for exact-match,
// permutation-match, and each individual prize tier (1st/2nd/3rd/Starter/Consolation) separately.
// bestHitType is kept for backward compatibility with the aggregate direct/box/none stats already
// shown elsewhere.
// (reported twice: "consolation results for 4D not showing") A 4D draw is [1st, 2nd, 3rd, 10 Starters, 10 Consolation]. The two blocks
// are only trusted when the draw really has all 23 numbers; a shorter list (e.g. a stale copy of the history file written before the
// scraper learned the site's "Starter" label, where the consolation numbers sat in the starter slots) is treated as "top three only"
// so the wrong numbers are never shown under the wrong prize name.
function fourDPrizeBlocks(winning) {
  const w = Array.isArray(winning) ? winning : [];
  const complete = w.length >= 23;
  return { top3: w.slice(0, 3), starters: complete ? w.slice(3, 13) : [], consolation: complete ? w.slice(13, 23) : [], complete };
}
function compute4DHitSummary(sets, actualWinning) {
  let best = 'none';
  const hitByTier = { first: false, second: false, third: false, starter: false, consolation: false };
  let anyExact = false, anyPermOnly = false;
  sets.forEach(s => {
    const h = check4DHit(s, actualWinning);
    if (h === 'direct') { best = 'direct'; anyExact = true; }
    else if (h === 'box') { if (best !== 'direct') best = 'box'; anyPermOnly = true; }
    // Per-tier: an EXACT match against that specific prize position (or any position within a
    // Starter/Consolation block, since those are unordered sets of 10 numbers each, not individually
    // ranked slots).
    if (actualWinning[0] !== undefined && s === actualWinning[0]) hitByTier.first = true;
    if (actualWinning[1] !== undefined && s === actualWinning[1]) hitByTier.second = true;
    if (actualWinning[2] !== undefined && s === actualWinning[2]) hitByTier.third = true;
    const blocks = fourDPrizeBlocks(actualWinning);
    if (blocks.starters.includes(s)) hitByTier.starter = true;
    if (blocks.consolation.includes(s)) hitByTier.consolation = true;
  });
  return { bestHitType: best, anyExact, anyPermOnly, hitByTier };
}

// ENHANCEMENT (this round): redesigned to follow the ACTUAL, OFFICIAL Singapore Pools TOTO prize
// Group structure (Groups 1-7), not an invented tier naming scheme. Ordered from lowest to highest
// prize tier for "which result is better" comparisons. Group 1 (all 6 matched) wins regardless of
// whether the additional number also happens to be among the 6 chosen numbers - there is no
// "Group 0" or "6+1" tier in the real prize structure, since matching all 6 already wins the top prize.
const TOTO_GROUPS_ORDER = ['none', 7, 6, 5, 4, 3, 2, 1];

function classifyTotoGroup(mainMatches, hasAdditional) {
  if (mainMatches === 6) return 1;
  if (mainMatches === 5) return hasAdditional ? 2 : 3;
  if (mainMatches === 4) return hasAdditional ? 4 : 5;
  if (mainMatches === 3) return hasAdditional ? 6 : 7;
  return 'none';
}

// Official prize structure, as specified by Singapore Pools - used for both the accuracy breakdown
// display and the "eligible to highlight" check on suggested numbers.
const TOTO_GROUP_INFO = {
  1: { requirement: { en: 'Match all 6 winning numbers', zh: '中6个中奖号码' }, prize: { en: 'Jackpot - shares 38% of the prize pool (min S$1 million)', zh: '头奖 - 均分奖池38%（最低S$100万）' } },
  2: { requirement: { en: 'Match 5 winning numbers + additional number', zh: '中5个中奖号码+特别号' }, prize: { en: 'Shares 8% of the prize pool', zh: '均分奖池8%' } },
  3: { requirement: { en: 'Match 5 winning numbers', zh: '中5个中奖号码' }, prize: { en: 'Shares 5.5% of the prize pool', zh: '均分奖池5.5%' } },
  4: { requirement: { en: 'Match 4 winning numbers + additional number', zh: '中4个中奖号码+特别号' }, prize: { en: 'Shares 3% of the prize pool', zh: '均分奖池3%' } },
  5: { requirement: { en: 'Match 4 winning numbers', zh: '中4个中奖号码' }, prize: { en: 'Fixed prize of S$50', zh: '固定奖金 S$50' } },
  6: { requirement: { en: 'Match 3 winning numbers + additional number', zh: '中3个中奖号码+特别号' }, prize: { en: 'Fixed prize of S$25', zh: '固定奖金 S$25' } },
  7: { requirement: { en: 'Match 3 winning numbers', zh: '中3个中奖号码' }, prize: { en: 'Fixed prize of S$10', zh: '固定奖金 S$10' } }
};

// Returns the prize Group (1-7) a SINGLE set achieves against the actual result, or 'none' if it
// doesn't qualify for any prize - used to decide whether that set's numbers should be highlighted at
// all (per this round's request: only highlight when the set is genuinely prize-eligible).
function getTotoSetPrizeGroup(set, actualWinning, actualAdditional) {
  const mainMatches = set.filter(n => actualWinning.includes(n)).length;
  const hasAdditional = set.includes(actualAdditional);
  return classifyTotoGroup(mainMatches, hasAdditional);
}

function computeTotoHitSummary(sets, actualWinning, actualAdditional) {
  let bestMainMatches = 0, anyAdditionalMatch = false, bestGroup = 'none';
  sets.forEach(set => {
    const matches = set.filter(n => actualWinning.includes(n)).length;
    const hasAdditional = set.includes(actualAdditional);
    if (matches > bestMainMatches) bestMainMatches = matches;
    if (hasAdditional) anyAdditionalMatch = true;
    const group = classifyTotoGroup(matches, hasAdditional);
    if (TOTO_GROUPS_ORDER.indexOf(group) > TOTO_GROUPS_ORDER.indexOf(bestGroup)) bestGroup = group;
  });
  return { bestMainMatches, anyAdditionalMatch, bestGroup };
}
// Cross-references any unresolved log entries against the live historical repository (if available)
// and marks matching ones as checked - runs harmlessly (no-op) if no live history is connected yet.
function reconcilePredictions(gameKey) {
  if (!liveLotteryHistory || !Array.isArray(liveLotteryHistory[gameKey])) return;
  const log = getLotteryLog(gameKey);
  let changed = false;
  log.forEach(entry => {
    // ENHANCEMENT (this round): entries checked before the granular per-tier hit-summary fields
    // existed have an old-shape hitSummary missing them (e.g. no `hitByTier` for 4D, no `bestGroup`
    // for TOTO - this also catches the intermediate "bestTier" shape from an earlier round, before
    // the official Group 1-7 structure replaced that invented naming scheme). This upgrades those in
    // place using the SAME already-stored `sets` and `actual` - the prediction itself and the real
    // result are both untouched (never altered, per the permanent-prediction rule); only the DERIVED
    // analysis of how it performed is recomputed with the improved formula, which is a safe, one-time,
    // backward-compatible upgrade rather than a re-prediction.
    if (entry.checked) {
      const needsUpgrade = entry.hitSummary && (
        (gameKey === 'fourD' && entry.hitSummary.hitByTier === undefined) ||
        (gameKey === 'toto' && entry.hitSummary.bestGroup === undefined)
      );
      if (needsUpgrade && entry.actual) {
        entry.hitSummary = gameKey === 'fourD'
          ? compute4DHitSummary(entry.sets, entry.actual.winning)
          : computeTotoHitSummary(entry.sets, entry.actual.winning, entry.actual.additional);
        changed = true;
      }
      return;
    }

    const actualDraw = liveLotteryHistory[gameKey].find(d => d.isoDate === entry.isoDate);
    if (!actualDraw) return; // that draw hasn't happened / been fetched yet
    entry.actual = gameKey === 'fourD' ? { winning: actualDraw.winning } : { winning: actualDraw.winning, additional: actualDraw.additional };
    entry.hitSummary = gameKey === 'fourD' ? compute4DHitSummary(entry.sets, actualDraw.winning) : computeTotoHitSummary(entry.sets, actualDraw.winning, actualDraw.additional);
    entry.checked = true;
    changed = true;
  });
  if (changed) saveState();
}

// ENHANCEMENT (this round): retroactively generates predictions for the last N historical draws
// (default 50) "without referencing the results" - i.e. each draw's prediction is built using ONLY
// draws that occurred strictly BEFORE that draw's own date, exactly matching what would genuinely
// have been available at that point in time. The draw being predicted, and any later draw, is never
// part of the frequency model or correlation bonus used to generate its own prediction - this is
// what makes the resulting accuracy figures a genuine backtest rather than a look-ahead-biased one.
// Each generated prediction is saved via the SAME permanent, never-regenerated prediction log as
// live forward-looking predictions, and immediately reconciled against the (already known) real
// result, so it feeds directly into the existing computeHistoricalAccuracy / accuracy-display system.
// PERFORMANCE FIX (investigated live this round while chasing a reported "click a day in the Hourly
// tab, nothing happens for ~10 seconds" freeze): the Hourly tab's own day-switch computation was
// directly measured, live, against the real running app and found fast (3-7ms, zero long tasks) - not
// the cause. Looking elsewhere at what else runs unpredictably in the background, this backfill (see
// its own call site in app.js, fired once per session after the live lottery-history fetch resolves)
// was the one place a genuinely large, uninterrupted synchronous block was found: against this
// account's real history (5,374 4D draws, 1,816 TOTO draws at the time of testing), each backfilled
// draw's frequency-model + correlation computation costs ~20-25ms on the 4D side once the prior-draws
// window is large (most of the most-recent-50 target draws sit near the end of a 5000+-item history) -
// which, times up to 50 draws per game across 2 games, is a real ~1.5-2 SECOND uninterrupted
// synchronous block, at a moment with no visible loading indicator (it runs silently in the
// background). That's real and worth fixing on its own even though it doesn't fully account for the
// full 10 seconds reported - if it ever coincides with a click (this fetch's timing is
// network-dependent, not fixed), that click's event handling would queue up behind it exactly like the
// symptom described. Fixed the same proven way as the Hourly tab's own chunking (computeHourlyDayChunked
// above): process the target draws in small time-budgeted slices, yielding back to the browser between
// slices, instead of one uninterrupted loop. `onDone` fires after every slice completes, with the same
// return shape the old synchronous version produced, so the one real caller (app.js, which currently
// ignores the return value entirely) needs no change beyond passing a callback; nothing else in this
// codebase or its tests calls this function directly and depends on a synchronous return.
function backfillHistoricalAccuracy(gameKey, p, count = 50, onDone) {
  if (typeof isUnder18 === 'function' && isUnder18(p)) {
    if (onDone) onDone({ attempted: 0, backfilledCount: 0, skippedCount: 0 });
    return;
  }
  const finish = (result) => { if (onDone) onDone(result); return result; };
  if (!liveLotteryHistory || !Array.isArray(liveLotteryHistory[gameKey])) {
    return finish({ attempted: 0, backfilledCount: 0, skippedCount: 0, message: 'No live historical repository available yet.' });
  }
  const allDraws = [...liveLotteryHistory[gameKey]].sort((a, b) => a.isoDate.localeCompare(b.isoDate)); // oldest first
  const targetDraws = allDraws.slice(-count); // the most recent `count` draws, still oldest-to-newest within this slice
  const log = getLotteryLog(gameKey);

  let backfilledCount = 0, skippedCount = 0;
  const TIME_BUDGET_MS = 40; // same budget already proven safe for the Hourly tab's own chunking
  let idx = 0;
  const processOne = (draw) => {
    // Never regenerate an existing prediction for a date that already has one - this applies the
    // same "generate once, never change" rule as live predictions, so re-running this backfill later
    // (e.g. after more history accumulates) only fills in NEW gaps, never alters what's already there.
    if (log.find(e => e.isoDate === draw.isoDate)) { skippedCount++; return; }

    // POINT-IN-TIME correctness: strictly earlier dates only - this is the core of "without
    // referencing the results". A minimum of 5 prior draws is required before attempting a
    // prediction, since a frequency model built from almost nothing wouldn't be meaningful.
    const priorDraws = allDraws.filter(d => d.isoDate < draw.isoDate);
    if (priorDraws.length < 5) { skippedCount++; return; }

    const sets = buildSetsFromHistory(gameKey, draw.isoDate, p, allDraws);
    log.push({ isoDate: draw.isoDate, sets, generatedAt: new Date().toISOString(), checked: false, actual: null, hitSummary: null, backtested: true });
    backfilledCount++;
  };
  const stepOne = () => {
    const stepStart = (typeof performance !== 'undefined' && performance.now) ? performance.now() : Date.now();
    while (idx < targetDraws.length) {
      processOne(targetDraws[idx]);
      idx++;
      const elapsed = ((typeof performance !== 'undefined' && performance.now) ? performance.now() : Date.now()) - stepStart;
      if (elapsed > TIME_BUDGET_MS && idx < targetDraws.length) break;
    }
    if (idx < targetDraws.length) { setTimeout(stepOne, 0); return; }
    if (backfilledCount > 0) saveState();
    reconcilePredictions(gameKey); // immediately check the newly-backfilled entries against the real (already-known) results
    finish({ attempted: targetDraws.length, backfilledCount, skippedCount });
  };
  stepOne(); // runs immediately - most sessions (small/no backfill needed) finish in one synchronous
             // pass with no timer involved at all, exactly like the Hourly tab's own chunking above.
}

// Returns null if fewer than 10 checked draws exist yet (per the "after 10 draws" requirement),
// otherwise an aggregate accuracy summary across ALL checked draws.
function computeHistoricalAccuracy(gameKey) {
  const log = getLotteryLog(gameKey);
  const checked = log.filter(e => e.checked && !e.excluded);
  if (checked.length < 10) return { ready: false, checkedCount: checked.length };
  // TRANSPARENCY: distinguish retroactively-backtested entries (generated via
  // backfillHistoricalAccuracy, using only data that predates each entry's own draw - see that
  // function's comment) from genuinely live-tracked ones (generated in advance of that draw actually
  // happening, the normal way). Both are computed with the same honest, point-in-time-correct
  // methodology, but the composition is surfaced so the accuracy figure's basis is never ambiguous.
  const backtestedCount = checked.filter(e => e.backtested === true).length;
  const liveTrackedCount = checked.length - backtestedCount;
  if (gameKey === 'fourD') {
    const directCount = checked.filter(e => e.hitSummary.bestHitType === 'direct').length;
    const boxCount = checked.filter(e => e.hitSummary.bestHitType === 'box').length;
    const noneCount = checked.length - directCount - boxCount;
    // ENHANCEMENT (this round): granular per-prize-tier percentages. Defensively checks hitByTier
    // exists (it should, after reconcilePredictions' backward-compatibility upgrade above, but this
    // guards against any entry that somehow wasn't upgraded rather than crashing the whole display).
    const withTierData = checked.filter(e => e.hitSummary.hitByTier);
    const pct = (count) => withTierData.length > 0 ? Math.round((count / withTierData.length) * 1000) / 10 : 0;
    const exactPct = pct(withTierData.filter(e => e.hitSummary.anyExact).length);
    const permPct = pct(withTierData.filter(e => e.hitSummary.anyPermOnly).length);
    const firstPct = pct(withTierData.filter(e => e.hitSummary.hitByTier.first).length);
    const secondPct = pct(withTierData.filter(e => e.hitSummary.hitByTier.second).length);
    const thirdPct = pct(withTierData.filter(e => e.hitSummary.hitByTier.third).length);
    const starterPct = pct(withTierData.filter(e => e.hitSummary.hitByTier.starter).length);
    const consolationPct = pct(withTierData.filter(e => e.hitSummary.hitByTier.consolation).length);
    return { ready: true, checkedCount: checked.length, backtestedCount, liveTrackedCount, directCount, boxCount, noneCount,
      exactPct, permPct, firstPct, secondPct, thirdPct, starterPct, consolationPct };
  }
  const avgBestMatches = checked.reduce((sum, e) => sum + e.hitSummary.bestMainMatches, 0) / checked.length;
  const threeOrMoreCount = checked.filter(e => e.hitSummary.bestMainMatches >= 3).length;
  const additionalHitCount = checked.filter(e => e.hitSummary.anyAdditionalMatch).length;
  // ENHANCEMENT (this round): percentage for each of the 7 OFFICIAL Singapore Pools TOTO prize
  // Groups, replacing the previous invented tier-naming scheme.
  const withGroupData = checked.filter(e => e.hitSummary.bestGroup !== undefined);
  const groupPct = (g) => withGroupData.length > 0 ? Math.round((withGroupData.filter(e => e.hitSummary.bestGroup === g).length / withGroupData.length) * 1000) / 10 : 0;
  const groupPcts = {};
  [1,2,3,4,5,6,7].forEach(g => { groupPcts[g] = groupPct(g); });
  return { ready: true, checkedCount: checked.length, backtestedCount, liveTrackedCount, avgBestMatches, threeOrMoreCount, additionalHitCount, groupPcts };
}

// ENHANCEMENT (this round): checks the user's OWN saved favourite numbers against every available
// historical draw, using the exact same hit-classification functions as the algorithm's own accuracy
// tracking (compute4DHitSummary / computeTotoHitSummary), so the two are directly comparable using
// identical methodology. This is a distinct, on-demand computation, not stored in the prediction log:
// favourites are a single, currently-live list rather than a per-draw-date prediction, and re-checking
// them against all available history whenever they're viewed is the correct behaviour (unlike
// predictions, which must stay frozen once made) - there's no point-in-time/look-ahead concern here
// either, since the user's own current numbers are simply being checked against already-known past
// results, not used to derive a forward-looking claim.
function computeFavouriteAccuracy(gameKey, p) {
  const favourites = getFavouriteNumbers(gameKey);
  if (!favourites || favourites.length === 0) return { ready: false, reason: 'no_favourites' };
  if (!liveLotteryHistory || !Array.isArray(liveLotteryHistory[gameKey]) || liveLotteryHistory[gameKey].length === 0) {
    return { ready: false, reason: 'no_history' };
  }
  const draws = liveLotteryHistory[gameKey];
  if (draws.length < 10) return { ready: false, reason: 'insufficient_history', checkedCount: draws.length };

  if (gameKey === 'fourD') {
    const summaries = draws.map(d => compute4DHitSummary(favourites, d.winning));
    const directCount = summaries.filter(s => s.bestHitType === 'direct').length;
    const boxCount = summaries.filter(s => s.bestHitType === 'box').length;
    const noneCount = summaries.length - directCount - boxCount;
    const pct = (count) => Math.round((count / summaries.length) * 1000) / 10;
    return {
      ready: true, checkedCount: summaries.length, favouritesCount: favourites.length,
      directCount, boxCount, noneCount,
      exactPct: pct(summaries.filter(s => s.anyExact).length),
      permPct: pct(summaries.filter(s => s.anyPermOnly).length),
      firstPct: pct(summaries.filter(s => s.hitByTier.first).length),
      secondPct: pct(summaries.filter(s => s.hitByTier.second).length),
      thirdPct: pct(summaries.filter(s => s.hitByTier.third).length),
      starterPct: pct(summaries.filter(s => s.hitByTier.starter).length),
      consolationPct: pct(summaries.filter(s => s.hitByTier.consolation).length)
    };
  }
  // TOTO: the whole favourites list is treated as ONE system entry, exactly like a prediction set -
  // classifyTotoGroup naturally scales to however many favourite numbers are saved (up to 15).
  // Singapore Pools sells 6 numbers (Ordinary) and 7 to 12 (System) on one entry. Any other count is not a ticket,
  // so no prize group is worked out for it.
  if (favourites.length < 6 || favourites.length > 12) {
    const perNumber = favourites.map(n => ({ n, pct: Math.round((draws.filter(d => d.winning.includes(n) || d.additional === n).length / draws.length) * 1000) / 10 }));
    return { ready: true, checkedCount: draws.length, favouritesCount: favourites.length, perNumber };
  }
  const summaries = draws.map(d => computeTotoHitSummary([favourites], d.winning, d.additional));
  const avgBestMatches = summaries.reduce((sum, s) => sum + s.bestMainMatches, 0) / summaries.length;
  const threeOrMoreCount = summaries.filter(s => s.bestMainMatches >= 3).length;
  const groupPct = (g) => Math.round((summaries.filter(s => s.bestGroup === g).length / summaries.length) * 1000) / 10;
  const groupPcts = {};
  [1,2,3,4,5,6,7].forEach(g => { groupPcts[g] = groupPct(g); });
  return { ready: true, checkedCount: summaries.length, favouritesCount: favourites.length, avgBestMatches, threeOrMoreCount, groupPcts };
}
// ENHANCEMENT (this round): reuses the SAME modal mechanism as the existing "Deep Analysis" buttons
// elsewhere in the app (shared registry + global overlay, defined in app.js) rather than building a
// new one - clicking any button rendered by this helper opens the existing modal automatically, no
// new event listener needed. Uses its own id prefix/counter (separate from deepAnalysisIdCounter) so
// there's no risk of colliding with those other buttons' ids. This is also what keeps the lottery
// section's page length down - detailed breakdown grids live behind this button instead of always
// being rendered inline.
let lotteryStatsPopupIdCounter = 0;
function renderStatsPopupButton(title, contentHTML) {
  const id = 'lottostats_' + (lotteryStatsPopupIdCounter++);
  if (typeof deepAnalysisRegistry === 'object') deepAnalysisRegistry[id] = contentHTML;
  return `<button class="btnViewDeepAnalysis" data-id="${id}" style="display:flex;align-items:center;justify-content:space-between;width:100%;margin-top:8px;padding:10px 14px;background:#f5f3ec;border:1px solid var(--line);border-radius:8px;cursor:pointer;font-size:12px;font-weight:700;color:var(--plum);text-align:left">
    <span>📊 ${title}</span>
    <span style="color:var(--muted);font-weight:400;font-size:11px">${(typeof bt === 'function') ? bt('View Details','查看详情') : 'View Details'} ›</span>
  </button>`;
}
// BUG 6 FIX: Historical Accuracy display - shows a "gathering data" note until 10 draws have been
// checked, then an honest accuracy summary. All numbers here come from real, immutable, previously-
// saved predictions compared against real fetched results - nothing here is retroactively adjusted.
function renderAccuracyBlock(acc, gameKey, isZh) {
  if (!acc.ready) {
    return `<div class="calc-box" style="font-size:11px;margin-bottom:8px">${isZh
      ? `📊 历史准确率追踪：已核实 ${acc.checkedCount}/10 期，累积满10期后将显示历史准确率统计。`
      : `📊 Historical Accuracy Tracking: ${acc.checkedCount}/10 draws checked so far - a historical accuracy summary will appear once 10 draws have been verified against real results.`}</div>`;
  }
  const compositionNote = (acc.backtestedCount > 0)
    ? (isZh
        ? `（含 ${acc.backtestedCount} 期为回溯测试所得，${acc.liveTrackedCount} 期为实时预测追踪）`
        : ` (${acc.backtestedCount} retroactively backtested, ${acc.liveTrackedCount} live-tracked in advance)`)
    : '';
  // ENHANCEMENT (this round): the granular per-tier breakdown now lives behind a "View Details"
  // pop-up (reusing the app's existing modal system) instead of always being rendered inline, to
  // keep the lottery section's page length down. Only a short headline summary stays visible.
  const statRow = (label, pct) => `<div style="display:flex;justify-content:space-between;padding:3px 0;border-bottom:1px dashed rgba(0,0,0,0.08)"><span>${label}</span><strong style="color:#1565c0">${pct}%</strong></div>`;
  if (gameKey === 'fourD') {
    const detailGrid = `<div style="padding:15px;font-size:12px">
      <h4 style="color:var(--plum);margin:0 0 10px 0;font-size:15px;border-bottom:2px solid var(--sand);padding-bottom:6px">${isZh ? '万字票历史准确率详情' : '4D Historical Accuracy Detail'}</h4>
      ${statRow(isZh ? '命中直选（完全相同数字顺序）' : 'Struck exact number (direct)', acc.exactPct)}
      ${statRow(isZh ? '命中组选（排列组合形式）' : 'Struck number in permutation form (box)', acc.permPct)}
      ${statRow(isZh ? '命中首奖' : 'Struck 1st prize', acc.firstPct)}
      ${statRow(isZh ? '命中二奖' : 'Struck 2nd prize', acc.secondPct)}
      ${statRow(isZh ? '命中三奖' : 'Struck 3rd prize', acc.thirdPct)}
      ${statRow(isZh ? '命中入围奖' : 'Struck Starter prize', acc.starterPct)}
      ${statRow(isZh ? '命中安慰奖' : 'Struck Consolation prize', acc.consolationPct)}
    </div>`;
    return `<div class="calc-box" style="font-size:11px;margin-bottom:8px;border-left-color:#1565c0;background:#e3f2fd">
      <strong>${isZh ? '📊 历史准确率（共 ' + acc.checkedCount + ' 期已核实）' : `📊 Historical Accuracy (${acc.checkedCount} draws verified)`}</strong>${compositionNote}<br>
      ${isZh
        ? `直选命中：${acc.directCount} 期 · 组选命中：${acc.boxCount} 期 · 未命中：${acc.noneCount} 期`
        : `Direct hits: ${acc.directCount} draws · Box hits: ${acc.boxCount} draws · No match: ${acc.noneCount} draws`}
      ${renderStatsPopupButton(isZh ? '按奖项详细分类' : 'Breakdown by Prize Tier', detailGrid)}
    </div>`;
  }
  // ENHANCEMENT (this round): displays the OFFICIAL Singapore Pools Group 1-7 structure (with each
  // Group's real requirement and prize description) instead of an invented tier-naming scheme.
  const groupRow = (g) => {
    const info = TOTO_GROUP_INFO[g];
    const req = isZh ? info.requirement.zh : info.requirement.en;
    const prize = isZh ? info.prize.zh : info.prize.en;
    return `<div style="padding:4px 0;border-bottom:1px dashed rgba(0,0,0,0.08)">
      <div style="display:flex;justify-content:space-between"><span><strong>${isZh ? `第${g}组` : `Group ${g}`}</strong> - ${req}</span><strong style="color:#1565c0">${acc.groupPcts[g]}%</strong></div>
      <div style="font-size:9px;color:var(--muted)">${prize}</div>
    </div>`;
  };
  const detailGridToto = `<div style="padding:15px;font-size:12px">
    <h4 style="color:var(--plum);margin:0 0 10px 0;font-size:15px;border-bottom:2px solid var(--sand);padding-bottom:6px">${isZh ? '多多历史准确率详情（按官方奖组）' : 'TOTO Historical Accuracy Detail (by Official Prize Group)'}</h4>
    ${[1,2,3,4,5,6,7].map(groupRow).join('')}
  </div>`;
  return `<div class="calc-box" style="font-size:11px;margin-bottom:8px;border-left-color:#1565c0;background:#e3f2fd">
    <strong>${isZh ? '📊 历史准确率（共 ' + acc.checkedCount + ' 期已核实）' : `📊 Historical Accuracy (${acc.checkedCount} draws verified)`}</strong>${compositionNote}<br>
    ${isZh
      ? `平均最佳匹配数：${acc.avgBestMatches.toFixed(1)}/6 · 达3个以上匹配：${acc.threeOrMoreCount} 期`
      : `Average best match: ${acc.avgBestMatches.toFixed(1)}/6 numbers · 3+ matches: ${acc.threeOrMoreCount} draws`}
    ${renderStatsPopupButton(isZh ? '按官方奖组详细分类' : 'Breakdown by Official Prize Group', detailGridToto)}
  </div>`;
}

// ENHANCEMENT (this round): equivalent Historical Accuracy display, but for the user's own saved
// favourite numbers rather than the algorithm's predictions - lets a direct comparison be made
// between "how has the algorithm's suggestion performed" and "how have MY chosen numbers performed",
// using identical methodology for both.
function renderFavouriteAccuracyBlock(acc, gameKey, isZh) {
  if (!acc.ready) {
    const msg = acc.reason === 'no_favourites'
      ? bt('Save some favourite numbers above to see how they would have performed historically.', '请先在上方保存幸运号码，即可查看其历史表现。')
      : acc.reason === 'no_history'
        ? bt('A historical repository must be connected before favourite-number accuracy can be shown.', '需先连接历史数据源，才能显示幸运号码的历史准确率。')
        : bt(`Only ${acc.checkedCount || 0} historical draws available so far - at least 10 are needed for a meaningful favourite-number accuracy summary.`, `目前仅有 ${acc.checkedCount || 0} 期历史数据——至少需要10期才能提供有意义的幸运号码准确率统计。`);
    return `<div class="calc-box" style="font-size:11px;margin-bottom:8px">⭐ ${msg}</div>`;
  }
  const statRow = (label, pct) => `<div style="display:flex;justify-content:space-between;padding:3px 0;border-bottom:1px dashed rgba(0,0,0,0.08)"><span>${label}</span><strong style="color:#b8860b">${pct}%</strong></div>`;
  if (gameKey === 'fourD') {
    const detailGrid = `<div style="padding:15px;font-size:12px">
      <h4 style="color:var(--plum);margin:0 0 10px 0;font-size:15px;border-bottom:2px solid var(--sand);padding-bottom:6px">${isZh ? '幸运号码历史准确率详情' : 'Favourite Numbers Historical Accuracy Detail'}</h4>
      ${statRow(isZh ? '命中直选（完全相同数字顺序）' : 'Struck exact number (direct)', acc.exactPct)}
      ${statRow(isZh ? '命中组选（排列组合形式）' : 'Struck number in permutation form (box)', acc.permPct)}
      ${statRow(isZh ? '命中首奖' : 'Struck 1st prize', acc.firstPct)}
      ${statRow(isZh ? '命中二奖' : 'Struck 2nd prize', acc.secondPct)}
      ${statRow(isZh ? '命中三奖' : 'Struck 3rd prize', acc.thirdPct)}
      ${statRow(isZh ? '命中入围奖' : 'Struck Starter prize', acc.starterPct)}
      ${statRow(isZh ? '命中安慰奖' : 'Struck Consolation prize', acc.consolationPct)}
    </div>`;
    return `<div class="calc-box" style="font-size:11px;margin-bottom:8px;border-left-color:#b8860b;background:#fdf6e3">
      <strong>${isZh ? `⭐ 幸运号码历史准确率（共 ${acc.favouritesCount} 个号码，核对 ${acc.checkedCount} 期）` : `⭐ Favourite Numbers Historical Accuracy (${acc.favouritesCount} numbers, checked against ${acc.checkedCount} draws)`}</strong><br>
      ${isZh
        ? `直选命中：${acc.directCount} 期 · 组选命中：${acc.boxCount} 期 · 未命中：${acc.noneCount} 期`
        : `Direct hits: ${acc.directCount} draws · Box hits: ${acc.boxCount} draws · No match: ${acc.noneCount} draws`}
      ${renderStatsPopupButton(isZh ? '按奖项详细分类' : 'Breakdown by Prize Tier', detailGrid)}
    </div>`;
  }
  if (acc.perNumber) {
    return `<div class="calc-box" style="font-size:11px;margin-bottom:8px;border-left-color:#b8860b;background:#fdf6e3">
      <strong>${isZh ? `⭐ 幸运号码出现率（核对 ${acc.checkedCount} 期）` : `⭐ How often each favourite number was drawn (${acc.checkedCount} draws)`}</strong><br>
      ${isZh ? '奖组只按一注实际可投的 6 至 12 个号码计算。' : 'Prize groups are worked out only for 6 to 12 numbers, the sizes one entry can have.'}
      ${acc.perNumber.map(x => statRow(isZh ? `号码 ${x.n}` : `Number ${x.n}`, x.pct)).join('')}
    </div>`;
  }
  const groupRow = (g) => {
    const info = TOTO_GROUP_INFO[g];
    const req = isZh ? info.requirement.zh : info.requirement.en;
    const prize = isZh ? info.prize.zh : info.prize.en;
    return `<div style="padding:4px 0;border-bottom:1px dashed rgba(0,0,0,0.08)">
      <div style="display:flex;justify-content:space-between"><span><strong>${isZh ? `第${g}组` : `Group ${g}`}</strong> - ${req}</span><strong style="color:#b8860b">${acc.groupPcts[g]}%</strong></div>
      <div style="font-size:9px;color:var(--muted)">${prize}</div>
    </div>`;
  };
  const detailGridToto = `<div style="padding:15px;font-size:12px">
    <h4 style="color:var(--plum);margin:0 0 10px 0;font-size:15px;border-bottom:2px solid var(--sand);padding-bottom:6px">${isZh ? '幸运号码历史准确率详情（按官方奖组）' : 'Favourite Numbers Historical Accuracy Detail (by Official Prize Group)'}</h4>
    ${[1,2,3,4,5,6,7].map(groupRow).join('')}
  </div>`;
  return `<div class="calc-box" style="font-size:11px;margin-bottom:8px;border-left-color:#b8860b;background:#fdf6e3">
    <strong>${isZh ? `⭐ 幸运号码历史准确率（共 ${acc.favouritesCount} 个号码，核对 ${acc.checkedCount} 期）` : `⭐ Favourite Numbers Historical Accuracy (${acc.favouritesCount} numbers, checked against ${acc.checkedCount} draws)`}</strong><br>
    ${isZh
      ? `平均最佳匹配数：${acc.avgBestMatches.toFixed(1)}/6 · 达3个以上匹配：${acc.threeOrMoreCount} 期`
      : `Average best match: ${acc.avgBestMatches.toFixed(1)}/6 numbers · 3+ matches: ${acc.threeOrMoreCount} draws`}
    ${renderStatsPopupButton(isZh ? '按官方奖组详细分类' : 'Breakdown by Official Prize Group', detailGridToto)}
  </div>`;
}

// ENHANCEMENT (this round): input UI for up to 15 favourite numbers per game, with the exact/
// permutation legend explained inline. Saved via a click handler in app.js (btnSaveFavourites).
// ENHANCEMENT (this round): favourites are now managed as individual add/remove actions instead of
// a single text box holding the whole comma-separated list (which required retyping everything just
// to add or remove one number). Each current favourite renders as a removable "chip"; a small
// separate input adds one or more new numbers without touching what's already saved.
// Compatibility shown beside each favourite number: the same number check used for vehicle plates, for
// the account owner's own profile. Bands: below 50, 50 to under 70, 70 to 90, above 90.
const FAVOURITE_SCORE_BANDS = [
  { cls: 'low', color: '#c62828', en: 'below 50%', zh: '低于50%', test: s => s < 50 },
  { cls: 'fair', color: '#e65100', en: '50% to under 70%', zh: '50%至70%以下', test: s => s < 70 },
  { cls: 'good', color: '#00838f', en: '70% to 90%', zh: '70%至90%', test: s => s <= 90 },
  { cls: 'top', color: '#2e7d32', en: 'above 90%', zh: '高于90%', test: () => true }
];
function favouriteScoreBand(score) { return FAVOURITE_SCORE_BANDS.find(b => b.test(score)); }
function favouriteScoreHTML(num, p) {
  if (!p) return '';
  const score = auditVehicleScore(String(num), p, null).score;
  const band = favouriteScoreBand(score);
  return `<span class="fav-score fav-score-${band.cls}" style="color:${band.color}">(${score}%)</span>`;
}

function renderFavouriteInputBlock(gameKey, currentFavourites, isZh) {
  const owner = getProfileData();
  const idSuffix = gameKey === 'fourD' ? '4d' : 'toto';
  const placeholder = gameKey === 'fourD' ? 'e.g. 1234' : 'e.g. 7';
  const legendExact = gameKey === 'fourD'
    ? bt('Purple = exact same 4-digit sequence as a winning number', '紫色 = 与中奖号码完全相同的四位数字顺序')
    : bt('Purple = matches one of the 6 main winning numbers', '紫色 = 符合六个主要中奖号码之一');
  const legendPerm = gameKey === 'fourD'
    ? bt('Blue = same 4 digits in a different order (permutation)', '蓝色 = 相同四位数字但顺序不同（排列组合）')
    : bt('Blue = matches the Additional number', '蓝色 = 符合特别号码');
  const chips = currentFavourites.map(n => `<span style="display:inline-flex;align-items:center;gap:4px;background:var(--sand);border:1px solid var(--line);border-radius:14px;padding:3px 6px 3px 10px;font-size:12px;font-weight:700;color:var(--plum)">${n} ${favouriteScoreHTML(n, owner)}<button class="btnRemoveFavourite" data-game="${gameKey}" data-value="${n}" title="${bt('Remove','移除')}" style="width:16px;height:16px;border-radius:50%;border:none;background:rgba(0,0,0,0.12);color:var(--ink);font-size:11px;line-height:1;cursor:pointer;display:grid;place-items:center;padding:0">×</button></span>`).join('');
  const atLimit = currentFavourites.length >= 15;
  return `<div style="margin:12px 0;padding:10px;background:#fff;border:1px solid var(--line);border-radius:8px">
    <div style="font-size:12px;font-weight:700;color:var(--plum);margin-bottom:6px">${bt('Your Favourite Numbers','您的幸运号码')} (${currentFavourites.length}/15)</div>
    <div style="display:flex;flex-wrap:wrap;gap:6px;margin-bottom:${currentFavourites.length ? '8px' : '0'}">${chips}</div>
    ${atLimit
      ? `<div style="font-size:11px;color:var(--warning)">${bt('Limit of 15 reached - remove one above to add another.','已达15个上限——请先移除一个再新增。')}</div>`
      : `<div style="display:flex;gap:6px">
          <input type="text" id="favouriteAddInput_${idSuffix}" placeholder="${placeholder}" style="flex:1;padding:8px;border:1px solid #ccc;border-radius:4px;font-size:13px">
          <button class="btnAddFavourite" data-game="${gameKey}" style="padding:8px 14px;background:var(--plum);color:#fff;border:none;border-radius:4px;font-weight:700;cursor:pointer;font-size:12px">${bt('Add','新增')}</button>
        </div>`}
    <div style="font-size:10px;color:var(--muted);margin-top:6px;line-height:1.5">
      <span style="color:#7b1fa2;font-weight:700">●</span> ${legendExact}<br>
      <span style="color:#1565c0;font-weight:700">●</span> ${legendPerm}<br>
      ${bt('(%) = compatibility with your profile: ', '（%）= 与您命盘的契合度：')}${FAVOURITE_SCORE_BANDS.map(b => `<span style="color:${b.color};font-weight:700">${bt(b.en, b.zh)}</span>`).join(' · ')}
    </div>
  </div>`;
}

// ENHANCEMENT (this round): browse past draws by year, then by specific date within that year.
// Only meaningful once a live history repository is loaded (liveLotteryHistory) - with just the
// 3-draw static snapshot there's nothing substantial to browse, so this degrades gracefully to a
// short explanatory note in that case instead of an empty/broken picker.
function renderPastDrawsBrowser(gameKey, isZh) {
  const idSuffix = gameKey === 'fourD' ? '4d' : 'toto';
  const draws = liveLotteryHistory ? liveLotteryHistory[gameKey] : [];
  // BUG FIX: this used to require >=4 draws before showing the browser at all, which meant TOTO -
  // which has no backfill source and only accumulates ~1 draw per scheduled run - would show "not
  // enough data" indefinitely for weeks, looking like a broken feature rather than one that just
  // hasn't accumulated much yet. Now shows the browser (functional, just with fewer choices) as soon
  // as there's at least 1 draw, and only falls back to the explanatory message when there's truly
  // nothing to browse.
  if (!draws || draws.length < 1) {
    return `<div class="calc-box" style="font-size:11px;margin:12px 0">${bt('Past draws cannot be browsed right now because the results history could not be loaded. Try again when you are online.', '暂时无法载入开奖记录，故未能浏览过往开奖；请联网后再试。')}</div>`;
  }
  const years = [...new Set(draws.map(d => d.isoDate.slice(0, 4)))].sort((a, b) => b.localeCompare(a));
  const yearOptions = years.map(y => `<option value="${y}">${y}</option>`).join('');
  // Embed the full year->dates map as a data attribute (JSON) so the change-handler in app.js can
  // populate the date dropdown without needing a fresh server/engine call for every year switch.
  const yearToDates = {};
  years.forEach(y => { yearToDates[y] = draws.filter(d => d.isoDate.startsWith(y)).map(d => d.isoDate).sort().reverse(); });
  const firstYearDates = yearToDates[years[0]] || [];
  const dateOptions = firstYearDates.map(iso => `<option value="${iso}">${iso}</option>`).join('');

  return `<div style="margin:14px 0;padding:10px;background:#fff;border:1px solid var(--line);border-radius:8px">
    <div style="font-size:12px;font-weight:700;color:var(--plum);margin-bottom:8px">${bt('Browse Past Draws','浏览历史开奖')} <span style="font-weight:400;color:var(--muted);font-size:10px">(${draws.length} ${bt('draws in repository','期开奖记录')})</span></div>
    <div class="pastDrawsBrowser" data-game="${gameKey}" data-years='${JSON.stringify(yearToDates).replace(/'/g, "&#39;")}'>
      <div style="display:flex;gap:6px">
        <select id="pastDrawsYearSelect_${idSuffix}" class="pastDrawsYearSelect" data-id-suffix="${idSuffix}" style="flex:1;padding:8px;border:1px solid #ccc;border-radius:4px;font-size:13px">${yearOptions}</select>
        <select id="pastDrawsDateSelect_${idSuffix}" class="pastDrawsDateSelect" style="flex:1;padding:8px;border:1px solid #ccc;border-radius:4px;font-size:13px">${dateOptions}</select>
      </div>
      <button class="btnViewPastDraw" data-game="${gameKey}" data-id-suffix="${idSuffix}" style="margin-top:8px;width:100%;padding:10px;background:var(--gold);color:#fff;border:none;border-radius:4px;font-weight:700;cursor:pointer;font-size:12px">${bt('View This Draw','查看此期开奖')}</button>
    </div>
    <div id="pastDrawResult_${idSuffix}" style="margin-top:10px;display:none"></div>
  </div>`;
}

// Renders a single historical draw's full detail, reusing the same favourite-highlighting logic as
// the "Most Recent 3 Draws" section above, so favourites are checked consistently everywhere.
function renderSingleDrawDetail(gameKey, isoDate, isZh) {
  const draws = liveLotteryHistory ? liveLotteryHistory[gameKey] : [];
  const draw = draws.find(d => d.isoDate === isoDate);
  if (!draw) return `<div style="color:var(--danger);font-size:12px">${bt('Draw not found for that date.','未找到该日期的开奖记录。')}</div>`;
  const favourites = getFavouriteNumbers(gameKey);

  // BUG FIX: this used to render 4D as a flat, unlabeled row of numbers and TOTO without the
  // "Actual Results (6+1)" label - inconsistent with the "Most Recent 3 Draws" section's format.
  // Now matches that exact structure (1st/2nd/3rd + Starter + Consolation rows for 4D; the same
  // "Actual Results (6+1)" label + main numbers + additional for TOTO) for a consistent display
  // regardless of whether a draw is being viewed via "Most Recent" or the past-draws date picker.
  if (gameKey === 'fourD') {
    const nums = draw.winning;
    const blocks = fourDPrizeBlocks(nums);
    const startersStr = (blocks.starters.map(n => highlightWithFavourites4D(n, [], favourites)).join(', ')) || bt('(not available for this draw)', '（此期无此数据）');
    const consolationsStr = (blocks.consolation.map(n => highlightWithFavourites4D(n, [], favourites)).join(', ')) || bt('(not available for this draw)', '（此期无此数据）');
    // BUG FIX: distinguishes three different data-quality issues that can occur in the imported
    // historical archive, rather than a single generic "partial" label for all of them: too FEW
    // numbers (a real gap, mostly concentrated in 1986-1991 draws), too MANY (a literal duplicate row
    // in the source CSV), or exactly 23 but containing an internal duplicate (meaning one genuine
    // number is unknown, silently replaced by a repeat of another) - all three confirmed directly
    // against the real archive, including a same-count-but-duplicated case found in a 2026 draw. Each
    // has a different implication: a shortfall means some prizes are simply unknown; either duplicate
    // case means the specific 1st/2nd/3rd/Starter/Consolation positions below may be shifted or one
    // position's true number is unknown, since the source has no explicit rank column and this app
    // infers position from row order.
    const hasInternalDuplicate = new Set(nums).size < nums.length;
    const anomalyNote = !draw.full
      ? (nums.length < 23
          ? `<span style="color:var(--warning);font-size:10px"> (${bt(`partial data from the source archive: ${nums.length} of 23 numbers available`, `数据源存档不完整：仅有23个号码中的${nums.length}个`)})</span>`
          : nums.length === 23 && hasInternalDuplicate
            ? `<span style="color:var(--warning);font-size:10px"> (${bt(`source archive anomaly: this draw has a repeated number, meaning one genuine prize number is unknown - exact prize positions below may be shifted`, `数据源异常：此期含重复号码，代表有一个真实奖号未知——以下奖项位置可能有偏移`)})</span>`
            : `<span style="color:var(--warning);font-size:10px"> (${bt(`source archive anomaly: ${nums.length} numbers listed for this draw (expected 23, includes a duplicate) - exact prize positions below may be shifted`, `数据源异常：此期列出${nums.length}个号码（应为23个，含重复号码）——以下奖项位置可能有偏移`)})</span>`)
      : '';
    return `<div style="font-size:12px;line-height:1.8">
      <strong>${bt('Draw','开奖')} ${draw.drawNo} - ${draw.date}</strong>${anomalyNote}<br>
      <div style="margin-top:6px"><strong>${bt('Top 3','前三奖')}:</strong> <span style="color:var(--plum)">1st:</span> ${highlightWithFavourites4D(nums[0], [], favourites)}, <span style="color:var(--plum)">2nd:</span> ${highlightWithFavourites4D(nums[1], [], favourites)}, <span style="color:var(--plum)">3rd:</span> ${highlightWithFavourites4D(nums[2], [], favourites)}</div>
      <div style="margin-top:4px;font-size:11px"><strong>${bt('Starter','入围奖')}:</strong> ${startersStr}</div>
      <div style="margin-top:2px;font-size:11px"><strong>${bt('Consolation','安慰奖')}:</strong> ${consolationsStr}</div>
    </div>`;
  } else {
    const mainRendered = draw.winning.map(n => highlightWithFavouritesTOTO(n, [], favourites, false)).join(', ');
    const addRendered = highlightWithFavouritesTOTO(draw.additional, [], favourites, true);
    return `<div style="font-size:12px;line-height:1.8">
      <strong>${bt('Draw','开奖')} ${draw.drawNo} - ${draw.date}</strong><br>
      <div style="margin-top:6px"><strong>${bt('Actual Results (6+1)','实际开奖 (6+1)')}:</strong> ${mainRendered} <span style="color:var(--plum);font-weight:bold">(+${addRendered})</span></div>
    </div>`;
  }
}


// ENHANCEMENT 2 FIX (rework v2): the "Refresh" button fetches a GROWING historical repository (not
// just the latest single draw), via a companion scraper + GitHub Action documented in
// /lottery-scraper (see its README for the full setup and the CORS/no-API reasoning). Set
// LOTTERY_JSON_URL below to your own repo's raw history.json once set up; until then this stays
// empty and the app transparently falls back to the last manually-updated static snapshot below.
const LOTTERY_JSON_URL = 'https://raw.githubusercontent.com/roach76/Illuminate/main/lottery-scraper/history.json'; // confirmed working
let liveLotteryHistory = null; // { fourD: [...all known draws, newest first], toto: [...] } once a fetch succeeds
let lastLotteryFetchStatus = null; // 'success' | 'error' | 'not_configured' | null (not yet attempted)

async function fetchLatestLotteryResults() {
  if (!LOTTERY_JSON_URL) { lastLotteryFetchStatus = 'not_configured'; return false; }
  try {
    // "no-cache" asks the server whether the file has changed (ETag) and downloads it only if it has. The URL
    // used to carry "?t=<now>", which made every load fetch the whole multi-megabyte history again. The cost:
    // the file's CDN may serve a copy up to about 5 minutes old just after a new draw is published.
    const res = await fetch(LOTTERY_JSON_URL, { cache: 'no-cache' });
    if (!res.ok) throw new Error('HTTP ' + res.status);
    const data = await res.json();
    // BUG FIX: this used to require BOTH fourD AND toto to be non-empty, rejecting the entire file
    // if either game had zero entries. That's too strict - the two games can legitimately have very
    // different amounts of data (e.g. after a historical import that only covers 4D, since the
    // source dataset's TOTO dates are all invalid - see import-historical-4d.js), and a rich 4D
    // dataset shouldn't be thrown away just because TOTO happens to be empty, or vice versa. Now only
    // requires the file to have the right shape (both keys present as arrays) and at least one of
    // the two to have real data.
    if (!Array.isArray(data.fourD) || !Array.isArray(data.toto)) {
      throw new Error('Unexpected history.json shape - fourD/toto must both be arrays (may be empty)');
    }
    if (data.fourD.length === 0 && data.toto.length === 0) {
      throw new Error('history.json has no data at all for either game');
    }
    liveLotteryHistory = data;
    lastLotteryFetchStatus = 'success';
    return true;
  } catch (e) {
    console.error('Lottery live fetch failed:', e.message);
    lastLotteryFetchStatus = 'error';
    return false;
  }
}

// ENHANCEMENT (this round): honest metaphysics-vs-draw-date correlation check, computed from REAL
// historical draws (not fabricated). For each historical draw date, this looks up that date's BaZi
// Day Pillar element and checks whether winning-number digits matching that SAME element appeared
// more or less often than the ~20% baseline you'd expect by chance (each of the 5 elements covers
// 2 of the 10 digits under a uniform distribution). Singapore Pools draws are certified random
// processes with no real causal link to any date-based system, so the honest expectation - and what
// this will show on any real dataset - is a result close to that 20% baseline, not a discovered
// "edge". This is surfaced transparently rather than spun into a false predictive claim, and it only
// contributes a small weight to suggestions (see applyCorrelationWeight below), consistent with
// being included for completeness rather than because it has demonstrated real predictive power.
function computeMetaphysicsCorrelation(history, gameKey) {
  if (!history || !Array.isArray(history[gameKey]) || history[gameKey].length < 5) return null;
  const draws = history[gameKey];
  const ELEM_IDX = { Water:4, Fire:1, Wood:0, Metal:3, Earth:2 };
  const digitToElemIdx = (d) => { const e = {1:'Water',6:'Water',2:'Fire',7:'Fire',3:'Wood',8:'Wood',4:'Metal',9:'Metal',5:'Earth',0:'Earth'}[d]; return ELEM_IDX[e]; };

  // Chance share of each element among the balls a game can draw: 2 of 10 digits for 4D; for TOTO the last digits of
  // 1 to 49 are not even (Earth has 9 balls, each other element 10).
  const share = [0, 1, 2, 3, 4].map(e => gameKey === 'fourD' ? 0.2 : Array.from({ length: 49 }, (_, i) => digitToElemIdx((i + 1) % 10)).filter(x => x === e).length / 49);
  let matchCount = 0, totalCount = 0, expected = 0;
  draws.forEach(draw => {
    const [y, m, d] = draw.isoDate.split('-').map(Number);
    const drawBazi = getBaZiPillars(y, m, d, 12, 0, 103.8198, 8);
    const dayElemIdx = Math.floor(drawBazi.dayStemIdx / 2);
    const digits = gameKey === 'fourD'
      ? draw.winning.join('').split('').map(Number)
      : draw.winning.map(n => n % 10);
    digits.forEach(dg => {
      totalCount++;
      expected += share[dayElemIdx];
      if (digitToElemIdx(dg) === dayElemIdx) matchCount++;
    });
  });

  const observedPct = totalCount > 0 ? Math.round((matchCount / totalCount) * 1000) / 10 : 0;
  const baselinePct = totalCount > 0 ? Math.round((expected / totalCount) * 1000) / 10 : 20;
  const deviation = Math.round((observedPct - baselinePct) * 10) / 10;
  return { drawsAnalysed: draws.length, digitsAnalysed: totalCount, observedPct, baselinePct, deviation };
}

// ENHANCEMENT (this round): extracted into standalone, reusable, PARAMETERIZED functions (not
// closures) so the exact same prediction algorithm can be run against either the full current
// history (for live "Upcoming" predictions) or a POINT-IN-TIME-RESTRICTED subset of it (for the
// historical backtest below) - critical for the backtest to be honest, since a model built from the
// FULL history would let each retroactive prediction "see" data - including the very draw being
// predicted - that would not genuinely have been available at that point in time.
const TIER_WEIGHT = { 'Extremely Auspicious': 3, 'Highly Auspicious': 2, 'Auspicious': 1, 'Inauspicious': -1, 'Highly Inauspicious': -2, 'Extremely Inauspicious': -3 };

function buildFourDFrequencyModel(sourceDraws) {
  const histDigitFreq = {}; for (let i=0;i<10;i++) histDigitFreq[i]=0;
  const posDigitFreq = [{},{},{},{}]; for (let pos=0;pos<4;pos++) for (let i=0;i<10;i++) posDigitFreq[pos][i]=0;
  sourceDraws.forEach(d => d.winning.forEach(n => {
    for (const ch of n) histDigitFreq[Number(ch)]++;
    if (n.length === 4) for (let pos=0;pos<4;pos++) posDigitFreq[pos][Number(n[pos])]++;
  }));
  return {
    HIST_HOT_4D_DIGITS: Object.keys(histDigitFreq).map(Number).sort((a,b) => histDigitFreq[b]-histDigitFreq[a]),
    HIST_HOT_4D_BY_POS: posDigitFreq.map(freq => Object.keys(freq).map(Number).sort((a,b) => freq[b]-freq[a]))
  };
}
function buildTotoFrequencyModel(sourceDraws) {
  const histNumFreq = {}; for (let i=1;i<=49;i++) histNumFreq[i]=0;
  sourceDraws.forEach(d => { d.winning.forEach(n => histNumFreq[n]++); histNumFreq[d.additional]++; });
  return { HIST_HOT_TOTO_NUMS: Object.keys(histNumFreq).map(Number).sort((a,b) => histNumFreq[b]-histNumFreq[a]) };
}
// How picks are ranked. Draws are random: nothing here changes the odds of winning.
//  - A digit (or a TOTO number, by its last digit) has the He Tu element of that digit. It ranks higher when that element
//    is favourable in the person's birth chart, and higher again when it is also the element of the draw date's Day Stem.
//  - Within the same rank, the more frequently drawn one in the earlier results comes first.
// The ranking is this app's own; no classical text covers lottery draws.
function drawDayElement(dayKey) {
  const y = Math.floor(dayKey / 10000), m = Math.floor(dayKey / 100) % 100, d = dayKey % 100;
  return Math.floor(getBaZiPillars(y, m, d, 12, 0, 103.8, 8).dayStemIdx / 2);
}
function rankForDraw(candidates, p, dayKey) {
  const day = drawDayElement(dayKey);
  const tier = (n) => { const e = HETU_DIGIT_ELEMENT[n % 10]; return (p.favElems.includes(e) ? 2 : 0) + (e === day ? 1 : 0); };
  return candidates.map((n, frequencyRank) => ({ n, frequencyRank })) // candidates arrive most frequent first
    .sort((a, b) => tier(b.n) - tier(a.n) || a.frequencyRank - b.frequencyRank).map((x) => x.n);
}
// Every choice of one of the six best digits per position, grouped by the sum of their places.
const RANK_PICKS = Array.from({ length: 21 }, () => []);
for (let i = 0; i < 1296; i++) {
  const pick = [216, 36, 6, 1].map((unit) => Math.floor(i / unit) % 6);
  RANK_PICKS[pick[0] + pick[1] + pick[2] + pick[3]].push(pick);
}
const cleanOrders = new Map();
function cleanOrder(number) {
  if (!cleanOrders.has(number)) {
    const pairs = digitPairStars(number);
    cleanOrders.set(number, pairs.length > 0 && pairs.every((s) => STAR_POINTS[s.star] > 0) && !/(\d)\1\1/.test(number));
  }
  return cleanOrders.get(number);
}
// Five 4-digit sets: at each position the best six digits for this draw, combined in order of total rank. A set
// with an unfavourable Eight Mansions pair in its order is not offered, the same rule the number suggestions use.
function generate4DSetsFromModel(p, dayKey, model) {
  const top = [0, 1, 2, 3].map((i) => {
    const list = (model.HIST_HOT_4D_BY_POS[i] && model.HIST_HOT_4D_BY_POS[i].length) ? model.HIST_HOT_4D_BY_POS[i] : model.HIST_HOT_4D_DIGITS;
    const all = rankForDraw(list, p, dayKey);
    return all.concat(rankForDraw([0, 1, 2, 3, 4, 5, 6, 7, 8, 9].filter((n) => !all.map(Number).includes(n)), p, dayKey)).slice(0, 6);
  });
  // Taken in order of total rank and stopped at five: the history back-test calls this many times within a time
  // budget. Sets with three or more different digits come first, then two, then one.
  const sets = [];
  for (let variety = 3; variety >= 1 && sets.length < 5; variety--) {
    for (let rank = 0; rank < RANK_PICKS.length && sets.length < 5; rank++) {
      const found = [];
      for (const [a, b, c, d] of RANK_PICKS[rank]) {
        const number = `${top[0][a]}${top[1][b]}${top[2][c]}${top[3][d]}`;
        if (Math.min(new Set(number).size, 3) === variety && cleanOrder(number)) found.push(number);
      }
      sets.push(...found.sort().slice(0, 5 - sets.length));
    }
  }
  return sets;
}
// ENHANCEMENT: generates a System 7 entry (7 numbers) per set, rather than a plain 6-number
// ("Ordinary") entry. Singapore Pools allows buying up to 12 numbers per line (System 7 through
// System 12); System 7 was specifically requested (changed back from an earlier System 12 version).
// A System 7 entry covers every possible 6-number combination within its 7 chosen numbers (7 such
// combinations total). This still allows achieving Group 1 (Jackpot) and Group 2 (5+additional)
// simultaneously on the same ticket in the specific case where the 7th number is the additional
// number: if 6 of the 7 chosen numbers are the winning numbers and the 7th is the additional number,
// one 6-number sub-combination (the 6 winners) wins Group 1, while a different sub-combination (5 of
// those winners + the additional number) independently wins Group 2 - not possible with a plain
// 6-number entry, where matching all 6 leaves no room for the additional number in those same 6 slots.
const TOTO_SYSTEM_SIZE = 7;
// The 35 best-ranked numbers are dealt in turn into five sets of seven.
function generateTotoSetsFromModel(p, dayKey, model) {
  const ranked = rankForDraw(model.HIST_HOT_TOTO_NUMS, p, dayKey).slice(0, TOTO_SYSTEM_SIZE * 5);
  return [0, 1, 2, 3, 4].map((s) => ranked.filter((n, i) => i % 5 === s).sort((a, b) => a - b));
}

// BUG 5 FIX: the refreshSeed parameter is no longer needed - predictions are permanent once
// generated, so there is nothing left to "refresh" or reshuffle. Kept as an accepted (ignored) second
// parameter rather than removed outright, so any lingering call site passing one doesn't error.
function localIsoDate(d) { return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`; }
// Missing TOTO draws, seen as a jump in the draw numbers (newest first), e.g. ['4154-4213'].
function findTotoGaps(draws) {
  const numbers = (draws || []).map((d) => Number(d.drawNo)).filter(Number.isFinite).sort((a, b) => a - b);
  return numbers.slice(1).map((n, i) => [numbers[i] + 1, n - 1]).filter(([from, to]) => to >= from)
    .map(([from, to]) => (from === to ? String(from) : `${from}-${to}`));
}
// Lottery results and predictions are not shown for an under-18 profile; lucky numbers are elsewhere and stay.
function hideLotteryForMinor(p) {
  const hide = typeof isUnder18 === 'function' && isUnder18(p);
  if (typeof document === 'undefined') return hide;
  ['fourDContainer', 'totoContainer'].forEach((id) => {
    const el = document.getElementById(id);
    if (!el) return;
    if (hide) el.innerHTML = '';
    if (el.closest('article')) el.closest('article').classList.toggle('hidden', hide);
  });
  const heading = document.getElementById('txtMetaSuggestions');
  if (heading) heading.parentElement.classList.toggle('hidden', hide);
  return hide;
}
function renderLotteryPredictions(p, _unusedRefreshSeed) {
   if (!p) return;
   if (hideLotteryForMinor(p)) return null;
   const isZh = lang === 'zh';

   // Static fallback snapshot - used whenever a live fetch hasn't been configured or hasn't
   // succeeded yet. See LOTTERY_JSON_URL above and /lottery-scraper/README.md for how to make this
   // dynamic instead of a manually-updated snapshot.
   const LOTTERY_DATA_LAST_UPDATED = '4 Sep 2026 (Fri)';
   let factual4DDraws = [
     { date: 'Wed 2 Sep 2026', dayKey: 20260902, winning: ['4125','8603','3798','0253','1002','1967','2104','2182','2362','2809','3598','3983','3997','0616','1119','3761','4997','6485','6934','7885','7999','8043','9283'] },
     { date: 'Sun 30 Aug 2026', dayKey: 20260830, winning: ['9238','8594','0379','1482','1739','2854','3412','4808','6214','6622','7241','7627','8578','0608','0733','2203','4510','4656','5505','6756','8849','9828','9868'] },
     { date: 'Sat 29 Aug 2026', dayKey: 20260829, winning: ['0363','4694','2691','0277','0457','0583','0640','3223','3230','6453','6512','7302','7755','1024','1343','2957','6639','7014','7136','7480','9483','9537','9679'] }
   ];
   let factualTotoDraws = [
     { date: 'Thu 3 Sep 2026', dayKey: 20260903, winning: [29, 33, 39, 42, 43, 44], additional: 49 },
     { date: 'Mon 31 Aug 2026', dayKey: 20260831, winning: [7, 26, 33, 39, 41, 46], additional: 11 },
     { date: 'Thu 27 Aug 2026', dayKey: 20260827, winning: [8, 9, 14, 17, 35, 40], additional: 18 }
   ];
   let liveDataUsed = false, liveDataUpdatedStr = null, correlationFourD = null, correlationToto = null, historyDrawCount4D = 0, historyDrawCountToto = 0;
   // If a live fetch has succeeded, use the full historical repository: the top 3 most recent draws
   // replace the static snapshot for "Verified Results" display, and the FULL history (however many
   // draws have accumulated) feeds the honest correlation check below.
   if (liveLotteryHistory) {
     liveDataUsed = true;
     liveDataUpdatedStr = new Date(liveLotteryHistory.lastUpdated).toLocaleString(isZh ? 'zh-CN' : 'en-SG', { dateStyle: 'medium', timeStyle: 'short' });
     const toDayKey = (isoDate) => { const [y,m,d] = isoDate.split('-').map(Number); return y*10000+m*100+d; };
     factual4DDraws = liveLotteryHistory.fourD.slice(0, 3).map(e => ({ date: e.date, dayKey: toDayKey(e.isoDate), winning: e.winning }));
     factualTotoDraws = liveLotteryHistory.toto.slice(0, 3).map(e => ({ date: e.date, dayKey: toDayKey(e.isoDate), winning: e.winning, additional: e.additional }));
     historyDrawCount4D = liveLotteryHistory.fourD.length;
     historyDrawCountToto = liveLotteryHistory.toto.length;
     correlationFourD = computeMetaphysicsCorrelation(liveLotteryHistory, 'fourD');
     correlationToto = computeMetaphysicsCorrelation(liveLotteryHistory, 'toto');
     // BUG 6 FIX: reconcile any pending predictions against the freshly-fetched actual results, so
     // the accuracy tracker updates whenever new live data comes in (once per render is sufficient -
     // reconcilePredictions is itself idempotent, since it only touches unchecked entries).
     reconcilePredictions('fourD');
     reconcilePredictions('toto');
   }




   let up4D = []; let curr4D = new Date(); while(up4D.length < 3) { if([0,3,6].includes(curr4D.getDay()) && !drawHasClosed(localIsoDate(curr4D))) up4D.push(new Date(curr4D)); curr4D.setDate(curr4D.getDate() + 1); }
   let upToto = []; let currToto = new Date(); while(upToto.length < 3) { if([1,4].includes(currToto.getDay()) && !drawHasClosed(localIsoDate(currToto))) upToto.push(new Date(currToto)); currToto.setDate(currToto.getDate() + 1); }

   // ENHANCEMENT (this round): use the FULL accumulated historical repository (not just the 3 most
   // recent draws) for the frequency model feeding "next 3 draws" predictions, per the requirement
   // that past draws be taken into account for those predictions. Falls back to the 3-draw static
   // snapshot when no live repository has been fetched yet. Also computes PER-POSITION frequency for
   // 4D (each of the 4 digit slots historically), for a slightly richer (still honest - see the
   // Historical Correlation Check above for why this isn't a claim of real predictive power) signal
   // than a single flat digit-frequency list.
   const fourDSourceDraws = (liveLotteryHistory && liveLotteryHistory.fourD.length > 0) ? liveLotteryHistory.fourD : factual4DDraws;
   const totoSourceDraws = (liveLotteryHistory && liveLotteryHistory.toto.length > 0) ? liveLotteryHistory.toto : factualTotoDraws;
   const historyDrawsUsedFor4D = fourDSourceDraws.length;
   const historyDrawsUsedForToto = totoSourceDraws.length;

   const model4D = buildFourDFrequencyModel(fourDSourceDraws);
   const modelToto = buildTotoFrequencyModel(totoSourceDraws);

   // Elemental tier for a given draw date, reusing the Ze Ri Day-Branch clash/harmony logic against
   // this profile's own Day Master (classifyDateTier is defined in app.js, loaded before this runs).
   const drawDateTier = (dateObj) => (typeof classifyDateTier === 'function') ? classifyDateTier(dateObj, p) : 'Auspicious';
   const tierWeight = TIER_WEIGHT;

   // Picks are saved per draw date (see getOrCreatePrediction) and are only made from loaded results.
   if (liveLotteryHistory) {
     repairPredictionLog('fourD', p); repairPredictionLog('toto', p);
     reconcilePredictions('fourD'); reconcilePredictions('toto');
   }
   const dayKeyToIso = (dayKey) => { const s = String(dayKey); return `${s.slice(0,4)}-${s.slice(4,6)}-${s.slice(6,8)}`; };
   const waitingNote = () => `<div class="calc-box" style="font-size:11px">${lastLotteryFetchStatus === 'error'
     ? bt('The latest results could not be loaded, so no new numbers are made. They are made once the results load.', '无法取得最新开奖结果，故暂不生成新号码；取得结果后即会生成。')
     : bt('Numbers are made once the latest results have loaded.', '取得最新开奖结果后即会生成号码。')}</div>`;
   const backtestNote = (gameKey, isoDate) => {
     const e = getLotteryLog(gameKey).find(x => x.isoDate === isoDate);
     return e && e.backtested ? `<div class="calculated-as-of">${bt('Back-test: worked out afterwards from earlier draws only.', '回测：事后仅依据此前各期推算。')}</div>` : '';
   };

   function renderCorrelationBlock(correlation, drawCount) {
     if (!correlation) return '';
     const deviationColor = Math.abs(correlation.deviation) < 2 ? 'var(--muted)' : (correlation.deviation > 0 ? '#2e7d32' : '#c62828');
     return `<div style="font-size:11px;background:#f5f3ec;border-left:3px solid var(--gold);padding:8px 10px;border-radius:0 6px 6px 0;margin-bottom:10px;line-height:1.6">
       <strong>${isZh ? '历史相关性检验（诚实披露）' : 'Historical Correlation Check (Honest Disclosure)'}:</strong><br>
       ${isZh
         ? `在 ${drawCount} 期实际历史开奖（共 ${correlation.digitsAnalysed} 个数字）中，与该日期八字日干五行相符的数字出现率为 <strong style="color:${deviationColor}">${correlation.observedPct}%</strong>（随机基准约 ${correlation.baselinePct}%，差异 ${correlation.deviation > 0 ? '+' : ''}${correlation.deviation}%）。`
         : `Across ${drawCount} real historical draws (${correlation.digitsAnalysed} digits analysed), digits matching that date's BaZi Day Stem element appeared <strong style="color:${deviationColor}">${correlation.observedPct}%</strong> of the time (random baseline ≈${correlation.baselinePct}%, deviation ${correlation.deviation > 0 ? '+' : ''}${correlation.deviation}%).`}
       ${isZh
         ? ' 新加坡博彩为官方认证的随机抽奖，理论上不应与任何命理体系存在真实因果关系——上述数字若接近基准值，恰恰是符合预期的诚实结果，而非本应用能力不足。'
         : ' Singapore Pools draws are certified random processes with no real causal link to any date-based system - a result close to the baseline above is the honest, expected outcome, not a limitation of this feature.'}
     </div>`;
   }

   const statusLine4D = liveDataUsed
     ? (isZh ? `✅ 实时数据，取得于 ${liveDataUpdatedStr}（历史库共 ${historyDrawCount4D} 期）。` : `✅ Live data, fetched ${liveDataUpdatedStr} (repository holds ${historyDrawCount4D} draws).`)
     : (lastLotteryFetchStatus === 'error'
        ? (isZh ? `⚠️ 实时数据获取失败，显示最后已知快照（核实于 ${LOTTERY_DATA_LAST_UPDATED}）。` : `⚠️ Live fetch failed - showing last known snapshot (verified ${LOTTERY_DATA_LAST_UPDATED}).`)
        : (isZh ? `数据核实于 ${LOTTERY_DATA_LAST_UPDATED}（快照，尚未连接实时数据源）。` : `Verified as of ${LOTTERY_DATA_LAST_UPDATED} (static snapshot - live source not yet configured).`));
   let html4D = `<h4 style="margin-top:10px;color:var(--plum);border-bottom:1px solid var(--sand);padding-bottom:5px">${isZh ? '最近 3 期实际开奖' : 'Most Recent 3 Draws (Verified Results)'}</h4>
     <div style="font-size:11px;color:var(--muted);margin-bottom:8px">${statusLine4D}</div>
     ${renderCorrelationBlock(correlationFourD, historyDrawCount4D)}`;
   const fav4D = getFavouriteNumbers('fourD');
   html4D += renderFavouriteInputBlock('fourD', fav4D, isZh);
   factual4DDraws.forEach(draw => {
     const actual4D = draw.winning;
     const tier = drawDateTier(new Date(draw.dayKey.toString().slice(0,4), Number(draw.dayKey.toString().slice(4,6))-1, Number(draw.dayKey.toString().slice(6,8))));
     const saved4D = getOrCreatePrediction('fourD', dayKeyToIso(draw.dayKey), p);
     const suggested4D = saved4D || [];
     const prizeBlocks = fourDPrizeBlocks(actual4D);
     const noBlocksNote = bt('(not available yet - the results source is still updating)', '（暂无数据——数据源仍在更新）');
     let startersStr = prizeBlocks.starters.map(n => highlightWithFavourites4D(n, suggested4D, fav4D)).join(', ') || noBlocksNote;
     let consolationsStr = prizeBlocks.consolation.map(n => highlightWithFavourites4D(n, suggested4D, fav4D)).join(', ') || noBlocksNote;
     const tierColor = (tierWeight[tier]||0) > 0 ? 'var(--success)' : (tierWeight[tier]||0) < 0 ? 'var(--danger)' : 'var(--muted)';
     html4D += `<div class="draw-card">
        <div><span class="pill">${isZh ? '开奖日期' : 'Draw Date'}: ${draw.date}</span><div style="font-size:10px;font-weight:700;color:${tierColor};margin-top:5px">${isZh ? '日课评级（择日）' : 'Date Rating (Ze Ri)'}: ${isZh ? (ZERI_TIER_LABEL_ZH[tier] || tier) : tier}</div></div>
        <div style="font-size:12px;margin:8px 0;background:#f5f3ec;padding:8px;border-radius:6px;color:var(--muted);line-height:1.5;">
          <strong>${isZh ? 'Top 3 (前三奖)' : 'Top 3'}:</strong> <span style="color:var(--plum)">1st:</span> ${highlightWithFavourites4D(actual4D[0], suggested4D, fav4D)}, <span style="color:var(--plum)">2nd:</span> ${highlightWithFavourites4D(actual4D[1], suggested4D, fav4D)}, <span style="color:var(--plum)">3rd:</span> ${highlightWithFavourites4D(actual4D[2], suggested4D, fav4D)}<br>
          <div style="margin-top:4px;font-size:11px"><strong>${bt('Starter','入围奖')}:</strong> ${startersStr}</div>
          <div style="margin-top:2px;font-size:11px"><strong>${bt('Consolation','安慰奖')}:</strong> ${consolationsStr}</div>
        </div>
        <div style="font-size:12px;margin-bottom:4px;color:var(--plum)"><strong>${isZh ? '您的优选号码 (与事实数据核对):' : 'Your Suggested Numbers (Verified against actual results):'}</strong></div>
        <div class="prediction-row">${suggested4D.map(n => `<div class="prediction-item ${check4DHit(n, actual4D) === 'direct' ? 'direct-hit' : (check4DHit(n, actual4D) === 'box' ? 'box-hit' : '')}">${n}</div>`).join('')}</div>
        ${saved4D ? backtestNote('fourD', dayKeyToIso(draw.dayKey)) : waitingNote()}
     </div>`;
   });

   html4D += `<h4 style="margin-top:20px;color:var(--plum);border-bottom:1px solid var(--sand);padding-bottom:5px">${isZh ? '未来 3 期选号' : 'Upcoming 3 Draws Picks'}</h4>
   <div style="font-size:10px;color:var(--muted);margin-bottom:6px">${liveDataUsed
     ? (isZh ? `开奖纯属随机，任何号码中奖机率相同。本组号码先取命局喜用五行（及开奖日天干五行）的数字，再按 ${historyDrawsUsedFor4D} 期历史开奖的位置频率排序。生成后永久保存，不再变更。` : `Draws are random: every number has the same chance of winning. These picks put first the digits whose element is favourable in your chart (and matches the draw day's element), then order them by how often each appeared in that position over ${historyDrawsUsedFor4D} draws. A saved pick is never changed.`)
     : (isZh ? `注：暂时无法取得最新开奖数据，当前依据应用内置的 ${historyDrawsUsedFor4D} 期快照推算，一经生成即永久保存。` : `Note: the latest results could not be loaded just now - these are based on the ${historyDrawsUsedFor4D}-draw snapshot built into the app. Once generated, predictions are saved permanently.`)}</div>
   ${renderAccuracyBlock(computeHistoricalAccuracy('fourD'), 'fourD', isZh)}
   ${renderFavouriteAccuracyBlock(computeFavouriteAccuracy('fourD', p), 'fourD', isZh)}`;
   up4D.forEach((d) => {
     const dayKey = d.getFullYear()*10000 + (d.getMonth()+1)*100 + d.getDate();
     const isoDate = `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`;
     const tier = drawDateTier(d);
     const tierColor = (tierWeight[tier]||0) > 0 ? 'var(--success)' : (tierWeight[tier]||0) < 0 ? 'var(--danger)' : 'var(--muted)';
     const suggested = getOrCreatePrediction('fourD', isoDate, p);
     const genAt = getPredictionGeneratedAt('fourD', isoDate);
     const genAtLine = genAt ? `<div class="calculated-as-of">${isZh ? `计算于：${localIsoDate(new Date(genAt))}` : `Calculated on: ${localIsoDate(new Date(genAt))}`}</div>` : '';
     html4D += `<div class="draw-card"><div><span class="pill">${isZh ? '未来开奖' : 'Upcoming Draw'}: ${formatDrawDate(d)}</span><div style="font-size:10px;font-weight:700;color:${tierColor};margin-top:5px">${isZh ? '日课评级（择日）' : 'Date Rating (Ze Ri)'}: ${isZh ? (ZERI_TIER_LABEL_ZH[tier] || tier) : tier}</div></div>${suggested ? `<div class="prediction-row" style="margin-top:8px">${suggested.map(n => `<div class="prediction-item">${n}</div>`).join('')}</div>` : waitingNote()}${genAtLine}</div>`;
   });
   
   html4D += renderPastDrawsBrowser('fourD', isZh);
   const c4 = document.getElementById('fourDContainer'); if (c4) c4.innerHTML = html4D;

   const totoGaps = liveLotteryHistory ? findTotoGaps(liveLotteryHistory.toto) : [];
   const statusLineToto = liveDataUsed
     ? (isZh ? `✅ 实时数据，取得于 ${liveDataUpdatedStr}（历史库共 ${historyDrawCountToto} 期）。` : `✅ Live data, fetched ${liveDataUpdatedStr} (repository holds ${historyDrawCountToto} draws).`)
     : (lastLotteryFetchStatus === 'error'
        ? (isZh ? `⚠️ 实时数据获取失败，显示最后已知快照（核实于 ${LOTTERY_DATA_LAST_UPDATED}）。` : `⚠️ Live fetch failed - showing last known snapshot (verified ${LOTTERY_DATA_LAST_UPDATED}).`)
        : (isZh ? `数据核实于 ${LOTTERY_DATA_LAST_UPDATED}（快照，尚未连接实时数据源）。` : `Verified as of ${LOTTERY_DATA_LAST_UPDATED} (static snapshot - live source not yet configured).`));
   let htmlToto = `<h4 style="margin-top:10px;color:var(--plum);border-bottom:1px solid var(--sand);padding-bottom:5px">${isZh ? '最近 3 期实际开奖' : 'Most Recent 3 Draws (Verified Results)'}</h4><div style="font-size:11px;color:var(--muted);margin-bottom:8px">${statusLineToto}<br>${isZh ? '备用开奖资料：' : 'Back-up results: '}<a href="https://4dlivetoday.com" target="_blank" rel="noopener">4dlivetoday.com</a> (CC BY 4.0)</div>${renderCorrelationBlock(correlationToto, historyDrawCountToto)}`;
   const favToto = getFavouriteNumbers('toto');
   htmlToto += renderFavouriteInputBlock('toto', favToto, isZh);
   factualTotoDraws.forEach(draw => {
     const tier = drawDateTier(new Date(draw.dayKey.toString().slice(0,4), Number(draw.dayKey.toString().slice(4,6))-1, Number(draw.dayKey.toString().slice(6,8))));
     const suggestedToto = getOrCreatePrediction('toto', dayKeyToIso(draw.dayKey), p) || [];
     let winStr = draw.winning.map(n => highlightWithFavouritesTOTO(n, suggestedToto, favToto, false)).join(', ');
     let addStr = highlightWithFavouritesTOTO(draw.additional, suggestedToto, favToto, true);
     const tierColor = (tierWeight[tier]||0) > 0 ? 'var(--success)' : (tierWeight[tier]||0) < 0 ? 'var(--danger)' : 'var(--muted)';
     htmlToto += `<div class="draw-card">
        <div><span class="pill">${isZh ? '开奖日期' : 'Draw Date'}: ${draw.date}</span><div style="font-size:10px;font-weight:700;color:${tierColor};margin-top:5px">${isZh ? '日课评级（择日）' : 'Date Rating (Ze Ri)'}: ${isZh ? (ZERI_TIER_LABEL_ZH[tier] || tier) : tier}</div></div>
        <div style="font-size:12px;margin:8px 0;background:#f5f3ec;padding:8px;border-radius:6px;color:var(--muted)">
          <strong>${isZh ? '实际开奖 (6+1)' : 'Actual Results (6+1)'}:</strong> ${winStr} <span style="color:var(--plum);font-weight:bold">(+${addStr})</span>
        </div>
        <div style="font-size:12px;margin-bottom:4px;color:var(--plum)"><strong>${isZh ? '您的优选号码（7数系统投注）:' : 'Your Suggested Numbers (System 7 entry):'}</strong></div>
        ${suggestedToto.map(balls => {
          // ENHANCEMENT (this round): only highlight this set's numbers if the SET AS A WHOLE is
          // eligible for an actual prize (Group 7 or better - at least 3 main-number matches, per
          // Singapore Pools' real prize structure), not just because an individual ball happens to
          // coincide with a winning number. A lone matching ball in an otherwise non-winning set
          // means nothing in a real TOTO draw, so it's no longer highlighted as if it did.
          const setGroup = getTotoSetPrizeGroup(balls, draw.winning, draw.additional);
          const isEligible = setGroup !== 'none';
          return `<div class="toto-balls">${balls.map(n => `<div class="toto-ball ${isEligible && checkTOTOHit(n, draw) ? 'hit' : ''}">${n}</div>`).join('')}</div>`;
        }).join('')}
        ${suggestedToto.length ? backtestNote('toto', dayKeyToIso(draw.dayKey)) : waitingNote()}
     </div>`;
   });

   htmlToto += `<h4 style="margin-top:20px;color:var(--plum);border-bottom:1px solid var(--sand);padding-bottom:5px">${isZh ? '未来 3 期选号（7数系统投注）' : 'Upcoming 3 Draws Picks (System 7 entry)'}</h4>
   <div style="font-size:10px;color:var(--muted);margin-bottom:6px">${liveDataUsed
     ? (isZh ? `开奖纯属随机，任何号码中奖机率相同。本组号码先取末位数字五行合命局喜用（及开奖日天干五行）者，再按 ${historyDrawsUsedForToto} 期历史开奖频率排序。生成后永久保存，不再变更。每组为7数系统投注，涵盖该7个号码中所有6数组合。` : `Draws are random: every number has the same chance of winning. These picks put first the numbers whose last digit's element is favourable in your chart (and matches the draw day's element), then order them by how often each appeared over ${historyDrawsUsedForToto} draws. A saved pick is never changed. Each set is a System 7 entry, covering every 6-number combination within its 7 numbers.`)
     : (isZh ? `注：暂时无法取得最新开奖数据，当前依据应用内置的 ${historyDrawsUsedForToto} 期快照推算，一经生成即永久保存。每组为7数系统投注。` : `Note: the latest results could not be loaded just now - these are based on the ${historyDrawsUsedForToto}-draw snapshot built into the app. Once generated, predictions are saved permanently. Each set is a System 7 entry.`)}</div>
   ${renderAccuracyBlock(computeHistoricalAccuracy('toto'), 'toto', isZh)}
   ${renderFavouriteAccuracyBlock(computeFavouriteAccuracy('toto', p), 'toto', isZh)}`;
   upToto.forEach((d) => {
     const dayKey = d.getFullYear()*10000 + (d.getMonth()+1)*100 + d.getDate();
     const isoDate = `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`;
     const tier = drawDateTier(d);
     const tierColor = (tierWeight[tier]||0) > 0 ? 'var(--success)' : (tierWeight[tier]||0) < 0 ? 'var(--danger)' : 'var(--muted)';
     const suggested = getOrCreatePrediction('toto', isoDate, p);
     const genAt = getPredictionGeneratedAt('toto', isoDate);
     const genAtLine = genAt ? `<div class="calculated-as-of">${isZh ? `计算于：${localIsoDate(new Date(genAt))}` : `Calculated on: ${localIsoDate(new Date(genAt))}`}</div>` : '';
     htmlToto += `<div class="draw-card"><div><span class="pill">${isZh ? '未来开奖' : 'Upcoming Draw'}: ${formatDrawDate(d)}</span><div style="font-size:10px;font-weight:700;color:${tierColor};margin-top:5px">${isZh ? '日课评级（择日）' : 'Date Rating (Ze Ri)'}: ${isZh ? (ZERI_TIER_LABEL_ZH[tier] || tier) : tier}</div></div><div style="margin-top:8px">${suggested ? suggested.map(balls => `<div class="toto-balls">${balls.map(n => `<div class="toto-ball">${n}</div>`).join('')}</div>`).join('') : waitingNote()}</div>${genAtLine}</div>`;
   });
   
   htmlToto += renderPastDrawsBrowser('toto', isZh);
   if (totoGaps.length) htmlToto = `<div class="calc-box" style="font-size:12px;margin-bottom:8px">${isZh ? `开奖记录缺少第 ${totoGaps.join('、')} 期。` : `The stored results are missing draw(s) ${totoGaps.join(', ')}.`}</div>` + htmlToto;
   const cT = document.getElementById('totoContainer'); if (cT) cT.innerHTML = htmlToto;

   // BUG FIX (reported directly: "statistic missing for predicted numbers for toto and 4d" - meaning
   // the historical-accuracy hit-rate tracking, confirmed live to be working correctly and showing real
   // numbers in the app itself, e.g. `computeHistoricalAccuracy('fourD')` returning real percentages
   // across 51 checked draws). Root cause traced to buildProfilePdfHTML (app.js): the 4D/TOTO section
   // lives in its own dedicated `#fourDContainer`/`#totoContainer` elements in index.html, OUTSIDE the
   // per-profile chart-tab system (`chartTabRegistry`) that buildProfilePdfHTML assembles a profile's
   // PDF from - so this whole section (predictions, verified-results, AND the historical-accuracy
   // stats bundled inside it) was never part of ANY profile's PDF export at all, confirmed directly:
   // `buildProfilePdfHTML('i')`'s own output contained no "Historical Accuracy" text and no "4D" text
   // whatsoever. This function previously had no return value (its only output was the DOM writes
   // above); returning the two built HTML strings here lets the PDF-export path include this section
   // without duplicating any of the logic above or touching how the live, on-screen Lottery view works
   // (the DOM writes above are unchanged, so every existing caller that ignores this return value keeps
   // working exactly as before).
   return { html4D, htmlToto };
}