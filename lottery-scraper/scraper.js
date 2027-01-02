#!/usr/bin/env node
/**
 * lottery-scraper/scraper.js
 * ---------------------------------------------------------------------------
 * Builds and maintains a GROWING repository of Singapore Pools 4D/TOTO draw
 * results in history.json, rather than overwriting a single "latest draw"
 * snapshot each run. This is what makes a real metaphysics-vs-draw-date
 * correlation check possible (see engine-predictions.js's
 * computeMetaphysicsCorrelation()) - one draw at a time gives no historical
 * base to correlate against.
 *
 * WHAT EACH RUN DOES:
 *   1. Loads existing history.json if present (empty history on first run).
 *   2. BACKFILL (4D only, one-time-ish): fetches check4d.co's past-results
 *      table (~30-35 draws for the year) and merges in any dates not already
 *      present. This table only exposes 1st/2nd/3rd prizes (not the full
 *      Special/Consolation 23-number breakdown) - flagged per-entry as
 *      `full: false` so downstream code knows the limitation.
 *   3. LATEST (4D + TOTO, every run): fetches the live page for the current
 *      draw, which DOES have the full breakdown, and inserts/updates that
 *      date's entry as `full: true`.
 *   4. Writes the merged, deduplicated, newest-first history back out.
 *
 * HONESTY NOTES (same as before, still true):
 *   - Built from a text-extraction of check4d.co's pages, not raw HTML/DOM
 *     inspection - patterns are regex-based against structural text rather
 *     than CSS selectors I could not verify.
 *   - Not run against the live site from this development environment
 *     (no network access to check4d.co here) - treat the first Action run as
 *     the real test, and spot-check history.json afterward.
 *   - TOTO has no confirmed past-results table source, so its history only
 *     grows one draw per run (whenever a new draw happens) rather than being
 *     backfilled - it'll take a couple of months of scheduled runs to
 *     accumulate a meaningful TOTO sample. 4D backfills immediately.
 *
 * OUTPUT FORMAT (history.json):
 * {
 *   "lastUpdated": "2026-09-04T12:00:00.000Z",
 *   "source": "https://check4d.co/sgpools/",
 *   "fourD": [ { "isoDate", "date", "drawNo", "winning": [...3 or 23 numbers], "full": true|false }, ... newest first ],
 *   "toto":  [ { "isoDate", "date", "drawNo", "winning": [6 numbers], "additional": N }, ... newest first ]
 * }
 */

const fs = require('fs');
const path = require('path');
const HISTORY_PATH = path.join(__dirname, 'history.json');
const LIVE_URL = 'https://check4d.co/sgpools/';
const PAST_4D_URL = 'https://check4d.co/sgpools/past/';
// NO CAP: the user explicitly wants the repository to keep growing without ever dropping data, with
// a floor target of 1000+ draws per game as the history accumulates over time. sortAndTrim below only
// sorts (newest first) and deduplicates by date - it does not truncate.
const MIN_TARGET_DRAWS = 1000; // informational target, not enforced/truncated - see README for the honest timeline to reach this

const MONTH_ABBR = ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];
function formatIsoDate(isoDate, dayAbbr) {
  const [y, m, d] = isoDate.split('-').map(Number);
  return `${dayAbbr} ${d} ${MONTH_ABBR[m - 1]} ${y}`;
}

async function fetchPage(url) {
  const res = await fetch(url, { headers: { 'User-Agent': 'Mozilla/5.0 (compatible; IlluminateLotterySync/2.0; +https://github.com/)' } });
  if (!res.ok) {
    // DIAGNOSTIC FIX: include a snippet of the response body in the thrown error. A non-2xx status
    // alone doesn't distinguish "site is down", "URL is wrong", and "bot-blocked" (e.g. a Cloudflare
    // challenge or WAF block page, which often still returns a body worth seeing) - the snippet makes
    // the actual cause visible in the Action's logs instead of a bare status code.
    let bodySnippet = '';
    try { bodySnippet = (await res.text()).slice(0, 300); } catch (e) { /* body already consumed or unreadable - ignore */ }
    throw new Error(`Fetch failed: ${res.status} ${res.statusText} for ${url}${bodySnippet ? ` | Response body snippet: ${bodySnippet.replace(/\s+/g, ' ')}` : ''}`);
  }
  return res.text();
}

function htmlToText(html) {
  return html
    .replace(/<script[\s\S]*?<\/script>/gi, ' ')
    .replace(/<style[\s\S]*?<\/style>/gi, ' ')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&amp;/g, '&').replace(/&nbsp;/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function loadHistory() {
  if (!fs.existsSync(HISTORY_PATH)) return { fourD: [], toto: [] };
  try {
    const data = JSON.parse(fs.readFileSync(HISTORY_PATH, 'utf8'));
    return { fourD: data.fourD || [], toto: data.toto || [] };
  } catch (e) {
    console.warn('Could not parse existing history.json, starting fresh:', e.message);
    return { fourD: [], toto: [] };
  }
}

function mergeEntry(list, entry) {
  const idx = list.findIndex(e => e.isoDate === entry.isoDate);
  if (idx === -1) { list.push(entry); return; }
  // Prefer the fuller record if we already have one for this date (e.g. backfill giving 1st/2nd/3rd
  // only, then a later live-page fetch supplying the full 23-number breakdown for the same date).
  const existing = list[idx];
  const existingIsFuller = (existing.winning || []).length >= (entry.winning || []).length;
  if (!existingIsFuller) list[idx] = entry;
}

function sortAndTrim(list) {
  // "Trim" is a misnomer kept for minimal diff - this NEVER drops entries, per the requirement that
  // the repository keeps growing without losing any data. It only sorts (newest first) and relies on
  // mergeEntry's isoDate matching to prevent duplicate dates from ever being added in the first place.
  list.sort((a, b) => b.isoDate.localeCompare(a.isoDate));
  return list;
}

// ---- 4D past-results table backfill ----
function parsePast4DTable(text) {
  // Matches rows like: "2026-09-02 Wed 5530/26 1st 4125 · 2nd 8603 · 3rd 3798"
  const rowRegex = /(\d{4}-\d{2}-\d{2})\s+([A-Za-z]{3})\s+(\d+\/\d+)\s+1st\s+(\d{4})[^0-9]+2nd\s+(\d{4})[^0-9]+3rd\s+(\d{4})/g;
  const entries = [];
  let m;
  while ((m = rowRegex.exec(text)) !== null) {
    const [, isoDate, dayAbbr, drawNo, p1, p2, p3] = m;
    entries.push({ isoDate, date: formatIsoDate(isoDate, dayAbbr), drawNo, winning: [p1, p2, p3], full: false });
  }
  return entries;
}

// ---- Live page: full breakdown for the current draw ----
// `isoDateHint` is only for the per-date pages (past/YYYY-MM-DD/), whose header differs from the live page's: they read
// "Singapore 4D result for Saturday, 14 November 2026 (14/11/2026) - draw 5561/26." instead of "Draw 5562/26 Sun 2026-11-15".
// The old parser only knew the live header, so every attempt to upgrade a partial draw from its own page threw and was silently
// swallowed - which is why dozens of draws stayed at 1st/2nd/3rd only. The hint is cross-checked against the page's own
// "(dd/mm/yyyy)" date so a redirected or wrong page can never be merged under the wrong date.
function parseFourDLive(text, isoDateHint) {
  let drawNo, dayAbbr, isoDate, afterDraw;
  const drawMatch = text.match(/Draw\s+(\d+\/\d+)\s*([A-Za-z]{3})\s+(\d{4}-\d{2}-\d{2})/);
  if (drawMatch) {
    [, drawNo, dayAbbr, isoDate] = drawMatch;
    afterDraw = text.slice(drawMatch.index);
  } else if (isoDateHint) {
    const m = text.match(/\bdraw\s+(\d+\/\d+)/i);
    if (!m) throw new Error('Could not locate 4D draw header');
    const [y, mo, d] = isoDateHint.split('-');
    if (!text.includes(`(${d}/${mo}/${y})`)) throw new Error('Per-date page does not show the requested date ' + isoDateHint);
    drawNo = m[1]; isoDate = isoDateHint;
    dayAbbr = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'][new Date(isoDateHint + 'T00:00:00Z').getUTCDay()];
    afterDraw = text.slice(m.index);
  } else {
    throw new Error('Could not locate 4D draw header');
  }

  const onest = afterDraw.match(/1st[^\d]*(\d{4})/);
  const twond = afterDraw.match(/2nd[^\d]*(\d{4})/);
  const threerd = afterDraw.match(/3rd[^\d]*(\d{4})/);
  if (!onest || !twond || !threerd) throw new Error('Could not locate 4D 1st/2nd/3rd prize numbers');

  // BUG FIX (reported: "why are the results for consolation numbers for 4D not showing?"): check4d.co renamed the second block from
  // "Special" to "Starter" (Singapore Pools' current name; each label is now followed by its Chinese name, e.g. "Starter 入围奖").
  // This regex only knew "Special", so it found NO starters, and the 10 consolation numbers then landed in the starter positions
  // (winning[3..12]) - the app showed them as Starters and had nothing left for Consolation. Both names are now accepted.
  // SAFETY: a draw is recorded as FULL only when BOTH blocks yield exactly 10 numbers. Anything else keeps just the verified top
  // three (full:false, so a later run retries it) - a half-parsed block must never be stored where it shifts prize positions.
  // Each block's numbers are read only up to the next Latin-letter label ("Consolation", "Singapore", "Thu"...), so a short block can
  // never run on into its neighbour or pick up an unrelated 4-digit number such as the next game's draw number.
  const blockNumbers = (labelRe) => {
    const m = afterDraw.match(labelRe);
    if (!m) return [];
    const rest = afterDraw.slice(m.index + m[0].length);
    const cut = rest.search(/[A-Za-z]{3,}/);
    return (cut === -1 ? rest : rest.slice(0, cut)).match(/(?<!\d)\d{4}(?!\d)/g) || [];
  };
  const starters = blockNumbers(/Starter|Special/);
  const consolation = blockNumbers(/Consolation/);

  const isFull = starters.length === 10 && consolation.length === 10;
  const winning = isFull ? [onest[1], twond[1], threerd[1], ...starters, ...consolation] : [onest[1], twond[1], threerd[1]];
  return { isoDate, date: formatIsoDate(isoDate, dayAbbr), drawNo, winning, full: isFull };
}
// BUG FIX: this parser works on ANY page with the "Draw NNNN/YY Day YYYY-MM-DD ... 1st/2nd/3rd ...
// Special ... Consolation ..." format - it isn't actually specific to the live page, just named after
// its original use. Individual past-date pages (https://check4d.co/sgpools/past/YYYY-MM-DD/) are
// presumed to share this same per-draw layout (unconfirmed - see fetchFullDetailForDate below), so
// this same function is reused rather than duplicated for that case.
const parseFourDFullBreakdown = (text, isoDateHint) => parseFourDLive(text, isoDateHint);

// ENHANCEMENT (this round): the past-results TABLE only ever gives 1st/2nd/3rd for historical dates
// (that's all it exposes), which is why browsing an older date previously showed "partial data" -
// an honest reflection of a real data limitation, not a display bug. This function attempts to
// upgrade specific historical dates to the FULL 23-number breakdown by fetching that date's own page,
// on the (unverified, best-effort) assumption that check4d.co exposes one page per past date in the
// same format as the live page. Returns null (not thrown) on any failure, so a bad guess at this URL
// pattern degrades to "still partial" rather than breaking the run.
async function fetchFullDetailForDate(isoDate) {
  try {
    const html = await fetchPage(`https://check4d.co/sgpools/past/${isoDate}/`);
    return parseFourDFullBreakdown(htmlToText(html), isoDate);
  } catch (e) {
    return null;
  }
}

function parseTotoLive(text) {
  const totoSectionIdx = text.search(/Toto/i);
  if (totoSectionIdx === -1) throw new Error('Could not locate TOTO section');
  const totoText = text.slice(totoSectionIdx);
  const drawMatch = totoText.match(/Draw\s+(\d+)\s*([A-Za-z]{3})\s+(\d{4}-\d{2}-\d{2})/);
  if (!drawMatch) throw new Error('Could not locate TOTO draw header');
  const [, drawNo, dayAbbr, isoDate] = drawMatch;
  const afterDraw = totoText.slice(drawMatch.index);

  const numsMatch = afterDraw.match(/((?:\d{1,2}\D{0,3}){6})\+\s*(\d{1,2})/);
  if (!numsMatch) throw new Error('Could not locate TOTO winning numbers');
  const winning = (numsMatch[1].match(/\d{1,2}/g) || []).map(Number).slice(0, 6);
  const additional = Number(numsMatch[2]);
  if (winning.length !== 6 || Number.isNaN(additional)) throw new Error('TOTO number parsing produced an unexpected shape');

  return { isoDate, date: formatIsoDate(isoDate, dayAbbr), drawNo, winning, additional };
}

// Backup for TOTO only: 4dlivetoday.com, whose data is licensed CC BY 4.0 (credited in the app). It is used to add draws
// check4d.co has not shown, never to change one already stored.
const BACKUP_TOTO_URL = 'https://4dlivetoday.com/api/v1/games/sg_toto?limit=30';
function parseBackupToto(json) {
  const DAY = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
  const results = (json && json.data && json.data.results) || [];
  return results.map((r) => {
    const winning = (r.numbers || []).map(Number), additional = Number((r.bonus || [])[0]);
    const all = [...winning, additional];
    const valid = /^\d+$/.test(String(r.draw_no)) && /^\d{4}-\d{2}-\d{2}$/.test(String(r.date)) && winning.length === 6
      && all.every((n) => Number.isInteger(n) && n >= 1 && n <= 49) && new Set(all).size === 7;
    if (!valid) return null;
    const day = DAY[new Date(r.date + 'T00:00:00Z').getUTCDay()];
    return { isoDate: r.date, date: formatIsoDate(r.date, day), drawNo: String(r.draw_no), winning, additional, source: '4dlivetoday.com' };
  }).filter(Boolean);
}
// Adds the backup's draws that are missing by both draw number and date, no older than the oldest draw already stored.
function fillTotoFromBackup(list, draws) {
  const oldest = list.reduce((o, d) => (!o || d.isoDate < o ? d.isoDate : o), '');
  const added = draws.filter((d) => d.isoDate >= oldest && !list.some((e) => e.isoDate === d.isoDate || String(e.drawNo) === d.drawNo));
  list.push(...added);
  return added;
}

async function main() {
  const history = loadHistory();

  console.log('Fetching 4D past-results table:', PAST_4D_URL);
  try {
    const pastHtml = await fetchPage(PAST_4D_URL);
    const pastEntries = parsePast4DTable(htmlToText(pastHtml));
    console.log(`Backfill found ${pastEntries.length} 4D entries in the past-results table (current year).`);
    if (pastEntries.length === 0) {
      // Fetched successfully (no HTTP error) but found zero matching rows - almost certainly means
      // the table's HTML structure no longer matches parsePast4DTable's regex. Dump a diagnostic
      // snippet so this is visible without needing a separate debugging round-trip.
      console.warn('DIAGNOSTIC - 4D backfill fetched OK but matched 0 rows. First 500 chars of page text:', htmlToText(pastHtml).slice(0, 500));
    }
    pastEntries.forEach(e => mergeEntry(history.fourD, e));
  } catch (e) {
    console.warn('4D backfill failed (non-fatal, continuing with live-page fetch only):', e.message);
  }

  // BEST-EFFORT prior-year backfill: reaching the requested 1000-draw floor from a single year's
  // ~35 entries would take years of scheduled runs. check4d.co's past-results page URL did not
  // confirm a documented year-archive pattern during development (no multi-year link was found), so
  // these are speculative guesses at a few plausible URL shapes, tried defensively - each one that
  // 404s or doesn't parse is skipped silently (logged, not fatal) rather than breaking the run. If
  // none of these work for your setup, the repository still reaches 1000+ over time through organic
  // accumulation, since nothing already stored is ever dropped (see sortAndTrim above).
  const currentYear = new Date().getFullYear();
  for (let yearsBack = 1; yearsBack <= 8; yearsBack++) {
    const year = currentYear - yearsBack;
    const candidateUrls = [
      `https://check4d.co/sgpools/past/${year}/`,
      `https://check4d.co/sgpools/past/?year=${year}`
    ];
    let succeededThisYear = false;
    for (const url of candidateUrls) {
      try {
        const html = await fetchPage(url);
        const entries = parsePast4DTable(htmlToText(html));
        // BUG FIX: check4d.co silently ignores the ?year=/  /YYYY/ query and just returns the current
        // year's default page for every URL tried - confirmed by a real run where "2025", "2024",
        // ..."2018" all reported the exact same 37 entries. Without this check, that gets logged as 8
        // false "successes" and wastefully re-merges the SAME current-year rows repeatedly (harmless
        // since mergeEntry dedupes by date, but misleading). Only count this as real backfill data if
        // at least one returned entry's date actually falls in the requested year.
        const entriesActuallyInYear = entries.filter(e => e.isoDate.startsWith(String(year)));
        if (entriesActuallyInYear.length > 0) {
          console.log(`Prior-year backfill (${year}) via ${url}: found ${entriesActuallyInYear.length} entries actually dated in ${year}.`);
          entriesActuallyInYear.forEach(e => mergeEntry(history.fourD, e));
          succeededThisYear = true;
          break;
        } else if (entries.length > 0) {
          console.log(`Prior-year backfill (${year}) via ${url}: page returned ${entries.length} entries, but none were actually dated in ${year} - this URL pattern doesn't really filter by year on this site (it's just serving the default/current-year page), so this is NOT counted as a real success.`);
        }
      } catch (e) {
        // Expected to fail if this URL pattern isn't real for this site - not logged as a warning
        // per-attempt to avoid noisy logs; see the summary log after this loop instead.
      }
    }
    if (!succeededThisYear) {
      console.log(`Prior-year backfill (${year}): no working URL pattern found - skipping (this is expected, check4d.co does not appear to have a real multi-year archive; see README).`);
      break; // stop trying earlier years once one fails, since they're unlikely to work if this one didn't
    }
  }


  console.log('Fetching live page:', LIVE_URL);
  // BUG 5 FIX: this fetch previously had NO try/catch around it at all - if it threw for ANY reason
  // (network error, timeout, or the site blocking/challenging the request), the exception propagated
  // all the way to main()'s outer .catch(), which calls process.exit(1) BEFORE history.json is ever
  // written - discarding any successfully-gathered backfill data from the steps above, and leaving no
  // trace of WHY in a form that's easy to diagnose. Wrapping this fetch (and logging a body/diagnostic
  // snippet on failure) means: (a) a live-fetch failure no longer wipes out otherwise-good backfill
  // data, and (b) the next run's logs will show, in plain text, whether the problem is a network
  // issue, an HTTP error with a body snippet (e.g. a bot-block/challenge page), or a successfully
  // fetched page whose structure no longer matches what parseFourDLive/parseTotoLive expect.
  let liveText = null;
  try {
    liveText = htmlToText(await fetchPage(LIVE_URL));
  } catch (e) {
    console.warn('Live page fetch failed entirely (non-fatal if backfill already gathered data):', e.message);
  }

  if (liveText) {
    try {
      const fourDLive = parseFourDLive(liveText);
      mergeEntry(history.fourD, fourDLive);
    } catch (e) {
      console.warn('Live 4D parse failed (non-fatal if backfill already succeeded):', e.message);
      // DIAGNOSTIC FIX: dump a chunk of the actually-fetched page text so a page-structure change is
      // immediately visible in the logs, rather than needing a second round-trip just to see what
      // check4d.co's HTML looks like now. This is the single most useful line for diagnosing "the
      // scraper ran, no errors on the fetch itself, but couldn't find what it expected."
      console.warn('DIAGNOSTIC - first 500 chars of fetched live page text:', liveText.slice(0, 500));
    }

    try {
      const totoLive = parseTotoLive(liveText);
      mergeEntry(history.toto, totoLive);
    } catch (e) {
      console.warn('Live TOTO parse failed:', e.message);
    }
  }

  // ENHANCEMENT (this round): gradually upgrade backfilled ("partial", 1st/2nd/3rd only) 4D entries
  // to the full 23-number breakdown by fetching each date's own page. Capped per run (rather than
  // attempting all of them at once) to keep run time and request volume reasonable - at this rate the
  // existing ~37-entry backfill fully upgrades within a handful of scheduled runs (a few days), and
  // new backfilled dates added later get the same treatment on subsequent runs. Every attempt is
  // best-effort: a failure just leaves that entry as "partial" (honestly labelled), it never breaks
  // the run.
  const UPGRADE_BATCH_SIZE = 10;
  const partialEntries = history.fourD.filter(e => !e.full).slice(0, UPGRADE_BATCH_SIZE);
  if (partialEntries.length > 0) {
    console.log(`Attempting to upgrade ${partialEntries.length} partial 4D entries to full breakdowns...`);
    let upgradedCount = 0;
    for (const entry of partialEntries) {
      const full = await fetchFullDetailForDate(entry.isoDate);
      if (full && full.full) {
        mergeEntry(history.fourD, full);
        upgradedCount++;
      }
    }
    console.log(`Upgraded ${upgradedCount}/${partialEntries.length} partial entries to full this run (any remaining will be retried on future runs).`);
  }

  try {
    const added = fillTotoFromBackup(history.toto, parseBackupToto(JSON.parse(await fetchPage(BACKUP_TOTO_URL))));
    if (added.length) console.log(`Backup source added TOTO draw(s) ${added.map((d) => d.drawNo).join(', ')}.`);
  } catch (e) {
    console.warn('Backup TOTO fetch failed (non-fatal):', e.message);
  }

  history.fourD = sortAndTrim(history.fourD);
  history.toto = sortAndTrim(history.toto);

  if (history.fourD.length === 0 && history.toto.length === 0) {
    throw new Error('Sanity check failed: ended up with zero entries for both games (backfill AND live fetch both produced nothing) - refusing to write an empty history.json. Check the warnings above for the specific fetch/parse failures.');
  }

  const output = {
    lastUpdated: new Date().toISOString(),
    source: LIVE_URL + ' (TOTO backup: 4dlivetoday.com, CC BY 4.0)',
    fourD: history.fourD,
    toto: history.toto
  };
  fs.writeFileSync(HISTORY_PATH, JSON.stringify(output, null, 2));
  console.log(`Wrote ${HISTORY_PATH}: ${history.fourD.length} 4D draws (${history.fourD.filter(e=>e.full).length} full), ${history.toto.length} TOTO draws.`);
  if (history.fourD.length < MIN_TARGET_DRAWS) console.log(`4D repository is at ${history.fourD.length}/${MIN_TARGET_DRAWS} draws toward the target - will keep growing on every future run, nothing is ever dropped.`);
  if (history.toto.length < MIN_TARGET_DRAWS) console.log(`TOTO repository is at ${history.toto.length}/${MIN_TARGET_DRAWS} draws toward the target - will keep growing on every future run, nothing is ever dropped.`);
}

// Missing TOTO draws, seen as a jump in the draw numbers (newest first), e.g. ['4154-4213'].
function findTotoGaps(draws) {
  const numbers = (draws || []).map((d) => Number(d.drawNo)).filter(Number.isFinite).sort((a, b) => a - b);
  return numbers.slice(1).map((n, i) => [numbers[i] + 1, n - 1]).filter(([from, to]) => to >= from)
    .map(([from, to]) => (from === to ? String(from) : `${from}-${to}`));
}

// Exported for tests/test_lottery_scraper_parse.js; the scrape itself only runs when this file is executed directly.
module.exports = { parseFourDLive, parsePast4DTable, htmlToText, mergeEntry, findTotoGaps, parseBackupToto, fillTotoFromBackup };
if (require.main === module) {
  main().catch(err => {
    console.error('Scrape failed:', err.message);
    process.exit(1);
  });
}
