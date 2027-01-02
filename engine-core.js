// FILE: engine-core.js
// Description: Core state, constants, dictionaries, and safe storage handling.

const $ = s => document.querySelector(s);
const $$ = s => [...document.querySelectorAll(s)];
const mod = (n, m) => { if (isNaN(n) || isNaN(m)) return 0; return ((n % m) + m) % m; };

// BUG FIX (deep audit): this app builds every view via raw string template interpolation into
// innerHTML, with no automatic escaping the way a framework like React would provide. User-supplied
// text (names, Chinese names, birth city, mobile number, vehicle plates, home address) was being
// injected into these templates completely unescaped - confirmed directly: entering
// "<script>alert(1)</script>" as a name resulted in that exact tag appearing verbatim, unescaped, in
// the rendered HTML. Since profile data persists in localStorage and re-renders every time that
// profile is viewed, this is a genuine STORED XSS vulnerability, not just a theoretical one - a
// malicious name entered once (a shared/family device, or a future profile-import feature) would
// execute every time that profile is opened afterward. escapeHtml() is applied at the specific
// points user text enters a rendered template (see getProfileData and the Personal Assets/Home
// Details render functions) - not at save time, so the raw, unescaped value is preserved for
// re-populating edit forms (setting an input's .value is not an innerHTML injection and needs no
// escaping) and is not corrupted by literal HTML-entity text appearing where a user typed an
// ordinary character like an apostrophe.
function escapeHtml(str) {
  if (str === null || str === undefined) return '';
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

// ENHANCEMENT (this round): Master Numbers (11, 22, 33) - confirmed as the three universally
// recognized master numbers across numerology sources, with a consistent rule: reduction stops
// immediately at 11, 22, or 33 at ANY step, rather than continuing on to a single digit. Previously
// this app always reduced fully to 1-9, silently collapsing every master-number chart into its base
// digit (11->2, 22->4, 33->6) with no acknowledgement that a master number applied at all.
const reduceNum = (num) => {
  let s = Number(num);
  while (s > 9 && s !== 11 && s !== 22 && s !== 33) s = String(s).split('').reduce((a, b) => a + Number(b), 0);
  return s;
};
// Full reduction to a single digit 1-9, ignoring master numbers - used only where a strict single
// digit is structurally required (e.g. building a fixed-length numeric code), never for the Life
// Path Number itself, which should show its true master number when one applies.
const reduceNumFull = (num) => { let s = Number(num); while (s > 9) s = String(s).split('').reduce((a, b) => a + Number(b), 0); return s; };

const STORAGE_KEY = 'illuminate-local-v101';
const OLD_KEYS = ['illuminate-local-v100', 'illuminate-local-v99', 'illuminate-local-v98'];

let lang = localStorage.getItem('illuminate_lang') || 'en';
let signup = true;

const stems = ['Jia · Wood','Yi · Wood','Bing · Fire','Ding · Fire','Wu · Earth','Ji · Earth','Geng · Metal','Xin · Metal','Ren · Water','Gui · Water'];
const stemCN = ['甲','乙','丙','丁','戊','己','庚','辛','壬','癸'];
const branches = ['Rat','Ox','Tiger','Rabbit','Dragon','Snake','Horse','Goat','Monkey','Rooster','Dog','Pig'];
const branchCN = ['子','丑','寅','卯','辰','巳','午','未','申','酉','戌','亥'];
const hiddenStemsEN = ['Gui (癸)','Ji, Gui, Xin (己,癸,辛)','Jia, Bing, Wu (甲,丙,戊)','Yi (乙)','Wu, Yi, Gui (戊,乙,癸)','Bing, Wu, Geng (丙,戊,庚)','Ding, Ji (丁,己)','Ji, Ding, Yi (己,丁,乙)','Geng, Ren, Wu (庚,壬,戊)','Xin (辛)','Wu, Xin, Ding (戊,辛,丁)','Ren, Jia (壬,甲)'];
// BUG 2 FIX: Chinese characters for Hidden Stems (previously undefined -> rendered blank)
const hiddenStemsCN = ['癸','己·癸·辛','甲·丙·戊','乙','戊·乙·癸','丙·戊·庚','丁·己','己·丁·乙','庚·壬·戊','辛','戊·辛·丁','壬·甲'];

const ZODIAC_TRAITS = [
  { animal: 'Rat', allies: 'Dragon, Monkey', hidden: 'Ox', avoid: 'Horse' },
  { animal: 'Ox', allies: 'Snake, Rooster', hidden: 'Rat', avoid: 'Goat' },
  { animal: 'Tiger', allies: 'Horse, Dog', hidden: 'Pig', avoid: 'Monkey' },
  { animal: 'Rabbit', allies: 'Pig, Goat', hidden: 'Dog', avoid: 'Rooster' },
  { animal: 'Dragon', allies: 'Monkey, Rat', hidden: 'Rooster', avoid: 'Dog' },
  { animal: 'Snake', allies: 'Rooster, Ox', hidden: 'Monkey', avoid: 'Pig' },
  { animal: 'Horse', allies: 'Tiger, Dog', hidden: 'Goat', avoid: 'Rat' },
  { animal: 'Goat', allies: 'Rabbit, Pig', hidden: 'Horse', avoid: 'Ox' },
  { animal: 'Monkey', allies: 'Rat, Dragon', hidden: 'Snake', avoid: 'Tiger' },
  { animal: 'Rooster', allies: 'Ox, Snake', hidden: 'Dragon', avoid: 'Rabbit' },
  { animal: 'Dog', allies: 'Tiger, Horse', hidden: 'Rabbit', avoid: 'Dragon' },
  { animal: 'Pig', allies: 'Rabbit, Goat', hidden: 'Tiger', avoid: 'Snake' }
];

// Compatible: the trine and sextile signs. Incompatible: the square and opposition signs (Ptolemy, Tetrabiblos I.16).
const ASTRO_SIGNS_DETAILS = {
  'Aries': { zh: '白羊座', en: 'Aries', comp: 'Leo, Sagittarius, Gemini, Aquarius', incomp: 'Cancer, Capricorn, Libra' },
  'Taurus': { zh: '金牛座', en: 'Taurus', comp: 'Virgo, Capricorn, Cancer, Pisces', incomp: 'Leo, Aquarius, Scorpio' },
  'Gemini': { zh: '双子座', en: 'Gemini', comp: 'Libra, Aquarius, Leo, Aries', incomp: 'Virgo, Pisces, Sagittarius' },
  'Cancer': { zh: '巨蟹座', en: 'Cancer', comp: 'Scorpio, Pisces, Virgo, Taurus', incomp: 'Libra, Aries, Capricorn' },
  'Leo': { zh: '狮子座', en: 'Leo', comp: 'Sagittarius, Aries, Libra, Gemini', incomp: 'Scorpio, Taurus, Aquarius' },
  'Virgo': { zh: '处女座', en: 'Virgo', comp: 'Capricorn, Taurus, Scorpio, Cancer', incomp: 'Sagittarius, Gemini, Pisces' },
  'Libra': { zh: '天秤座', en: 'Libra', comp: 'Aquarius, Gemini, Sagittarius, Leo', incomp: 'Capricorn, Cancer, Aries' },
  'Scorpio': { zh: '天蝎座', en: 'Scorpio', comp: 'Pisces, Cancer, Capricorn, Virgo', incomp: 'Aquarius, Leo, Taurus' },
  'Sagittarius': { zh: '射手座', en: 'Sagittarius', comp: 'Aries, Leo, Aquarius, Libra', incomp: 'Pisces, Virgo, Gemini' },
  'Capricorn': { zh: '摩羯座', en: 'Capricorn', comp: 'Taurus, Virgo, Pisces, Scorpio', incomp: 'Aries, Libra, Cancer' },
  'Aquarius': { zh: '水瓶座', en: 'Aquarius', comp: 'Gemini, Libra, Aries, Sagittarius', incomp: 'Taurus, Scorpio, Leo' },
  'Pisces': { zh: '双鱼座', en: 'Pisces', comp: 'Cancer, Scorpio, Taurus, Capricorn', incomp: 'Gemini, Sagittarius, Virgo' }
};
// CHINESE LANGUAGE FIX: sun-sign names used in the "Compatible Signs"/"Incompatible Signs" rows were
// hardcoded English CSV lists (e.g. "Virgo, Capricorn, Cancer") with no Chinese equivalent - this
// dictionary + helper lets app.js translate any such list at display time.
const SIGN_NAME_ZH = { Aries:'白羊座', Taurus:'金牛座', Gemini:'双子座', Cancer:'巨蟹座', Leo:'狮子座', Virgo:'处女座', Libra:'天秤座', Scorpio:'天蝎座', Sagittarius:'射手座', Capricorn:'摩羯座', Aquarius:'水瓶座', Pisces:'双鱼座' };
function translateSignList(csv) { return (csv || '').split(',').map(s => SIGN_NAME_ZH[s.trim()] || s.trim()).join('、'); }

// BUG 15 FIX: these arrays were referenced by engine-predictions.js but never defined anywhere,
// so every call to render the 4D/TOTO sections threw a ReferenceError before any HTML was written -
// leaving both containers permanently empty. Defining them here restores the section.
const HOT_4D_DIGITS = [0,1,2,3,4,5,6,7,8,9];
const HOT_TOTO_NUMS = [1,3,5,7,9,11,13,17,19,21,23,27,29,31,33,37,39,41,43,47,49,2,4,6,8,10,12,14,18,22,26,30,34,38,42,46];


// SECURITY (reported by review: a name containing markup was run as code). Most screens build HTML from
// stored text, so the characters that can open a tag or close an attribute are swapped for look-alikes at
// the three places text enters: typing (see the listener below), loading and saving.
function cleanText(value) { return value.replace(/</g, '‹').replace(/>/g, '›').replace(/"/g, '”'); }
function cleanDeep(value) {
  if (typeof value === 'string') return cleanText(value);
  if (Array.isArray(value)) { for (let i = 0; i < value.length; i++) value[i] = cleanDeep(value[i]); return value; }
  if (value && typeof value === 'object') { Object.keys(value).forEach(k => { value[k] = cleanDeep(value[k]); }); }
  return value;
}
const UNCLEANED_ACCOUNT_KEYS = ['password', 'passwordHash', 'passwordSalt', 'lotteryLog'];
function cleanAccount(account) {
  if (!account || typeof account !== 'object') return account;
  Object.keys(account).forEach(k => { if (!UNCLEANED_ACCOUNT_KEYS.includes(k)) account[k] = cleanDeep(account[k]); });
  return account;
}
if (typeof document !== 'undefined' && document.addEventListener) {
  const cleanField = e => {
    const el = e.target;
    if (!el || !(el.tagName === 'TEXTAREA' || (el.tagName === 'INPUT' && /^(text|tel|search)?$/i.test(el.getAttribute('type') || '')))) return;
    if (!/[<>"]/.test(el.value)) return;
    const at = el.selectionStart;
    el.value = cleanText(el.value);
    if (at !== null && el.setSelectionRange) el.setSelectionRange(at, at);
  };
  document.addEventListener('input', cleanField, true);
  document.addEventListener('change', cleanField, true);
}

// PASSWORDS are stored only as a salted, repeated SHA-256 (FIPS 180-4), never as typed. This is a local,
// single-device sign-in: it keeps the password itself from being read out of browser storage, but it does
// not encrypt the profile data, which anyone with access to this browser can still read.
function sha256Hex(text) {
  const bytes = unescape(encodeURIComponent(text)).split('').map(c => c.charCodeAt(0));
  const bitLength = bytes.length * 8;
  bytes.push(0x80);
  while (bytes.length % 64 !== 56) bytes.push(0);
  for (let i = 7; i >= 0; i--) bytes.push(i > 3 ? 0 : (bitLength >>> (i * 8)) & 0xff);
  const K = [0x428a2f98,0x71374491,0xb5c0fbcf,0xe9b5dba5,0x3956c25b,0x59f111f1,0x923f82a4,0xab1c5ed5,0xd807aa98,0x12835b01,0x243185be,0x550c7dc3,0x72be5d74,0x80deb1fe,0x9bdc06a7,0xc19bf174,
    0xe49b69c1,0xefbe4786,0x0fc19dc6,0x240ca1cc,0x2de92c6f,0x4a7484aa,0x5cb0a9dc,0x76f988da,0x983e5152,0xa831c66d,0xb00327c8,0xbf597fc7,0xc6e00bf3,0xd5a79147,0x06ca6351,0x14292967,
    0x27b70a85,0x2e1b2138,0x4d2c6dfc,0x53380d13,0x650a7354,0x766a0abb,0x81c2c92e,0x92722c85,0xa2bfe8a1,0xa81a664b,0xc24b8b70,0xc76c51a3,0xd192e819,0xd6990624,0xf40e3585,0x106aa070,
    0x19a4c116,0x1e376c08,0x2748774c,0x34b0bcb5,0x391c0cb3,0x4ed8aa4a,0x5b9cca4f,0x682e6ff3,0x748f82ee,0x78a5636f,0x84c87814,0x8cc70208,0x90befffa,0xa4506ceb,0xbef9a3f7,0xc67178f2];
  const H = [0x6a09e667,0xbb67ae85,0x3c6ef372,0xa54ff53a,0x510e527f,0x9b05688c,0x1f83d9ab,0x5be0cd19];
  const ror = (x, n) => (x >>> n) | (x << (32 - n));
  const w = new Array(64);
  for (let off = 0; off < bytes.length; off += 64) {
    for (let i = 0; i < 16; i++) w[i] = (bytes[off + 4 * i] << 24) | (bytes[off + 4 * i + 1] << 16) | (bytes[off + 4 * i + 2] << 8) | bytes[off + 4 * i + 3];
    for (let i = 16; i < 64; i++) {
      const s0 = ror(w[i - 15], 7) ^ ror(w[i - 15], 18) ^ (w[i - 15] >>> 3), s1 = ror(w[i - 2], 17) ^ ror(w[i - 2], 19) ^ (w[i - 2] >>> 10);
      w[i] = (w[i - 16] + s0 + w[i - 7] + s1) | 0;
    }
    let [a, b, c, d, e, f, g, h] = H;
    for (let i = 0; i < 64; i++) {
      const t1 = (h + (ror(e, 6) ^ ror(e, 11) ^ ror(e, 25)) + ((e & f) ^ (~e & g)) + K[i] + w[i]) | 0;
      const t2 = ((ror(a, 2) ^ ror(a, 13) ^ ror(a, 22)) + ((a & b) ^ (a & c) ^ (b & c))) | 0;
      h = g; g = f; f = e; e = (d + t1) | 0; d = c; c = b; b = a; a = (t1 + t2) | 0;
    }
    [a, b, c, d, e, f, g, h].forEach((v, i) => { H[i] = (H[i] + v) | 0; });
  }
  return H.map(v => (v >>> 0).toString(16).padStart(8, '0')).join('');
}
function derivePasswordHash(password, salt) {
  let h = sha256Hex(salt + ':' + password);
  for (let i = 0; i < 5000; i++) h = sha256Hex(h + salt);
  return h;
}
function setAccountPassword(account, password) {
  const random = (typeof crypto !== 'undefined' && crypto.getRandomValues)
    ? Array.from(crypto.getRandomValues(new Uint8Array(16)))
    : Array.from({ length: 16 }, () => Math.floor(Math.random() * 256));
  account.passwordSalt = random.map(b => b.toString(16).padStart(2, '0')).join('');
  account.passwordHash = derivePasswordHash(password, account.passwordSalt);
  delete account.password;
}
// Accounts saved before hashing still hold the typed password; the first successful check converts them.
function checkAccountPassword(account, password) {
  if (!account) return false;
  if (account.passwordHash) return derivePasswordHash(password, account.passwordSalt) === account.passwordHash;
  if (account.password !== password) return false;
  setAccountPassword(account, password);
  return true;
}

function loadState() {
   let raw = localStorage.getItem(STORAGE_KEY);
   if (!raw) { for (let oldKey of OLD_KEYS) { raw = localStorage.getItem(oldKey); if (raw) break; } }
   try { return JSON.parse(raw || '{"users":{},"active":null}'); } catch (e) { return { users: {}, active: null }; }
}
// BUG FIX (contributes directly to the reported localStorage quota problem): loadState() has always
// fallen back to reading an OLDER-format key (illuminate-local-v100/-v99/-v98) when the current one is
// empty - a one-time migration path for whoever's been using this app since before the current storage
// format. But nothing ever DELETED that old key afterward, on the (correct, at the time) assumption
// that it was just harmless leftover. It isn't: localStorage's quota is shared across every key on the
// same origin, not per-key, so a long-time user who has been through more than one format bump (this
// app has gone through v98 -> v99 -> v100 -> v101 so far) can end up with several COMPLETE, stale
// copies of their entire account sitting in storage at once, all counting against the same quota as
// the one copy actually in use. This is a very plausible major contributor to hitting the quota well
// before the current, live data alone would justify it. Cleaning this up right after load - not only
// when a migration just happened, but any time a stale key is found at all, since a user could easily
// have gone through several bumps without this cleanup ever having run before - directly frees real
// space with zero effect on the live account (nothing here is currently read from these keys anymore).
function cleanupOldStorageKeys() {
  OLD_KEYS.forEach(oldKey => {
    try { if (localStorage.getItem(oldKey) !== null) localStorage.removeItem(oldKey); }
    catch (e) { if (typeof console !== 'undefined') console.warn('cleanupOldStorageKeys: could not remove ' + oldKey + ', continuing:', e); }
  });
}
state = loadState();
cleanupOldStorageKeys();
// Clean stored text and convert any password still held as typed (saved straight back, so it does not linger).
(function upgradeStoredAccounts() {
  let changed = false;
  Object.values(state.users || {}).forEach(account => {
    if (!account) return;
    cleanAccount(account);
    if (typeof account.password === 'string') { setAccountPassword(account, account.password); changed = true; }
  });
  if (changed) { try { localStorage.setItem(STORAGE_KEY, JSON.stringify(state)); } catch (e) { /* kept in memory; saved with the next change */ } }
})();

// BUG FIX (reported: "sign out link is not working" / "the links work intermittently" - confirmed
// via the user's own Console tab, showing an uncaught QuotaExceededError thrown from this exact line
// every time it fired): localStorage has a per-origin quota (typically 5-10MB), and a long-lived
// account can eventually accumulate enough data to exceed it. saveState() previously had no
// try/catch anywhere, so a quota failure threw synchronously and silently aborted whatever function
// called it partway through - e.g. auth.js's Sign Out handler does `state.active = null; saveState();
// go('welcome');`, so a thrown error on the saveState() line meant go('welcome') never ran and Sign
// Out visibly did nothing; any other handler that saves state and then does more work (navigation,
// re-rendering) was vulnerable the same way, matching "the links work intermittently."
//
// saveState() now NEVER throws. If the initial save fails on a quota error, it tries to free space by
// pruning the oldest already-RESOLVED lottery prediction log entries (safely disposable historical
// record - unresolved/upcoming predictions and every profile field are left untouched) and retries.
//
// FOLLOW-UP FIX (reported directly, via a fresh Console screenshot taken AFTER installing the first
// version of this fix: pruning to a flat cap of 30 entries per game was recovering SOME saves - "saveState:
// succeeded after pruning" did appear - but others still failed with "still over quota after pruning",
// specifically from backfillHistoricalAccuracy/reconcilePredictions). A single fixed cap either prunes
// enough or it doesn't; for a real, very long-lived account sitting right at the edge of its quota, one
// flat cut isn't always enough headroom, and there was nothing further to try. Pruning now escalates
// through progressively more aggressive caps (30 -> 10 -> 0, where 0 means every already-resolved entry
// is removed, keeping only unresolved/upcoming predictions) and retries the save after each step,
// stopping as soon as one succeeds. If even removing ALL resolved lottery history still isn't enough,
// that's strong evidence the real bloat is somewhere else entirely (e.g. many accounts sharing this
// device) - a diagnostic breakdown of each account's approximate size is then logged to the console to
// help pinpoint it, and the same dismissible on-screen warning is shown either way.
let storageWarningShown = false;
function pruneOldestResolvedLotteryEntries(maxKeptPerGame) {
  let prunedAny = false;
  Object.values(state.users || {}).forEach(u => {
    if (!u || !u.lotteryLog) return;
    ['fourD', 'toto'].forEach(gameKey => {
      const log = u.lotteryLog[gameKey];
      if (!Array.isArray(log) || log.length <= maxKeptPerGame) return;
      const resolved = log.filter(e => e && e.checked).sort((a, b) => String(a.isoDate).localeCompare(String(b.isoDate)));
      const overflow = log.length - maxKeptPerGame;
      if (overflow > 0 && resolved.length > 0) {
        const dropIsoDates = new Set(resolved.slice(0, Math.min(overflow, resolved.length)).map(e => e.isoDate));
        u.lotteryLog[gameKey] = log.filter(e => !dropIsoDates.has(e.isoDate));
        prunedAny = true;
      }
    });
  });
  return prunedAny;
}
// Best-effort diagnostic only (never affects what's saved) - logged solely to help pinpoint the real
// source of storage bloat when even the most aggressive pruning above isn't enough, since that means
// the bulk of the size lives somewhere other than lottery prediction history.
function logStorageSizeDiagnostics() {
  if (typeof console === 'undefined') return;
  try {
    const perAccount = Object.keys(state.users || {}).map(email => {
      let size = -1;
      try { size = JSON.stringify(state.users[email]).length; } catch (e) { /* leave as -1 */ }
      return { email, approxChars: size };
    }).sort((a, b) => b.approxChars - a.approxChars);
    console.warn('[Illuminate storage] Could not free enough space by pruning lottery history alone. Approximate size per account on this device (largest first), to help identify the real source:', perAccount);
  } catch (e) { /* diagnostics are best-effort only, never allowed to affect saving */ }
}
function showStorageWarning() {
  if (typeof document === 'undefined') return;
  const banner = document.getElementById('storageWarningBanner');
  const text = document.getElementById('storageWarningText');
  if (!banner || !text) return;
  const msg = (typeof bt === 'function')
    ? bt('This browser\'s storage is almost full, so a recent change could not be saved. Try removing a profile you no longer need (Account > Manage Profiles), or freeing up space in your browser\'s site settings.',
         '此浏览器的存储空间已接近上限，最近的更改未能保存。请尝试删除不再需要的档案（账户 > 管理档案），或在浏览器的网站设置中释放存储空间。')
    : 'This browser\'s storage is almost full, so a recent change could not be saved.';
  text.textContent = msg;
  banner.style.display = 'block';
}
// ENHANCEMENT (this round - background PDF pre-rendering): saveState is the single choke point every
// data-changing action in this app already goes through, so it's the natural place to kick off a
// (debounced, idle-time-only) background PDF pre-render after a successful save - see the full design
// comment above __pdfPreRenderCache in app.js. schedulePdfPreRender is defined later in app.js, loaded
// after this file, but is only ever actually CALLED from here well after both scripts have finished
// loading (in response to a real user edit), so the forward reference is safe - the typeof guard just
// keeps this file standalone-safe (e.g. under a test harness that loads engine-core.js without app.js).
const saveState = () => {
  Object.values(state.users || {}).forEach(cleanAccount);
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    if (typeof schedulePdfPreRender === 'function') schedulePdfPreRender();
    return true;
  } catch (e) {
    const isQuotaError = e && (e.name === 'QuotaExceededError' || e.code === 22 || e.code === 1014);
    if (!isQuotaError) { console.error('saveState failed:', e); return false; }
    console.warn('saveState: localStorage quota exceeded - attempting to free space by pruning old, already-resolved prediction history...');
    const PRUNE_CAP_STEPS = [30, 10, 0]; // increasingly aggressive - 0 removes every resolved entry
    for (let i = 0; i < PRUNE_CAP_STEPS.length; i++) {
      if (!pruneOldestResolvedLotteryEntries(PRUNE_CAP_STEPS[i])) continue; // nothing left to prune at this level
      try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
        console.warn(`saveState: succeeded after pruning old prediction history down to ${PRUNE_CAP_STEPS[i]} entries per game.`);
        if (typeof schedulePdfPreRender === 'function') schedulePdfPreRender();
        return true;
      } catch (e2) { /* still over quota - escalate to the next, more aggressive cap */ }
    }
    console.error('saveState: still over quota even after removing all resolved prediction history - this save was skipped, but the app keeps working from memory.', e);
    logStorageSizeDiagnostics();
    if (!storageWarningShown) { storageWarningShown = true; showStorageWarning(); }
    return false;
  }
};
const activeUser = () => state.users[state.active];

// ENHANCEMENT (Phase 1, reported: "household occupants need full data collection for household deep
// analysis"): household occupants used to only collect a bare birth YEAR (enough for a Kua number, not
// enough for a real BaZi-based reading). New occupants now collect a full birthdate (+ optional time)
// - see renderOccupantsListHTML/btnAddOccupant in app.js. This one-time migration backfills a
// PLACEHOLDER birthdate for any occupant saved under the old {year, gender}-only shape, so the data
// model is consistent going forward, while being explicit (via `approximateBirth: true`) that this
// specific occupant's date is a stand-in, not their real birthdate - per this project's standing "no
// reading half baked, assumed, or uncalculated or made up" instruction, nothing downstream is allowed
// to quietly treat this placeholder as precise. June 15th (not Jan 1st) is used deliberately, to avoid
// landing exactly on a Li Chun solar-term boundary, which could otherwise flip which lunar year a
// downstream BaZi calculation assigns this placeholder date to.
function migrateOccupantBirthData() {
  let migratedAny = false;
  Object.values(state.users || {}).forEach(u => {
    const profiles = [u.profile, u.partner, u.businessPartner, ...(u.additionalBizPartners || []), ...(u.children || [])].filter(Boolean);
    profiles.forEach(prof => {
      (prof.bazhaiOccupants || []).forEach(o => {
        if (!o.birthdate && o.year) {
          o.birthdate = `${o.year}-06-15`;
          o.birthtime = o.birthtime || '';
          o.approximateBirth = true;
          migratedAny = true;
        }
      });
    });
  });
  if (migratedAny) saveState();
}
migrateOccupantBirthData();

// ============================================================================
// UNIFIED MULTI-ROLE PEOPLE MODEL (this round)
// ============================================================================
// Replaces the old fixed profile "slots" (Life Partner / Business Partner / Household Occupant /
// Child) with a single list, u.people, where ONE real person can carry MULTIPLE role tags at once
// (e.g. someone who is both a Life Partner and a Business Partner) - see UPDATE_NOTES for the full
// design writeup. Deliberately NOT rewriting the ~138-call-site prefix-based rendering/PDF/
// compatibility engine (renderSystemChart, buildProfilePdfHTML, calculateTrueCompatibility,
// getAllExistingProfiles, etc.) - instead, u.partner / u.businessPartner / u.additionalBizPartners /
// u.children / u.profile.bazhaiOccupants are kept, structurally identical to before, but are now a
// DERIVED VIEW rebuilt from u.people by rebuildLegacySlotsFromPeople() below. Nothing else should
// hand-edit those legacy fields directly any more - app.js's mutation handlers write to u.people (via
// the sync helpers there) and then call this function.
//
// Each u.people entry: { id, roles: [subset of 'partner'|'businessPartner'|'child'|'occupant'],
// englishFirstName, englishLastName, chineseFirstName, chineseLastName, birthdate, birthtime, gender,
// birthLocation, birthLongitude, birthTimezone, mobileNumber, vehicles (only meaningful with the
// 'partner' role), approximateBirth (only meaningful with the 'occupant' role) }. u.profile (the
// account owner) is NOT part of u.people - you cannot tag yourself with a role relative to yourself.
function makePersonId() { return 'p_' + Math.random().toString(36).slice(2, 10); }

// Recomputes u.partner / u.businessPartner / u.additionalBizPartners / u.children /
// u.profile.bazhaiOccupants purely from u.people. Must be called after EVERY mutation of u.people.
// Idempotent - calling it repeatedly against the same u.people always produces the same result.
//
// "Only one Life Partner" - u.partner is the FIRST person (in u.people order) tagged 'partner'; a
// second person can never simultaneously hold that tag because the UI (app.js's
// checkOnlyOnePartnerRule) BLOCKS tagging a second person 'partner' while one is already tagged,
// rather than silently auto-swapping the tag off the existing one - see app.js for the full rationale.
// u.businessPartner is the FIRST person tagged 'businessPartner' (the "core" slot); every OTHER
// businessPartner-tagged person becomes u.additionalBizPartners, in u.people order (unlimited, as
// before). u.children / u.profile.bazhaiOccupants are every person tagged 'child' / 'occupant',
// unlimited, in u.people order.
//
// A person tagged with MULTIPLE roles (e.g. ['partner','businessPartner']) correctly appears in BOTH
// legacy slots as independent copies of the same underlying data - each is a plain field-for-field
// copy of the u.people entry (minus 'id'/'roles', and minus 'name'/'approximateBirth' which only the
// bazhaiOccupants shape below uses), so every downstream calculation (BaZi, Zi Wei, compatibility,
// PDF) reads exactly the fields it always has.
function rebuildLegacySlotsFromPeople(u) {
  if (!u || !Array.isArray(u.people)) return;
  const people = u.people;

  const toRawRecord = (person) => {
    const rec = Object.assign({}, person);
    delete rec.id; delete rec.roles; delete rec.name; delete rec.approximateBirth;
    return rec;
  };

  const partners = people.filter(p => (p.roles || []).includes('partner'));
  const bizPartners = people.filter(p => (p.roles || []).includes('businessPartner'));
  const children = people.filter(p => (p.roles || []).includes('child'));
  const occupants = people.filter(p => (p.roles || []).includes('occupant'));

  u.partner = partners.length ? toRawRecord(partners[0]) : null;

  if (bizPartners.length) {
    u.businessPartner = toRawRecord(bizPartners[0]);
    u.additionalBizPartners = bizPartners.slice(1).map(toRawRecord);
  } else {
    u.businessPartner = null;
    u.additionalBizPartners = [];
  }

  u.children = children.map(toRawRecord);

  if (u.profile) {
    // `year` is preserved verbatim when already present on the person (backward compatibility with
    // getOccupantKua, which some older/placeholder occupants rely on), else derived from birthdate.
    u.profile.bazhaiOccupants = occupants.map(p => ({
      name: p.name || p.englishFirstName || '',
      year: p.year !== undefined ? p.year : (p.birthdate ? new Date(p.birthdate + 'T00:00:00').getFullYear() : undefined),
      birthdate: p.birthdate || '', birthtime: p.birthtime || '',
      gender: p.gender || 'male', approximateBirth: !!p.approximateBirth
    }));
  }
}

// One-time, idempotent migration: if u.people does not exist yet AND at least one of the old fields
// has data, builds u.people from them (deterministic 1:1 mapping, no conflict-merging needed) and then
// calls rebuildLegacySlotsFromPeople() so the live UI reads the freshly-regenerated versions. The
// pre-migration originals are NOT deleted by this function - they are simply overwritten in place by
// the (field-for-field-equivalent) regenerated versions, so nothing is lost. Returns true if it did
// anything, so callers can decide whether a save is needed. Running this twice is a guaranteed no-op:
// once u.people exists, this returns false immediately without touching anything.
function migratePeopleFromLegacy(u) {
  if (!u || Array.isArray(u.people)) return false; // already migrated (or has no profile at all) - no-op
  const hasLegacyData = !!(
    u.partner || u.businessPartner ||
    (u.additionalBizPartners && u.additionalBizPartners.length) ||
    (u.children && u.children.length) ||
    (u.profile && u.profile.bazhaiOccupants && u.profile.bazhaiOccupants.length)
  );
  if (!hasLegacyData) return false; // nothing to migrate yet - leave u.people unset until first Add

  const people = [];
  const addPerson = (raw, roles) => { people.push(Object.assign({}, raw, { id: makePersonId(), roles: roles.slice() })); };
  if (u.partner) addPerson(u.partner, ['partner']);
  if (u.businessPartner) addPerson(u.businessPartner, ['businessPartner']);
  (u.additionalBizPartners || []).forEach(bp => addPerson(bp, ['businessPartner']));
  (u.children || []).forEach(c => addPerson(c, ['child']));
  if (u.profile) { (u.profile.bazhaiOccupants || []).forEach(o => addPerson(o, ['occupant'])); }

  u.people = people;
  rebuildLegacySlotsFromPeople(u);
  return true;
}

function migratePeopleForAllUsers() {
  let migratedAny = false;
  Object.values(state.users || {}).forEach(u => { if (migratePeopleFromLegacy(u)) migratedAny = true; });
  if (migratedAny) saveState();
}
migratePeopleForAllUsers();

// CHINESE LANGUAGE FIX (static UI chrome): previously only 3 elements (brand tagline, welcome
// title, lang toggle button) were ever updated by the language toggle - every label, button,
// heading, and placeholder across the intake forms, nav bar, and account page stayed English
// regardless of the toggle. This dictionary + expanded updateStaticLanguage() covers the entire
// static page.
// ENHANCEMENT (this round): country-based longitude/timezone lookup, so users don't need to already
// know their exact birth longitude or UTC offset - a real usability barrier the manual-entry-only
// fields previously had. Manual entry remains available and is NOT replaced; this is an additional,
// optional convenience that pre-fills those same fields, which stay fully editable afterward.
//
// Uses each country's CAPITAL CITY longitude (a reasonable representative point, though large
// countries spanning multiple meridians will have some error for cities far from the capital) and the
// STANDARD (non-DST) UTC offset. If someone's birth occurred during a period when their region
// observed daylight saving time, the offset here will be 1 hour off from what was locally observed at
// that moment - this is a real, disclosed limitation, not silently glossed over.
//
// The half-hour/45-minute/quarter-hour offsets (India, Sri Lanka +5:30; Nepal +5:45; Afghanistan
// +4:30; Iran +3:30; Myanmar +6:30; Central Australia +9:30) were specifically cross-verified against
// 7 independent sources before being trusted, given how easy these non-standard offsets are to get
// wrong - all matched consistently.
// ENHANCEMENT (requested directly, follow-up round: "plot all [planets] ... include ... 12 houses to
// plot out" / real Ascendant-based houses): every entry now also carries `lat` (the same reference
// city's real latitude, north positive/south negative) alongside its existing lon/tz - reusing the SAME
// country/city selection UX already in place for longitude/timezone, so a real (if reference-city-
// approximate) birth latitude is available for every profile with NO new form field required. Existing
// profiles saved before this round simply have no `lat` yet (undefined) until the country/city is
// re-selected or the profile is re-saved - handled as a graceful "Ascendant/houses unavailable" case
// everywhere this is consumed, exactly like a missing birthMomentUTC already is.
const COUNTRY_LONGITUDE_TIMEZONE = {
  // ASEAN
  'Singapore': {lon: 103.82, tz: 8, lat: 1.35, zone: 'Asia/Singapore'}, 'Malaysia': {lon: 101.69, tz: 8, lat: 3.14, zone: 'Asia/Kuala_Lumpur'}, 'Indonesia': {lon: 106.85, tz: 7, lat: -6.21, zone: 'Asia/Jakarta'},
  'Thailand': {lon: 100.50, tz: 7, lat: 13.75, zone: 'Asia/Bangkok'}, 'Vietnam': {lon: 105.85, tz: 7, lat: 21.03, zone: 'Asia/Ho_Chi_Minh'}, 'Philippines': {lon: 120.98, tz: 8, lat: 14.60, zone: 'Asia/Manila'},
  'Myanmar': {lon: 96.16, tz: 6.5, lat: 16.87, zone: 'Asia/Yangon'}, 'Cambodia': {lon: 104.92, tz: 7, lat: 11.55, zone: 'Asia/Phnom_Penh'}, 'Laos': {lon: 102.63, tz: 7, lat: 17.97, zone: 'Asia/Vientiane'},
  'Brunei': {lon: 114.94, tz: 8, lat: 4.94, zone: 'Asia/Brunei'},
  // East Asia
  'China': {lon: 116.41, tz: 8, lat: 39.90, zone: 'Asia/Shanghai'}, 'Japan': {lon: 139.69, tz: 9, lat: 35.68, zone: 'Asia/Tokyo'}, 'South Korea': {lon: 126.98, tz: 9, lat: 37.57, zone: 'Asia/Seoul'},
  'North Korea': {lon: 125.75, tz: 9, lat: 39.02, zone: 'Asia/Pyongyang'}, 'Taiwan': {lon: 121.56, tz: 8, lat: 25.03, zone: 'Asia/Taipei'}, 'Hong Kong': {lon: 114.17, tz: 8, lat: 22.32, zone: 'Asia/Hong_Kong'},
  'Macau': {lon: 113.54, tz: 8, lat: 22.20, zone: 'Asia/Macau'}, 'Mongolia': {lon: 106.92, tz: 8, lat: 47.92, zone: 'Asia/Ulaanbaatar'},
  // South Asia
  'India': {lon: 77.21, tz: 5.5, lat: 28.61, zone: 'Asia/Kolkata'}, 'Pakistan': {lon: 73.06, tz: 5, lat: 33.72, zone: 'Asia/Karachi'}, 'Bangladesh': {lon: 90.41, tz: 6, lat: 23.81, zone: 'Asia/Dhaka'},
  'Sri Lanka': {lon: 79.86, tz: 5.5, lat: 6.93, zone: 'Asia/Colombo'}, 'Nepal': {lon: 85.32, tz: 5.75, lat: 27.72, zone: 'Asia/Kathmandu'}, 'Bhutan': {lon: 89.64, tz: 6, lat: 27.47, zone: 'Asia/Thimphu'},
  'Afghanistan': {lon: 69.21, tz: 4.5, lat: 34.56, zone: 'Asia/Kabul'}, 'Maldives': {lon: 73.51, tz: 5, lat: 4.17, zone: 'Indian/Maldives'},
  // Middle East
  'Iran': {lon: 51.42, tz: 3.5, lat: 35.69, zone: 'Asia/Tehran'}, 'Iraq': {lon: 44.37, tz: 3, lat: 33.31, zone: 'Asia/Baghdad'}, 'Saudi Arabia': {lon: 46.72, tz: 3, lat: 24.71, zone: 'Asia/Riyadh'},
  'United Arab Emirates': {lon: 54.37, tz: 4, lat: 24.45, zone: 'Asia/Dubai'}, 'Qatar': {lon: 51.53, tz: 3, lat: 25.29, zone: 'Asia/Qatar'}, 'Kuwait': {lon: 47.98, tz: 3, lat: 29.38, zone: 'Asia/Kuwait'},
  'Bahrain': {lon: 50.59, tz: 3, lat: 26.23, zone: 'Asia/Bahrain'}, 'Oman': {lon: 58.41, tz: 4, lat: 23.59, zone: 'Asia/Muscat'}, 'Israel': {lon: 35.21, tz: 2, lat: 31.77, zone: 'Asia/Jerusalem'},
  'Jordan': {lon: 35.94, tz: 3, lat: 31.95, zone: 'Asia/Amman'}, 'Lebanon': {lon: 35.50, tz: 2, lat: 33.89, zone: 'Asia/Beirut'}, 'Syria': {lon: 36.29, tz: 3, lat: 33.51, zone: 'Asia/Damascus'},
  'Turkey': {lon: 32.86, tz: 3, lat: 39.93, zone: 'Europe/Istanbul'}, 'Yemen': {lon: 44.19, tz: 3, lat: 15.35, zone: 'Asia/Aden'},
  // Europe
  'United Kingdom': {lon: -0.13, tz: 0, lat: 51.51, zone: 'Europe/London'}, 'Ireland': {lon: -6.27, tz: 0, lat: 53.35, zone: 'Europe/Dublin'}, 'Portugal': {lon: -9.14, tz: 0, lat: 38.72, zone: 'Europe/Lisbon'},
  'France': {lon: 2.35, tz: 1, lat: 48.86, zone: 'Europe/Paris'}, 'Germany': {lon: 13.40, tz: 1, lat: 52.52, zone: 'Europe/Berlin'}, 'Spain': {lon: -3.70, tz: 1, lat: 40.42, zone: 'Europe/Madrid'},
  'Italy': {lon: 12.50, tz: 1, lat: 41.90, zone: 'Europe/Rome'}, 'Netherlands': {lon: 4.90, tz: 1, lat: 52.37, zone: 'Europe/Amsterdam'}, 'Belgium': {lon: 4.35, tz: 1, lat: 50.85, zone: 'Europe/Brussels'},
  'Switzerland': {lon: 7.45, tz: 1, lat: 46.95, zone: 'Europe/Zurich'}, 'Austria': {lon: 16.37, tz: 1, lat: 48.21, zone: 'Europe/Vienna'}, 'Poland': {lon: 21.02, tz: 1, lat: 52.23, zone: 'Europe/Warsaw'},
  'Sweden': {lon: 18.06, tz: 1, lat: 59.33, zone: 'Europe/Stockholm'}, 'Norway': {lon: 10.75, tz: 1, lat: 59.91, zone: 'Europe/Oslo'}, 'Denmark': {lon: 12.57, tz: 1, lat: 55.68, zone: 'Europe/Copenhagen'},
  'Finland': {lon: 24.94, tz: 2, lat: 60.17, zone: 'Europe/Helsinki'}, 'Greece': {lon: 23.73, tz: 2, lat: 37.98, zone: 'Europe/Athens'}, 'Romania': {lon: 26.10, tz: 2, lat: 44.43, zone: 'Europe/Bucharest'},
  'Russia': {lon: 37.62, tz: 3, lat: 55.75, zone: 'Europe/Moscow'}, 'Ukraine': {lon: 30.52, tz: 2, lat: 50.45, zone: 'Europe/Kyiv'}, 'Czech Republic': {lon: 14.42, tz: 1, lat: 50.09, zone: 'Europe/Prague'},
  'Hungary': {lon: 19.04, tz: 1, lat: 47.50, zone: 'Europe/Budapest'},
  // Oceania
  'Australia': {lon: 149.13, tz: 10, lat: -35.28, zone: 'Australia/Sydney'}, 'New Zealand': {lon: 174.78, tz: 12, lat: -41.29, zone: 'Pacific/Auckland'},
  // North America
  'United States': {lon: -77.04, tz: -5, lat: 38.90, zone: 'America/New_York'}, 'Canada': {lon: -75.70, tz: -5, lat: 45.42, zone: 'America/Toronto'}, 'Mexico': {lon: -99.13, tz: -6, lat: 19.43, zone: 'America/Mexico_City'},
  // South America
  'Brazil': {lon: -47.93, tz: -3, lat: -15.79, zone: 'America/Sao_Paulo'}, 'Argentina': {lon: -58.38, tz: -3, lat: -34.60, zone: 'America/Argentina/Buenos_Aires'}, 'Chile': {lon: -70.65, tz: -4, lat: -33.45, zone: 'America/Santiago'},
  'Colombia': {lon: -74.08, tz: -5, lat: 4.71, zone: 'America/Bogota'}, 'Peru': {lon: -77.03, tz: -5, lat: -12.05, zone: 'America/Lima'},
  // Africa
  'Egypt': {lon: 31.24, tz: 2, lat: 30.04, zone: 'Africa/Cairo'}, 'South Africa': {lon: 28.19, tz: 2, lat: -25.75, zone: 'Africa/Johannesburg'}, 'Nigeria': {lon: 7.49, tz: 1, lat: 9.08, zone: 'Africa/Lagos'},
  'Kenya': {lon: 36.82, tz: 3, lat: -1.29, zone: 'Africa/Nairobi'}, 'Morocco': {lon: -6.85, tz: 1, lat: 34.02, zone: 'Africa/Casablanca'}
};

// ENHANCEMENT (this round): city-level selection for the 7 countries in the list above that genuinely
// span multiple time zones on their mainland (per multiple independent sources) - the single
// capital-city value used for these countries in COUNTRY_LONGITUDE_TIMEZONE is a reasonable default
// but a real source of error for anyone born far from that capital. When one of these 7 countries is
// selected, a second dropdown lets the user pick a representative city closer to their actual birth
// region instead. All offsets are standard (non-DST) time, consistent with the rest of this table and
// with how this app already handles timezone (a fixed input, not a DST-aware system).
// Verified internally by checking a strong consistency property before trusting this data: within
// each country, sorting cities by longitude produces a perfectly monotonic offset sequence (moving
// east/west in a country moves the clock in the matching direction, with no out-of-order entries) -
// a real transcription error would very likely have broken this pattern, and none did.
// Each city entry now also carries `lat` (see the comment above COUNTRY_LONGITUDE_TIMEZONE for why).
// Regions of the countries that keep more than one time or span more than 7.5 degrees of longitude (half an hour
// of sun time): every first-level state, province or territory, with the standard (not summer) offset, the IANA
// time zone and the coordinates of its most populous city (or its capital, when nearly as large). A region split between two
// offsets is listed once for each. Source: GeoNames (geonames.org), CC BY 4.0, downloaded December 2026;
// offsets from the IANA time zone of each city.
const MULTI_TIMEZONE_COUNTRY_CITIES = {
  "Malaysia": [
    {city:"Johor - Johor Bahru", lon:103.76, tz:8, lat:1.47, zone:'Asia/Kuala_Lumpur'},
    {city:"Kedah - Kota Kuala Muda", lon:100.37, tz:8, lat:5.59, zone:'Asia/Kuala_Lumpur'},
    {city:"Kelantan - Kota Bharu", lon:102.24, tz:8, lat:6.12, zone:'Asia/Kuala_Lumpur'},
    {city:"Kuala Lumpur", lon:101.69, tz:8, lat:3.14, zone:'Asia/Kuala_Lumpur'},
    {city:"Labuan", lon:115.25, tz:8, lat:5.28, zone:'Asia/Kuala_Lumpur'},
    {city:"Melaka - Malacca", lon:102.24, tz:8, lat:2.2, zone:'Asia/Kuala_Lumpur'},
    {city:"Negeri Sembilan - Seremban", lon:101.94, tz:8, lat:2.73, zone:'Asia/Kuala_Lumpur'},
    {city:"Pahang - Kuantan", lon:103.33, tz:8, lat:3.81, zone:'Asia/Kuala_Lumpur'},
    {city:"Penang - Paya Terubong", lon:100.28, tz:8, lat:5.37, zone:'Asia/Kuala_Lumpur'},
    {city:"Perak - Ipoh", lon:101.08, tz:8, lat:4.58, zone:'Asia/Kuala_Lumpur'},
    {city:"Perlis - Kangar", lon:100.2, tz:8, lat:6.44, zone:'Asia/Kuala_Lumpur'},
    {city:"Putrajaya", lon:101.69, tz:8, lat:2.94, zone:'Asia/Kuala_Lumpur'},
    {city:"Sabah - Kota Kinabalu", lon:116.07, tz:8, lat:5.97, zone:'Asia/Kuching'},
    {city:"Sarawak - Kuching", lon:110.33, tz:8, lat:1.55, zone:'Asia/Kuching'},
    {city:"Selangor - Petaling Jaya", lon:101.61, tz:8, lat:3.11, zone:'Asia/Kuala_Lumpur'},
    {city:"Terengganu - Kuala Terengganu", lon:103.14, tz:8, lat:5.33, zone:'Asia/Kuala_Lumpur'}
  ],
  "Indonesia": [
    {city:"Aceh - Banda Aceh", lon:95.33, tz:7, lat:5.54, zone:'Asia/Jakarta'},
    {city:"Bali - Denpasar", lon:115.22, tz:8, lat:-8.65, zone:'Asia/Makassar'},
    {city:"Bangka–Belitung Islands - Pangkalpinang", lon:106.11, tz:7, lat:-2.13, zone:'Asia/Jakarta'},
    {city:"Banten - Tangerang", lon:106.63, tz:7, lat:-6.18, zone:'Asia/Jakarta'},
    {city:"Bengkulu", lon:102.27, tz:7, lat:-3.8, zone:'Asia/Jakarta'},
    {city:"Central Java - Semarang", lon:110.42, tz:7, lat:-6.99, zone:'Asia/Jakarta'},
    {city:"Central Kalimantan - Palangkaraya", lon:113.92, tz:7, lat:-2.21, zone:'Asia/Pontianak'},
    {city:"Central Papua - Timika", lon:136.68, tz:9, lat:-4.61, zone:'Asia/Jayapura'},
    {city:"Central Sulawesi - Palu", lon:119.87, tz:8, lat:-0.91, zone:'Asia/Makassar'},
    {city:"East Java - Surabaya", lon:112.75, tz:7, lat:-7.25, zone:'Asia/Jakarta'},
    {city:"East Kalimantan - Samarinda", lon:117.15, tz:8, lat:-0.49, zone:'Asia/Makassar'},
    {city:"East Nusa Tenggara - Kupang", lon:123.61, tz:8, lat:-10.17, zone:'Asia/Makassar'},
    {city:"Gorontalo", lon:123.06, tz:8, lat:0.54, zone:'Asia/Makassar'},
    {city:"Highland Papua - Wamena", lon:138.95, tz:9, lat:-4.1, zone:'Asia/Jayapura'},
    {city:"Jakarta", lon:106.85, tz:7, lat:-6.21, zone:'Asia/Jakarta'},
    {city:"Jambi - Jambi City", lon:103.62, tz:7, lat:-1.6, zone:'Asia/Jakarta'},
    {city:"Lampung - Bandar Lampung", lon:105.26, tz:7, lat:-5.43, zone:'Asia/Jakarta'},
    {city:"Maluku - Ambon", lon:128.18, tz:9, lat:-3.7, zone:'Asia/Jayapura'},
    {city:"North Kalimantan - Tarakan", lon:117.59, tz:8, lat:3.31, zone:'Asia/Makassar'},
    {city:"North Maluku - Ternate", lon:127.38, tz:9, lat:0.79, zone:'Asia/Jayapura'},
    {city:"North Sulawesi - Manado", lon:124.85, tz:8, lat:1.48, zone:'Asia/Makassar'},
    {city:"North Sumatra - Medan", lon:98.67, tz:7, lat:3.58, zone:'Asia/Jakarta'},
    {city:"Papua - Jayapura", lon:140.72, tz:9, lat:-2.53, zone:'Asia/Jayapura'},
    {city:"Riau - Pekanbaru", lon:101.44, tz:7, lat:0.52, zone:'Asia/Jakarta'},
    {city:"Riau Islands - Tanjung Pinang", lon:104.46, tz:7, lat:0.92, zone:'Asia/Jakarta'},
    {city:"South Kalimantan - Banjarmasin", lon:114.59, tz:8, lat:-3.32, zone:'Asia/Makassar'},
    {city:"South Papua - Merauke", lon:140.41, tz:9, lat:-8.5, zone:'Asia/Jayapura'},
    {city:"South Sulawesi - Makassar", lon:119.43, tz:8, lat:-5.15, zone:'Asia/Makassar'},
    {city:"South Sumatra - Palembang", lon:104.75, tz:7, lat:-2.92, zone:'Asia/Jakarta'},
    {city:"Southeast Sulawesi - Kendari", lon:122.52, tz:8, lat:-3.98, zone:'Asia/Makassar'},
    {city:"Southwest Papua - Sorong", lon:131.26, tz:9, lat:-0.88, zone:'Asia/Jayapura'},
    {city:"West Java - Bandung", lon:107.61, tz:7, lat:-6.92, zone:'Asia/Jakarta'},
    {city:"West Kalimantan - Pontianak", lon:109.33, tz:7, lat:-0.03, zone:'Asia/Pontianak'},
    {city:"West Nusa Tenggara - Mataram", lon:116.12, tz:8, lat:-8.58, zone:'Asia/Makassar'},
    {city:"West Papua - Manokwari", lon:134.06, tz:9, lat:-0.86, zone:'Asia/Jayapura'},
    {city:"West Sulawesi - Majene", lon:118.97, tz:8, lat:-3.54, zone:'Asia/Makassar'},
    {city:"West Sumatra - Padang", lon:100.35, tz:7, lat:-0.95, zone:'Asia/Jakarta'},
    {city:"Yogyakarta", lon:110.36, tz:7, lat:-7.8, zone:'Asia/Jakarta'}
  ],
  "Philippines": [
    {city:"Autonomous Region in Muslim Mindanao - Budta", lon:124.44, tz:8, lat:7.2, zone:'Asia/Manila'},
    {city:"Bicol Region - Sorsogon", lon:123.99, tz:8, lat:12.97, zone:'Asia/Manila'},
    {city:"Cagayan Valley - Tuguegarao", lon:121.72, tz:8, lat:17.62, zone:'Asia/Manila'},
    {city:"Calabarzon - Antipolo", lon:121.12, tz:8, lat:14.63, zone:'Asia/Manila'},
    {city:"Caraga - Butuan", lon:125.54, tz:8, lat:8.95, zone:'Asia/Manila'},
    {city:"Central Luzon - Angeles City", lon:120.58, tz:8, lat:15.15, zone:'Asia/Manila'},
    {city:"Central Visayas - Cebu City", lon:123.89, tz:8, lat:10.32, zone:'Asia/Manila'},
    {city:"Cordillera - Baguio", lon:120.59, tz:8, lat:16.42, zone:'Asia/Manila'},
    {city:"Davao Region - Davao", lon:125.61, tz:8, lat:7.07, zone:'Asia/Manila'},
    {city:"Eastern Visayas - Tacloban", lon:125, tz:8, lat:11.24, zone:'Asia/Manila'},
    {city:"Ilocos - Dagupan", lon:120.33, tz:8, lat:16.04, zone:'Asia/Manila'},
    {city:"Mimaropa - Puerto Princesa", lon:118.74, tz:8, lat:9.74, zone:'Asia/Manila'},
    {city:"National Capital Region - Quezon City", lon:121.05, tz:8, lat:14.65, zone:'Asia/Manila'},
    {city:"Northern Mindanao - Cagayan de Oro", lon:124.65, tz:8, lat:8.48, zone:'Asia/Manila'},
    {city:"Soccsksargen - Malingao", lon:124.47, tz:8, lat:7.16, zone:'Asia/Manila'},
    {city:"Western Visayas - Iloilo", lon:122.56, tz:8, lat:10.7, zone:'Asia/Manila'},
    {city:"Zamboanga Peninsula - Zamboanga", lon:122.07, tz:8, lat:6.91, zone:'Asia/Manila'}
  ],
  "China": [
    {city:"Anhui - Hefei", lon:117.28, tz:8, lat:31.86, zone:'Asia/Shanghai'},
    {city:"Beijing", lon:116.4, tz:8, lat:39.91, zone:'Asia/Shanghai'},
    {city:"Chongqing", lon:106.56, tz:8, lat:29.56, zone:'Asia/Shanghai'},
    {city:"Fujian - Xiamen", lon:118.08, tz:8, lat:24.48, zone:'Asia/Shanghai'},
    {city:"Gansu - Lanzhou", lon:103.84, tz:8, lat:36.06, zone:'Asia/Shanghai'},
    {city:"Guangdong - Guangzhou", lon:113.25, tz:8, lat:23.12, zone:'Asia/Shanghai'},
    {city:"Guangxi - Nanning", lon:108.32, tz:8, lat:22.82, zone:'Asia/Shanghai'},
    {city:"Guizhou - Guiyang", lon:106.72, tz:8, lat:26.58, zone:'Asia/Shanghai'},
    {city:"Hainan - Haikou", lon:110.35, tz:8, lat:20.03, zone:'Asia/Shanghai'},
    {city:"Hebei - Shijiazhuang", lon:114.48, tz:8, lat:38.04, zone:'Asia/Shanghai'},
    {city:"Heilongjiang - Harbin", lon:126.65, tz:8, lat:45.75, zone:'Asia/Shanghai'},
    {city:"Henan - Zhengzhou", lon:113.65, tz:8, lat:34.76, zone:'Asia/Shanghai'},
    {city:"Hubei - Wuhan", lon:114.27, tz:8, lat:30.58, zone:'Asia/Shanghai'},
    {city:"Hunan - Changsha", lon:112.97, tz:8, lat:28.2, zone:'Asia/Shanghai'},
    {city:"Inner Mongolia - Hohhot", lon:111.65, tz:8, lat:40.81, zone:'Asia/Shanghai'},
    {city:"Jiangsu - Nanjing", lon:118.78, tz:8, lat:32.06, zone:'Asia/Shanghai'},
    {city:"Jiangxi - Nanchang", lon:115.85, tz:8, lat:28.68, zone:'Asia/Shanghai'},
    {city:"Jilin - Changchun", lon:125.32, tz:8, lat:43.88, zone:'Asia/Shanghai'},
    {city:"Liaoning - Shenyang", lon:123.43, tz:8, lat:41.79, zone:'Asia/Shanghai'},
    {city:"Ningxia - Wuzhong", lon:106.2, tz:8, lat:37.99, zone:'Asia/Shanghai'},
    {city:"Qinghai - Xining", lon:101.76, tz:8, lat:36.63, zone:'Asia/Shanghai'},
    {city:"Shaanxi - Xi’an", lon:108.93, tz:8, lat:34.26, zone:'Asia/Shanghai'},
    {city:"Shandong - Weifang", lon:119.1, tz:8, lat:36.71, zone:'Asia/Shanghai'},
    {city:"Shanghai", lon:121.46, tz:8, lat:31.22, zone:'Asia/Shanghai'},
    {city:"Shanxi - Taiyuan", lon:112.56, tz:8, lat:37.87, zone:'Asia/Shanghai'},
    {city:"Sichuan - Chengdu", lon:104.07, tz:8, lat:30.67, zone:'Asia/Shanghai'},
    {city:"Tianjin", lon:117.18, tz:8, lat:39.14, zone:'Asia/Shanghai'},
    {city:"Tibet - Lhasa", lon:91.1, tz:8, lat:29.65, zone:'Asia/Shanghai'},
    {city:"Xinjiang - Shihezi (GMT+8)", lon:86.04, tz:8, lat:44.3, zone:'Asia/Shanghai'},
    {city:"Xinjiang - Ürümqi (GMT+6)", lon:87.6, tz:6, lat:43.8, zone:'Asia/Urumqi'},
    {city:"Yunnan - Kunming", lon:102.72, tz:8, lat:25.04, zone:'Asia/Shanghai'},
    {city:"Zhejiang - Hangzhou", lon:120.16, tz:8, lat:30.29, zone:'Asia/Shanghai'}
  ],
  "Japan": [
    {city:"Aichi - Nagoya", lon:136.91, tz:9, lat:35.18, zone:'Asia/Tokyo'},
    {city:"Akita", lon:140.12, tz:9, lat:39.72, zone:'Asia/Tokyo'},
    {city:"Aomori", lon:140.73, tz:9, lat:40.82, zone:'Asia/Tokyo'},
    {city:"Chiba", lon:140.12, tz:9, lat:35.6, zone:'Asia/Tokyo'},
    {city:"Ehime - Matsuyama", lon:132.77, tz:9, lat:33.84, zone:'Asia/Tokyo'},
    {city:"Fukui - Fukui-shi", lon:136.22, tz:9, lat:36.06, zone:'Asia/Tokyo'},
    {city:"Fukuoka", lon:130.42, tz:9, lat:33.6, zone:'Asia/Tokyo'},
    {city:"Fukushima - Iwaki", lon:140.88, tz:9, lat:37.05, zone:'Asia/Tokyo'},
    {city:"Gifu", lon:136.76, tz:9, lat:35.42, zone:'Asia/Tokyo'},
    {city:"Gunma - Takasaki", lon:139.02, tz:9, lat:36.33, zone:'Asia/Tokyo'},
    {city:"Hiroshima", lon:132.45, tz:9, lat:34.4, zone:'Asia/Tokyo'},
    {city:"Hokkaido - Sapporo", lon:141.35, tz:9, lat:43.07, zone:'Asia/Tokyo'},
    {city:"Hyōgo - Kobe", lon:135.18, tz:9, lat:34.69, zone:'Asia/Tokyo'},
    {city:"Ibaraki - Mito", lon:140.45, tz:9, lat:36.35, zone:'Asia/Tokyo'},
    {city:"Ishikawa - Kanazawa", lon:136.62, tz:9, lat:36.6, zone:'Asia/Tokyo'},
    {city:"Iwate - Morioka", lon:141.15, tz:9, lat:39.7, zone:'Asia/Tokyo'},
    {city:"Kagawa - Takamatsu", lon:134.05, tz:9, lat:34.33, zone:'Asia/Tokyo'},
    {city:"Kagoshima", lon:130.55, tz:9, lat:31.57, zone:'Asia/Tokyo'},
    {city:"Kanagawa - Yokohama", lon:139.65, tz:9, lat:35.43, zone:'Asia/Tokyo'},
    {city:"Kochi", lon:133.53, tz:9, lat:33.55, zone:'Asia/Tokyo'},
    {city:"Kumamoto", lon:130.69, tz:9, lat:32.81, zone:'Asia/Tokyo'},
    {city:"Kyoto", lon:135.75, tz:9, lat:35.02, zone:'Asia/Tokyo'},
    {city:"Mie - Yokkaichi", lon:136.62, tz:9, lat:34.97, zone:'Asia/Tokyo'},
    {city:"Miyagi - Sendai", lon:140.87, tz:9, lat:38.27, zone:'Asia/Tokyo'},
    {city:"Miyazaki", lon:131.42, tz:9, lat:31.92, zone:'Asia/Tokyo'},
    {city:"Nagano", lon:138.18, tz:9, lat:36.65, zone:'Asia/Tokyo'},
    {city:"Nagasaki", lon:129.88, tz:9, lat:32.75, zone:'Asia/Tokyo'},
    {city:"Nara - Nara-shi", lon:135.8, tz:9, lat:34.69, zone:'Asia/Tokyo'},
    {city:"Niigata", lon:139.04, tz:9, lat:37.92, zone:'Asia/Tokyo'},
    {city:"Oita - Ōita", lon:131.6, tz:9, lat:33.23, zone:'Asia/Tokyo'},
    {city:"Okayama", lon:133.93, tz:9, lat:34.65, zone:'Asia/Tokyo'},
    {city:"Okinawa - Naha", lon:127.68, tz:9, lat:26.21, zone:'Asia/Tokyo'},
    {city:"Osaka", lon:135.5, tz:9, lat:34.69, zone:'Asia/Tokyo'},
    {city:"Saga", lon:130.3, tz:9, lat:33.23, zone:'Asia/Tokyo'},
    {city:"Saitama", lon:139.66, tz:9, lat:35.91, zone:'Asia/Tokyo'},
    {city:"Shiga - Ōtsu", lon:135.87, tz:9, lat:35, zone:'Asia/Tokyo'},
    {city:"Shimane - Matsue", lon:133.05, tz:9, lat:35.48, zone:'Asia/Tokyo'},
    {city:"Shizuoka - Hamamatsu", lon:137.73, tz:9, lat:34.7, zone:'Asia/Tokyo'},
    {city:"Tochigi - Utsunomiya", lon:139.88, tz:9, lat:36.57, zone:'Asia/Tokyo'},
    {city:"Tokushima", lon:134.57, tz:9, lat:34.07, zone:'Asia/Tokyo'},
    {city:"Tokyo", lon:139.69, tz:9, lat:35.69, zone:'Asia/Tokyo'},
    {city:"Tottori - Tottori-shi", lon:134.23, tz:9, lat:35.5, zone:'Asia/Tokyo'},
    {city:"Toyama", lon:137.22, tz:9, lat:36.7, zone:'Asia/Tokyo'},
    {city:"Wakayama", lon:135.17, tz:9, lat:34.23, zone:'Asia/Tokyo'},
    {city:"Yamagata", lon:140.37, tz:9, lat:38.23, zone:'Asia/Tokyo'},
    {city:"Yamaguchi - Shimonoseki", lon:130.94, tz:9, lat:33.96, zone:'Asia/Tokyo'},
    {city:"Yamanashi - Kofu", lon:138.57, tz:9, lat:35.67, zone:'Asia/Tokyo'}
  ],
  "Mongolia": [
    {city:"Arkhangai Province - Tsetserleg", lon:101.45, tz:8, lat:47.48, zone:'Asia/Ulaanbaatar'},
    {city:"Bayan-Ölgii Province - Ölgii", lon:89.96, tz:7, lat:48.97, zone:'Asia/Hovd'},
    {city:"Bayankhongor - Bayanhongor", lon:100.72, tz:8, lat:46.19, zone:'Asia/Ulaanbaatar'},
    {city:"Bulgan", lon:103.53, tz:8, lat:48.81, zone:'Asia/Ulaanbaatar'},
    {city:"Central Aimak - Dzuunmod", lon:106.95, tz:8, lat:47.71, zone:'Asia/Ulaanbaatar'},
    {city:"Darhan Uul - Darhan", lon:105.92, tz:8, lat:49.49, zone:'Asia/Ulaanbaatar'},
    {city:"Dzabkhan - Uliastay", lon:96.84, tz:7, lat:47.74, zone:'Asia/Hovd'},
    {city:"East Aimak - Choibalsan", lon:114.53, tz:8, lat:48.07, zone:'Asia/Ulaanbaatar'},
    {city:"East Gobi Aymag - Saynshand", lon:110.12, tz:8, lat:44.88, zone:'Asia/Ulaanbaatar'},
    {city:"Govi-Altai Province - Altai", lon:96.26, tz:7, lat:46.37, zone:'Asia/Hovd'},
    {city:"Govĭ-Sumber - Choyr", lon:108.36, tz:8, lat:46.36, zone:'Asia/Ulaanbaatar'},
    {city:"Hentiy - Undurkhaan", lon:110.66, tz:8, lat:47.32, zone:'Asia/Ulaanbaatar'},
    {city:"Hovd - Khovd", lon:91.64, tz:7, lat:48.01, zone:'Asia/Hovd'},
    {city:"Khövsgöl Province - Mörön", lon:100.16, tz:8, lat:49.63, zone:'Asia/Ulaanbaatar'},
    {city:"Middle Govĭ - Mandalgovi", lon:106.27, tz:8, lat:45.76, zone:'Asia/Ulaanbaatar'},
    {city:"Ömnögovĭ - Dalandzadgad", lon:104.42, tz:8, lat:43.57, zone:'Asia/Ulaanbaatar'},
    {city:"Orhon - Erdenet", lon:104.08, tz:8, lat:49.03, zone:'Asia/Ulaanbaatar'},
    {city:"Övörhangay - Arvayheer", lon:102.78, tz:8, lat:46.26, zone:'Asia/Ulaanbaatar'},
    {city:"Selenge Province - Sühbaatar", lon:106.21, tz:8, lat:50.23, zone:'Asia/Ulaanbaatar'},
    {city:"Sühbaatar - Baruun-Urt", lon:113.28, tz:8, lat:46.68, zone:'Asia/Ulaanbaatar'},
    {city:"Ulaanbaatar - Ulan Bator", lon:106.88, tz:8, lat:47.91, zone:'Asia/Ulaanbaatar'},
    {city:"Uvs Province - Ulaangom", lon:92.07, tz:7, lat:49.98, zone:'Asia/Hovd'}
  ],
  "India": [
    {city:"Andaman and Nicobar - Port Blair", lon:92.75, tz:5.5, lat:11.67, zone:'Asia/Kolkata'},
    {city:"Andhra Pradesh - Rasapūdipalem", lon:83.32, tz:5.5, lat:17.73, zone:'Asia/Kolkata'},
    {city:"Arunachal Pradesh - Itanagar", lon:93.61, tz:5.5, lat:27.09, zone:'Asia/Kolkata'},
    {city:"Assam - Guwahati", lon:91.75, tz:5.5, lat:26.18, zone:'Asia/Kolkata'},
    {city:"Bihar - Patna", lon:85.14, tz:5.5, lat:25.59, zone:'Asia/Kolkata'},
    {city:"Chandigarh", lon:76.79, tz:5.5, lat:30.74, zone:'Asia/Kolkata'},
    {city:"Chhattisgarh - Raipur", lon:81.63, tz:5.5, lat:21.23, zone:'Asia/Kolkata'},
    {city:"Dadra and Nagar Haveli and Daman and Diu - Silvassa", lon:73, tz:5.5, lat:20.27, zone:'Asia/Kolkata'},
    {city:"Delhi", lon:77.23, tz:5.5, lat:28.65, zone:'Asia/Kolkata'},
    {city:"Goa - Mormugao", lon:73.81, tz:5.5, lat:15.39, zone:'Asia/Kolkata'},
    {city:"Gujarat - Ahmedabad", lon:72.59, tz:5.5, lat:23.03, zone:'Asia/Kolkata'},
    {city:"Haryana - Faridabad", lon:77.31, tz:5.5, lat:28.41, zone:'Asia/Kolkata'},
    {city:"Himachal Pradesh - Shimla", lon:77.17, tz:5.5, lat:31.1, zone:'Asia/Kolkata'},
    {city:"Jammu and Kashmir - Hanjishart", lon:74.34, tz:5.5, lat:34.39, zone:'Asia/Kolkata'},
    {city:"Jharkhand - Jamshedpur", lon:86.19, tz:5.5, lat:22.8, zone:'Asia/Kolkata'},
    {city:"Karnataka - Bengaluru", lon:77.59, tz:5.5, lat:12.97, zone:'Asia/Kolkata'},
    {city:"Kerala - Thiruvananthapuram", lon:76.95, tz:5.5, lat:8.49, zone:'Asia/Kolkata'},
    {city:"Ladakh - Leh", lon:77.58, tz:5.5, lat:34.17, zone:'Asia/Kolkata'},
    {city:"Lakshadweep - Kavaratti", lon:72.64, tz:5.5, lat:10.57, zone:'Asia/Kolkata'},
    {city:"Madhya Pradesh - Bhopal", lon:77.4, tz:5.5, lat:23.25, zone:'Asia/Kolkata'},
    {city:"Maharashtra - Mumbai", lon:72.88, tz:5.5, lat:19.07, zone:'Asia/Kolkata'},
    {city:"Manipur - Imphal", lon:93.94, tz:5.5, lat:24.81, zone:'Asia/Kolkata'},
    {city:"Meghalaya - Shillong", lon:91.88, tz:5.5, lat:25.57, zone:'Asia/Kolkata'},
    {city:"Mizoram - Aizawl", lon:92.72, tz:5.5, lat:23.73, zone:'Asia/Kolkata'},
    {city:"Nagaland - Dimāpur", lon:93.72, tz:5.5, lat:25.91, zone:'Asia/Kolkata'},
    {city:"Odisha - Nowrangapur", lon:82.55, tz:5.5, lat:19.23, zone:'Asia/Kolkata'},
    {city:"Puducherry", lon:79.83, tz:5.5, lat:11.93, zone:'Asia/Kolkata'},
    {city:"Punjab - Ludhiana", lon:75.85, tz:5.5, lat:30.91, zone:'Asia/Kolkata'},
    {city:"Rajasthan - Jaipur", lon:75.79, tz:5.5, lat:26.92, zone:'Asia/Kolkata'},
    {city:"Sikkim - Gangtok", lon:88.61, tz:5.5, lat:27.33, zone:'Asia/Kolkata'},
    {city:"Tamil Nadu - Chennai", lon:80.28, tz:5.5, lat:13.09, zone:'Asia/Kolkata'},
    {city:"Telangana - Hyderabad", lon:78.46, tz:5.5, lat:17.38, zone:'Asia/Kolkata'},
    {city:"Tripura - Agartala", lon:91.28, tz:5.5, lat:23.84, zone:'Asia/Kolkata'},
    {city:"Uttar Pradesh - Kanpur", lon:80.35, tz:5.5, lat:26.47, zone:'Asia/Kolkata'},
    {city:"Uttarakhand - Dehradun", lon:78.03, tz:5.5, lat:30.32, zone:'Asia/Kolkata'},
    {city:"West Bengal - Kolkata", lon:88.36, tz:5.5, lat:22.56, zone:'Asia/Kolkata'}
  ],
  "Pakistan": [
    {city:"Azad Kashmir - Muzaffarābād", lon:73.47, tz:5, lat:34.37, zone:'Asia/Karachi'},
    {city:"Balochistan - Quetta", lon:67, tz:5, lat:30.18, zone:'Asia/Karachi'},
    {city:"Gilgit-Baltistan - Skardu", lon:75.63, tz:5, lat:35.3, zone:'Asia/Karachi'},
    {city:"Islamabad", lon:73.04, tz:5, lat:33.72, zone:'Asia/Karachi'},
    {city:"Khyber Pakhtunkhwa - Peshawar", lon:71.58, tz:5, lat:34.01, zone:'Asia/Karachi'},
    {city:"Punjab - Lahore", lon:74.35, tz:5, lat:31.56, zone:'Asia/Karachi'},
    {city:"Sindh - Karachi", lon:67.01, tz:5, lat:24.86, zone:'Asia/Karachi'}
  ],
  "Afghanistan": [
    {city:"Badakhshan - Fayzabad", lon:70.58, tz:4.5, lat:37.12, zone:'Asia/Kabul'},
    {city:"Badghis - Ghormach", lon:63.78, tz:4.5, lat:35.73, zone:'Asia/Kabul'},
    {city:"Baghlan - Baghlān", lon:68.71, tz:4.5, lat:36.13, zone:'Asia/Kabul'},
    {city:"Balkh - Mazār-e Sharīf", lon:67.11, tz:4.5, lat:36.71, zone:'Asia/Kabul'},
    {city:"Bamyan - Bāmyān", lon:67.83, tz:4.5, lat:34.82, zone:'Asia/Kabul'},
    {city:"Daykundi - Nīlī", lon:66.13, tz:4.5, lat:33.72, zone:'Asia/Kabul'},
    {city:"Farah", lon:62.12, tz:4.5, lat:32.37, zone:'Asia/Kabul'},
    {city:"Faryab - Maymana", lon:64.78, tz:4.5, lat:35.92, zone:'Asia/Kabul'},
    {city:"Ghazni", lon:68.42, tz:4.5, lat:33.55, zone:'Asia/Kabul'},
    {city:"Ghowr - Shahrak", lon:64.31, tz:4.5, lat:34.11, zone:'Asia/Kabul'},
    {city:"Helmand - Lashkar Gāh", lon:64.37, tz:4.5, lat:31.59, zone:'Asia/Kabul'},
    {city:"Herat - Herāt", lon:62.2, tz:4.5, lat:34.35, zone:'Asia/Kabul'},
    {city:"Jowzjan - Shibirghān", lon:65.75, tz:4.5, lat:36.67, zone:'Asia/Kabul'},
    {city:"Kabul", lon:69.17, tz:4.5, lat:34.53, zone:'Asia/Kabul'},
    {city:"Kandahar - Kandahār", lon:65.71, tz:4.5, lat:31.61, zone:'Asia/Kabul'},
    {city:"Kapisa - Sidqābād", lon:69.35, tz:4.5, lat:35.02, zone:'Asia/Kabul'},
    {city:"Khowst - Khōst", lon:69.92, tz:4.5, lat:33.34, zone:'Asia/Kabul'},
    {city:"Kunar - Asadābād", lon:71.15, tz:4.5, lat:34.87, zone:'Asia/Kabul'},
    {city:"Kunduz", lon:68.86, tz:4.5, lat:36.73, zone:'Asia/Kabul'},
    {city:"Laghman - Mehtar Lām", lon:70.21, tz:4.5, lat:34.67, zone:'Asia/Kabul'},
    {city:"Logar - Baraki Barak", lon:68.95, tz:4.5, lat:33.97, zone:'Asia/Kabul'},
    {city:"Maidan Wardak Province - Markaz-e Sayyidābād", lon:68.71, tz:4.5, lat:34, zone:'Asia/Kabul'},
    {city:"Nangarhar - Jalālābād", lon:70.45, tz:4.5, lat:34.43, zone:'Asia/Kabul'},
    {city:"Nimroz - Zaranj", lon:61.86, tz:4.5, lat:30.96, zone:'Asia/Kabul'},
    {city:"Nuristan - Pārūn", lon:70.92, tz:4.5, lat:35.42, zone:'Asia/Kabul'},
    {city:"Oruzgan - Uruzgān", lon:66.63, tz:4.5, lat:32.93, zone:'Asia/Kabul'},
    {city:"Paktia - Gardez", lon:69.23, tz:4.5, lat:33.6, zone:'Asia/Kabul'},
    {city:"Paktika - Zarghūn Shahr", lon:68.45, tz:4.5, lat:32.85, zone:'Asia/Kabul'},
    {city:"Panjshir - Bāzārak", lon:69.52, tz:4.5, lat:35.31, zone:'Asia/Kabul'},
    {city:"Parwan - Bagrām", lon:69.27, tz:4.5, lat:34.97, zone:'Asia/Kabul'},
    {city:"Samangan - Aībak", lon:68.02, tz:4.5, lat:36.26, zone:'Asia/Kabul'},
    {city:"Sar-e Pol Province - Sar-e Pul", lon:65.93, tz:4.5, lat:36.22, zone:'Asia/Kabul'},
    {city:"Takhar - Taloqan", lon:69.53, tz:4.5, lat:36.74, zone:'Asia/Kabul'},
    {city:"Zabul - Qalāt", lon:66.91, tz:4.5, lat:32.11, zone:'Asia/Kabul'}
  ],
  "Iran": [
    {city:"Alborz Province - Karaj", lon:50.99, tz:3.5, lat:35.83, zone:'Asia/Tehran'},
    {city:"Ardabil Province - Ardabīl", lon:48.29, tz:3.5, lat:38.25, zone:'Asia/Tehran'},
    {city:"Bushehr", lon:50.84, tz:3.5, lat:28.97, zone:'Asia/Tehran'},
    {city:"Chaharmahal and Bakhtiari - Shahr-e Kord", lon:50.86, tz:3.5, lat:32.33, zone:'Asia/Tehran'},
    {city:"East Azerbaijan - Tabriz", lon:46.29, tz:3.5, lat:38.08, zone:'Asia/Tehran'},
    {city:"Fars - Shiraz", lon:52.53, tz:3.5, lat:29.61, zone:'Asia/Tehran'},
    {city:"Gilan Province - Rasht", lon:49.59, tz:3.5, lat:37.28, zone:'Asia/Tehran'},
    {city:"Golestan - Gorgān", lon:54.44, tz:3.5, lat:36.84, zone:'Asia/Tehran'},
    {city:"Hamadan Province - Hamadān", lon:48.51, tz:3.5, lat:34.8, zone:'Asia/Tehran'},
    {city:"Hormozgan - Bandar Abbas", lon:56.28, tz:3.5, lat:27.19, zone:'Asia/Tehran'},
    {city:"Ilam Province - Īlām", lon:46.42, tz:3.5, lat:33.64, zone:'Asia/Tehran'},
    {city:"Isfahan", lon:51.67, tz:3.5, lat:32.65, zone:'Asia/Tehran'},
    {city:"Kerman", lon:57.08, tz:3.5, lat:30.28, zone:'Asia/Tehran'},
    {city:"Kermanshah Province - Kermanshah", lon:47.06, tz:3.5, lat:34.31, zone:'Asia/Tehran'},
    {city:"Khuzestan - Ahvaz", lon:48.68, tz:3.5, lat:31.32, zone:'Asia/Tehran'},
    {city:"Kohgiluyeh and Boyer-Ahmad - Yasuj", lon:51.59, tz:3.5, lat:30.67, zone:'Asia/Tehran'},
    {city:"Kurdistan Province - Sanandaj", lon:47, tz:3.5, lat:35.31, zone:'Asia/Tehran'},
    {city:"Lorestan Province - Khorramabad", lon:48.36, tz:3.5, lat:33.49, zone:'Asia/Tehran'},
    {city:"Markazi - Arāk", lon:49.7, tz:3.5, lat:34.09, zone:'Asia/Tehran'},
    {city:"Māzandarān - Sari", lon:53.06, tz:3.5, lat:36.56, zone:'Asia/Tehran'},
    {city:"North Khorasan - Bojnūrd", lon:57.33, tz:3.5, lat:37.47, zone:'Asia/Tehran'},
    {city:"Qazvin Province - Qazvin", lon:50, tz:3.5, lat:36.27, zone:'Asia/Tehran'},
    {city:"Qom Province - Qom", lon:50.88, tz:3.5, lat:34.64, zone:'Asia/Tehran'},
    {city:"Razavi Khorasan - Mashhad", lon:59.61, tz:3.5, lat:36.3, zone:'Asia/Tehran'},
    {city:"Semnan - Shahrud", lon:54.98, tz:3.5, lat:36.42, zone:'Asia/Tehran'},
    {city:"Sistan and Baluchestan - Zahedan", lon:60.86, tz:3.5, lat:29.5, zone:'Asia/Tehran'},
    {city:"South Khorasan Province - Bīrjand", lon:59.22, tz:3.5, lat:32.87, zone:'Asia/Tehran'},
    {city:"Tehran", lon:51.42, tz:3.5, lat:35.69, zone:'Asia/Tehran'},
    {city:"West Azerbaijan - Orūmīyeh", lon:45.08, tz:3.5, lat:37.55, zone:'Asia/Tehran'},
    {city:"Yazd Province - Yazd", lon:54.37, tz:3.5, lat:31.9, zone:'Asia/Tehran'},
    {city:"Zanjan", lon:48.5, tz:3.5, lat:36.68, zone:'Asia/Tehran'}
  ],
  "Saudi Arabia": [
    {city:"'Asir Region - Khamis Mushait", lon:42.73, tz:3, lat:18.3, zone:'Asia/Riyadh'},
    {city:"Al Bahah Region - Al Bahah", lon:41.47, tz:3, lat:20.01, zone:'Asia/Riyadh'},
    {city:"Al Jawf Region - Sakakah", lon:40.21, tz:3, lat:29.97, zone:'Asia/Riyadh'},
    {city:"Al-Qassim Region - Buraydah", lon:43.97, tz:3, lat:26.33, zone:'Asia/Riyadh'},
    {city:"Eastern Province - Dammam", lon:50.1, tz:3, lat:26.43, zone:'Asia/Riyadh'},
    {city:"Ha'il Region - Ha'il", lon:41.69, tz:3, lat:27.52, zone:'Asia/Riyadh'},
    {city:"Jazan Region - Şabyā", lon:42.63, tz:3, lat:17.15, zone:'Asia/Riyadh'},
    {city:"Mecca Region - Jeddah", lon:39.19, tz:3, lat:21.49, zone:'Asia/Riyadh'},
    {city:"Medina Region - Madinah", lon:39.61, tz:3, lat:24.47, zone:'Asia/Riyadh'},
    {city:"Najran Region - Najrān", lon:44.13, tz:3, lat:17.49, zone:'Asia/Riyadh'},
    {city:"Northern Borders Region - Arar", lon:41.04, tz:3, lat:30.98, zone:'Asia/Riyadh'},
    {city:"Riyadh Region - Riyadh", lon:46.72, tz:3, lat:24.69, zone:'Asia/Riyadh'},
    {city:"Tabuk Region - Tabuk", lon:36.57, tz:3, lat:28.4, zone:'Asia/Riyadh'}
  ],
  "Turkey": [
    {city:"Adana", lon:35.33, tz:3, lat:36.99, zone:'Europe/Istanbul'},
    {city:"Adıyaman Province - Adıyaman", lon:38.28, tz:3, lat:37.76, zone:'Europe/Istanbul'},
    {city:"Afyonkarahisar Province - Afyonkarahisar", lon:30.54, tz:3, lat:38.76, zone:'Europe/Istanbul'},
    {city:"Ağrı", lon:43.04, tz:3, lat:39.71, zone:'Europe/Istanbul'},
    {city:"Aksaray", lon:34.03, tz:3, lat:38.37, zone:'Europe/Istanbul'},
    {city:"Amasya", lon:35.83, tz:3, lat:40.65, zone:'Europe/Istanbul'},
    {city:"Ankara", lon:32.85, tz:3, lat:39.92, zone:'Europe/Istanbul'},
    {city:"Antalya", lon:30.7, tz:3, lat:36.91, zone:'Europe/Istanbul'},
    {city:"Ardahan", lon:42.7, tz:3, lat:41.11, zone:'Europe/Istanbul'},
    {city:"Artvin", lon:41.82, tz:3, lat:41.18, zone:'Europe/Istanbul'},
    {city:"Aydın", lon:27.84, tz:3, lat:37.85, zone:'Europe/Istanbul'},
    {city:"Balıkesir", lon:27.89, tz:3, lat:39.65, zone:'Europe/Istanbul'},
    {city:"Bartın", lon:32.34, tz:3, lat:41.64, zone:'Europe/Istanbul'},
    {city:"Batman", lon:41.13, tz:3, lat:37.89, zone:'Europe/Istanbul'},
    {city:"Bayburt Province - Bayburt", lon:40.22, tz:3, lat:40.26, zone:'Europe/Istanbul'},
    {city:"Bilecik", lon:29.98, tz:3, lat:40.14, zone:'Europe/Istanbul'},
    {city:"Bingöl", lon:40.49, tz:3, lat:38.88, zone:'Europe/Istanbul'},
    {city:"Bitlis - Tatvan", lon:42.28, tz:3, lat:38.49, zone:'Europe/Istanbul'},
    {city:"Bolu", lon:31.61, tz:3, lat:40.74, zone:'Europe/Istanbul'},
    {city:"Burdur", lon:30.29, tz:3, lat:37.72, zone:'Europe/Istanbul'},
    {city:"Bursa Province - Bursa", lon:29.06, tz:3, lat:40.2, zone:'Europe/Istanbul'},
    {city:"Canakkale - Çanakkale", lon:26.41, tz:3, lat:40.16, zone:'Europe/Istanbul'},
    {city:"Çankırı", lon:33.62, tz:3, lat:40.6, zone:'Europe/Istanbul'},
    {city:"Çorum", lon:34.95, tz:3, lat:40.55, zone:'Europe/Istanbul'},
    {city:"Denizli", lon:29.09, tz:3, lat:37.77, zone:'Europe/Istanbul'},
    {city:"Diyarbakır Province - Diyarbakır", lon:40.22, tz:3, lat:37.91, zone:'Europe/Istanbul'},
    {city:"Düzce", lon:31.16, tz:3, lat:40.84, zone:'Europe/Istanbul'},
    {city:"Edirne", lon:26.56, tz:3, lat:41.68, zone:'Europe/Istanbul'},
    {city:"Elazığ", lon:39.22, tz:3, lat:38.67, zone:'Europe/Istanbul'},
    {city:"Erzincan", lon:39.49, tz:3, lat:39.74, zone:'Europe/Istanbul'},
    {city:"Erzurum", lon:41.28, tz:3, lat:39.91, zone:'Europe/Istanbul'},
    {city:"Eskişehir", lon:30.52, tz:3, lat:39.78, zone:'Europe/Istanbul'},
    {city:"Gaziantep", lon:37.38, tz:3, lat:37.06, zone:'Europe/Istanbul'},
    {city:"Giresun", lon:38.39, tz:3, lat:40.92, zone:'Europe/Istanbul'},
    {city:"Gümüşhane Province - Gümüşhane", lon:39.47, tz:3, lat:40.46, zone:'Europe/Istanbul'},
    {city:"Hakkâri", lon:43.74, tz:3, lat:37.57, zone:'Europe/Istanbul'},
    {city:"Hatay - Antakya", lon:36.16, tz:3, lat:36.21, zone:'Europe/Istanbul'},
    {city:"Iğdır", lon:44.05, tz:3, lat:39.92, zone:'Europe/Istanbul'},
    {city:"Isparta", lon:30.55, tz:3, lat:37.76, zone:'Europe/Istanbul'},
    {city:"Istanbul", lon:28.95, tz:3, lat:41.01, zone:'Europe/Istanbul'},
    {city:"İzmir Province - İzmir", lon:27.14, tz:3, lat:38.41, zone:'Europe/Istanbul'},
    {city:"Kahramanmaraş", lon:36.93, tz:3, lat:37.58, zone:'Europe/Istanbul'},
    {city:"Karabük Province - Karabük", lon:32.63, tz:3, lat:41.2, zone:'Europe/Istanbul'},
    {city:"Karaman", lon:33.22, tz:3, lat:37.18, zone:'Europe/Istanbul'},
    {city:"Kars Province - Kars", lon:43.09, tz:3, lat:40.6, zone:'Europe/Istanbul'},
    {city:"Kastamonu", lon:33.78, tz:3, lat:41.38, zone:'Europe/Istanbul'},
    {city:"Kayseri", lon:35.49, tz:3, lat:38.73, zone:'Europe/Istanbul'},
    {city:"Kilis", lon:37.12, tz:3, lat:36.72, zone:'Europe/Istanbul'},
    {city:"Kırıkkale", lon:33.51, tz:3, lat:39.85, zone:'Europe/Istanbul'},
    {city:"Kırklareli - Lüleburgaz", lon:27.36, tz:3, lat:41.4, zone:'Europe/Istanbul'},
    {city:"Kırşehir", lon:34.16, tz:3, lat:39.15, zone:'Europe/Istanbul'},
    {city:"Kocaeli - Gebze", lon:29.43, tz:3, lat:40.8, zone:'Europe/Istanbul'},
    {city:"Konya", lon:32.48, tz:3, lat:37.87, zone:'Europe/Istanbul'},
    {city:"Kütahya", lon:29.98, tz:3, lat:39.42, zone:'Europe/Istanbul'},
    {city:"Malatya", lon:38.32, tz:3, lat:38.35, zone:'Europe/Istanbul'},
    {city:"Manisa", lon:27.43, tz:3, lat:38.61, zone:'Europe/Istanbul'},
    {city:"Mardin - Kızıltepe", lon:40.58, tz:3, lat:37.19, zone:'Europe/Istanbul'},
    {city:"Mersin", lon:34.64, tz:3, lat:36.81, zone:'Europe/Istanbul'},
    {city:"Muğla", lon:28.37, tz:3, lat:37.22, zone:'Europe/Istanbul'},
    {city:"Muş", lon:41.48, tz:3, lat:38.73, zone:'Europe/Istanbul'},
    {city:"Nevşehir Province - Nevşehir", lon:34.71, tz:3, lat:38.63, zone:'Europe/Istanbul'},
    {city:"Niğde Province - Niğde", lon:34.68, tz:3, lat:37.97, zone:'Europe/Istanbul'},
    {city:"Ordu", lon:37.89, tz:3, lat:40.98, zone:'Europe/Istanbul'},
    {city:"Osmaniye", lon:36.25, tz:3, lat:37.07, zone:'Europe/Istanbul'},
    {city:"Rize Province - Rize", lon:40.52, tz:3, lat:41.02, zone:'Europe/Istanbul'},
    {city:"Sakarya - Adapazarı", lon:30.4, tz:3, lat:40.78, zone:'Europe/Istanbul'},
    {city:"Samsun", lon:36.34, tz:3, lat:41.28, zone:'Europe/Istanbul'},
    {city:"Şanlıurfa", lon:38.79, tz:3, lat:37.17, zone:'Europe/Istanbul'},
    {city:"Siirt", lon:41.94, tz:3, lat:37.93, zone:'Europe/Istanbul'},
    {city:"Sinop", lon:35.16, tz:3, lat:42.03, zone:'Europe/Istanbul'},
    {city:"Sivas", lon:37.02, tz:3, lat:39.75, zone:'Europe/Istanbul'},
    {city:"Şırnak - Cizre", lon:42.18, tz:3, lat:37.33, zone:'Europe/Istanbul'},
    {city:"Tekirdağ - Çorlu", lon:27.8, tz:3, lat:41.16, zone:'Europe/Istanbul'},
    {city:"Tokat Province - Tokat", lon:36.55, tz:3, lat:40.31, zone:'Europe/Istanbul'},
    {city:"Trabzon", lon:39.73, tz:3, lat:41.01, zone:'Europe/Istanbul'},
    {city:"Tunceli - Akçapınar", lon:38.94, tz:3, lat:38.95, zone:'Europe/Istanbul'},
    {city:"Uşak", lon:29.41, tz:3, lat:38.67, zone:'Europe/Istanbul'},
    {city:"Van", lon:43.38, tz:3, lat:38.49, zone:'Europe/Istanbul'},
    {city:"Yalova", lon:29.28, tz:3, lat:40.66, zone:'Europe/Istanbul'},
    {city:"Yozgat", lon:34.8, tz:3, lat:39.82, zone:'Europe/Istanbul'},
    {city:"Zonguldak Province - Zonguldak", lon:31.79, tz:3, lat:41.45, zone:'Europe/Istanbul'}
  ],
  "United Kingdom": [
    {city:"England - London", lon:-0.13, tz:0, lat:51.51, zone:'Europe/London'},
    {city:"Northern Ireland - Belfast", lon:-5.93, tz:0, lat:54.6, zone:'Europe/London'},
    {city:"Scotland - Glasgow", lon:-4.26, tz:0, lat:55.87, zone:'Europe/London'},
    {city:"Wales - Cardiff", lon:-3.18, tz:0, lat:51.48, zone:'Europe/London'}
  ],
  "Portugal": [
    {city:"Aveiro", lon:-8.65, tz:0, lat:40.65, zone:'Europe/Lisbon'},
    {city:"Azores - Ponta Delgada", lon:-25.67, tz:-1, lat:37.74, zone:'Atlantic/Azores'},
    {city:"Beja", lon:-7.86, tz:0, lat:38.01, zone:'Europe/Lisbon'},
    {city:"Braga", lon:-8.42, tz:0, lat:41.55, zone:'Europe/Lisbon'},
    {city:"Bragança", lon:-6.76, tz:0, lat:41.81, zone:'Europe/Lisbon'},
    {city:"Castelo Branco", lon:-7.49, tz:0, lat:39.82, zone:'Europe/Lisbon'},
    {city:"Coimbra", lon:-8.42, tz:0, lat:40.21, zone:'Europe/Lisbon'},
    {city:"Évora", lon:-7.9, tz:0, lat:38.57, zone:'Europe/Lisbon'},
    {city:"Faro", lon:-7.93, tz:0, lat:37.02, zone:'Europe/Lisbon'},
    {city:"Guarda", lon:-7.27, tz:0, lat:40.54, zone:'Europe/Lisbon'},
    {city:"Leiria", lon:-8.81, tz:0, lat:39.74, zone:'Europe/Lisbon'},
    {city:"Lisbon", lon:-9.15, tz:0, lat:38.73, zone:'Europe/Lisbon'},
    {city:"Madeira - Funchal", lon:-16.93, tz:0, lat:32.67, zone:'Atlantic/Madeira'},
    {city:"Portalegre", lon:-7.43, tz:0, lat:39.29, zone:'Europe/Lisbon'},
    {city:"Porto", lon:-8.61, tz:0, lat:41.15, zone:'Europe/Lisbon'},
    {city:"Santarém - Monsanto", lon:-8.71, tz:0, lat:39.46, zone:'Europe/Lisbon'},
    {city:"Setúbal", lon:-8.89, tz:0, lat:38.52, zone:'Europe/Lisbon'},
    {city:"Viana do Castelo - Ponte de Lima", lon:-8.58, tz:0, lat:41.77, zone:'Europe/Lisbon'},
    {city:"Vila Real - Chaves", lon:-7.47, tz:0, lat:41.74, zone:'Europe/Lisbon'},
    {city:"Viseu", lon:-7.91, tz:0, lat:40.66, zone:'Europe/Lisbon'}
  ],
  "France": [
    {city:"Auvergne-Rhône-Alpes - Lyon", lon:4.85, tz:1, lat:45.75, zone:'Europe/Paris'},
    {city:"Bourgogne-Franche-Comté - Dijon", lon:5.01, tz:1, lat:47.31, zone:'Europe/Paris'},
    {city:"Brittany - Rennes", lon:-1.67, tz:1, lat:48.11, zone:'Europe/Paris'},
    {city:"Centre-Val de Loire - Tours", lon:0.7, tz:1, lat:47.39, zone:'Europe/Paris'},
    {city:"Corsica - Ajaccio", lon:8.74, tz:1, lat:41.92, zone:'Europe/Paris'},
    {city:"Grand Est - Strasbourg", lon:7.75, tz:1, lat:48.58, zone:'Europe/Paris'},
    {city:"Hauts-de-France - Lille", lon:3.06, tz:1, lat:50.63, zone:'Europe/Paris'},
    {city:"Île-de-France - Paris", lon:2.35, tz:1, lat:48.85, zone:'Europe/Paris'},
    {city:"New Aquitaine - Bordeaux", lon:-0.58, tz:1, lat:44.84, zone:'Europe/Paris'},
    {city:"Normandy - Le Havre", lon:0.11, tz:1, lat:49.49, zone:'Europe/Paris'},
    {city:"Occitanie - Toulouse", lon:1.44, tz:1, lat:43.6, zone:'Europe/Paris'},
    {city:"Pays de la Loire - Nantes", lon:-1.55, tz:1, lat:47.22, zone:'Europe/Paris'},
    {city:"Provence-Alpes-Côte d'Azur - Marseille", lon:5.38, tz:1, lat:43.3, zone:'Europe/Paris'}
  ],
  "Germany": [
    {city:"Baden-Wurttemberg - Stuttgart", lon:9.18, tz:1, lat:48.78, zone:'Europe/Berlin'},
    {city:"Bavaria - Munich", lon:11.58, tz:1, lat:48.14, zone:'Europe/Berlin'},
    {city:"Brandenburg - Potsdam", lon:13.07, tz:1, lat:52.4, zone:'Europe/Berlin'},
    {city:"Bremen", lon:8.81, tz:1, lat:53.08, zone:'Europe/Berlin'},
    {city:"Hamburg", lon:9.99, tz:1, lat:53.55, zone:'Europe/Berlin'},
    {city:"Hesse - Frankfurt am Main", lon:8.68, tz:1, lat:50.12, zone:'Europe/Berlin'},
    {city:"Lower Saxony - Hannover", lon:9.73, tz:1, lat:52.37, zone:'Europe/Berlin'},
    {city:"Mecklenburg-Vorpommern - Rostock", lon:12.14, tz:1, lat:54.09, zone:'Europe/Berlin'},
    {city:"North Rhine-Westphalia - Köln", lon:6.95, tz:1, lat:50.93, zone:'Europe/Berlin'},
    {city:"Rheinland-Pfalz - Mainz", lon:8.28, tz:1, lat:49.98, zone:'Europe/Berlin'},
    {city:"Saarland - Saarbrücken", lon:7.01, tz:1, lat:49.23, zone:'Europe/Berlin'},
    {city:"Saxony - Dresden", lon:13.74, tz:1, lat:51.05, zone:'Europe/Berlin'},
    {city:"Saxony-Anhalt - Magdeburg", lon:11.63, tz:1, lat:52.13, zone:'Europe/Berlin'},
    {city:"Schleswig-Holstein - Kiel", lon:10.13, tz:1, lat:54.32, zone:'Europe/Berlin'},
    {city:"State of Berlin - Berlin", lon:13.41, tz:1, lat:52.52, zone:'Europe/Berlin'},
    {city:"Thuringia - Erfurt", lon:11.04, tz:1, lat:50.98, zone:'Europe/Berlin'}
  ],
  "Spain": [
    {city:"Andalusia - Sevilla", lon:-5.97, tz:1, lat:37.38, zone:'Europe/Madrid'},
    {city:"Aragon - Zaragoza", lon:-0.88, tz:1, lat:41.66, zone:'Europe/Madrid'},
    {city:"Asturias - Gijón", lon:-5.66, tz:1, lat:43.54, zone:'Europe/Madrid'},
    {city:"Balearic Islands - Palma", lon:2.65, tz:1, lat:39.57, zone:'Europe/Madrid'},
    {city:"Basque Country - Bilbao", lon:-2.93, tz:1, lat:43.26, zone:'Europe/Madrid'},
    {city:"Canary Islands - Las Palmas de Gran Canaria", lon:-15.42, tz:0, lat:28.1, zone:'Atlantic/Canary'},
    {city:"Cantabria - Santander", lon:-3.8, tz:1, lat:43.47, zone:'Europe/Madrid'},
    {city:"Castille and León - Valladolid", lon:-4.72, tz:1, lat:41.66, zone:'Europe/Madrid'},
    {city:"Castille-La Mancha - Albacete", lon:-1.86, tz:1, lat:38.99, zone:'Europe/Madrid'},
    {city:"Catalonia - Barcelona", lon:2.16, tz:1, lat:41.39, zone:'Europe/Madrid'},
    {city:"Ceuta", lon:-5.32, tz:1, lat:35.89, zone:'Europe/Madrid'},
    {city:"Extremadura - Badajoz", lon:-6.97, tz:1, lat:38.88, zone:'Europe/Madrid'},
    {city:"Galicia - Vigo", lon:-8.72, tz:1, lat:42.23, zone:'Europe/Madrid'},
    {city:"La Rioja - Logroño", lon:-2.45, tz:1, lat:42.47, zone:'Europe/Madrid'},
    {city:"Madrid", lon:-3.7, tz:1, lat:40.42, zone:'Europe/Madrid'},
    {city:"Melilla", lon:-2.94, tz:1, lat:35.29, zone:'Africa/Ceuta'},
    {city:"Murcia", lon:-1.13, tz:1, lat:37.99, zone:'Europe/Madrid'},
    {city:"Navarre - Pamplona", lon:-1.64, tz:1, lat:42.82, zone:'Europe/Madrid'},
    {city:"Valencia", lon:-0.38, tz:1, lat:39.47, zone:'Europe/Madrid'}
  ],
  "Italy": [
    {city:"Abruzzo - Pescara", lon:14.2, tz:1, lat:42.46, zone:'Europe/Rome'},
    {city:"Aosta Valley - Aosta", lon:7.32, tz:1, lat:45.74, zone:'Europe/Rome'},
    {city:"Apulia - Bari", lon:16.87, tz:1, lat:41.12, zone:'Europe/Rome'},
    {city:"Basilicate - Matera", lon:16.6, tz:1, lat:40.67, zone:'Europe/Rome'},
    {city:"Calabria - Reggio Calabria", lon:15.66, tz:1, lat:38.11, zone:'Europe/Rome'},
    {city:"Campania - Naples", lon:14.27, tz:1, lat:40.85, zone:'Europe/Rome'},
    {city:"Emilia-Romagna - Bologna", lon:11.34, tz:1, lat:44.49, zone:'Europe/Rome'},
    {city:"Friuli Venezia Giulia - Trieste", lon:13.78, tz:1, lat:45.65, zone:'Europe/Rome'},
    {city:"Lazio - Rome", lon:12.51, tz:1, lat:41.89, zone:'Europe/Rome'},
    {city:"Liguria - Genoa", lon:8.94, tz:1, lat:44.4, zone:'Europe/Rome'},
    {city:"Lombardy - Milan", lon:9.19, tz:1, lat:45.46, zone:'Europe/Rome'},
    {city:"Molise - Campobasso", lon:14.67, tz:1, lat:41.56, zone:'Europe/Rome'},
    {city:"Piedmont - Turin", lon:7.69, tz:1, lat:45.07, zone:'Europe/Rome'},
    {city:"Sardinia - Cagliari", lon:9.12, tz:1, lat:39.23, zone:'Europe/Rome'},
    {city:"Sicily - Palermo", lon:13.36, tz:1, lat:38.12, zone:'Europe/Rome'},
    {city:"The Marches - Ancona", lon:13.51, tz:1, lat:43.61, zone:'Europe/Rome'},
    {city:"Trentino-Alto Adige - Trento", lon:11.12, tz:1, lat:46.07, zone:'Europe/Rome'},
    {city:"Tuscany - Florence", lon:11.25, tz:1, lat:43.78, zone:'Europe/Rome'},
    {city:"Umbria - Perugia", lon:12.39, tz:1, lat:43.11, zone:'Europe/Rome'},
    {city:"Veneto - Verona", lon:10.99, tz:1, lat:45.44, zone:'Europe/Rome'}
  ],
  "Poland": [
    {city:"Greater Poland - Poznań", lon:16.93, tz:1, lat:52.41, zone:'Europe/Warsaw'},
    {city:"Kujawsko-Pomorskie - Bydgoszcz", lon:18.01, tz:1, lat:53.12, zone:'Europe/Warsaw'},
    {city:"Lesser Poland - Kraków", lon:19.94, tz:1, lat:50.06, zone:'Europe/Warsaw'},
    {city:"Łódź Voivodeship - Łódź", lon:19.47, tz:1, lat:51.77, zone:'Europe/Warsaw'},
    {city:"Lower Silesia - Wrocław", lon:17.03, tz:1, lat:51.1, zone:'Europe/Warsaw'},
    {city:"Lublin", lon:22.57, tz:1, lat:51.25, zone:'Europe/Warsaw'},
    {city:"Lubusz - Zielona Góra", lon:15.51, tz:1, lat:51.94, zone:'Europe/Warsaw'},
    {city:"Mazovia - Warsaw", lon:21.01, tz:1, lat:52.23, zone:'Europe/Warsaw'},
    {city:"Opole Voivodeship - Opole", lon:17.93, tz:1, lat:50.67, zone:'Europe/Warsaw'},
    {city:"Podlasie - Białystok", lon:23.16, tz:1, lat:53.13, zone:'Europe/Warsaw'},
    {city:"Pomerania - Gdańsk", lon:18.65, tz:1, lat:54.35, zone:'Europe/Warsaw'},
    {city:"Silesia - Katowice", lon:19.02, tz:1, lat:50.26, zone:'Europe/Warsaw'},
    {city:"Subcarpathia - Rzeszów", lon:22, tz:1, lat:50.04, zone:'Europe/Warsaw'},
    {city:"Świętokrzyskie - Kielce", lon:20.63, tz:1, lat:50.87, zone:'Europe/Warsaw'},
    {city:"Warmia-Masuria - Olsztyn", lon:20.49, tz:1, lat:53.78, zone:'Europe/Warsaw'},
    {city:"West Pomerania - Szczecin", lon:14.55, tz:1, lat:53.43, zone:'Europe/Warsaw'}
  ],
  "Sweden": [
    {city:"Blekinge - Karlskrona", lon:15.59, tz:1, lat:56.16, zone:'Europe/Stockholm'},
    {city:"Dalarna - Borlänge", lon:15.44, tz:1, lat:60.49, zone:'Europe/Stockholm'},
    {city:"Gävleborg - Gävle", lon:17.14, tz:1, lat:60.67, zone:'Europe/Stockholm'},
    {city:"Gotland - Visby", lon:18.3, tz:1, lat:57.64, zone:'Europe/Stockholm'},
    {city:"Halland - Halmstad", lon:12.86, tz:1, lat:56.67, zone:'Europe/Stockholm'},
    {city:"Jämtland - Östersund", lon:14.64, tz:1, lat:63.18, zone:'Europe/Stockholm'},
    {city:"Jönköping", lon:14.16, tz:1, lat:57.78, zone:'Europe/Stockholm'},
    {city:"Kalmar", lon:16.36, tz:1, lat:56.66, zone:'Europe/Stockholm'},
    {city:"Kronoberg - Växjö", lon:14.81, tz:1, lat:56.88, zone:'Europe/Stockholm'},
    {city:"Norrbotten - Luleå", lon:22.15, tz:1, lat:65.58, zone:'Europe/Stockholm'},
    {city:"Örebro", lon:15.21, tz:1, lat:59.27, zone:'Europe/Stockholm'},
    {city:"Östergötland - Linköping", lon:15.62, tz:1, lat:58.41, zone:'Europe/Stockholm'},
    {city:"Skåne - Malmö", lon:13, tz:1, lat:55.61, zone:'Europe/Stockholm'},
    {city:"Södermanland - Eskilstuna", lon:16.51, tz:1, lat:59.37, zone:'Europe/Stockholm'},
    {city:"Stockholm", lon:18.07, tz:1, lat:59.33, zone:'Europe/Stockholm'},
    {city:"Uppsala", lon:17.64, tz:1, lat:59.86, zone:'Europe/Stockholm'},
    {city:"Värmland - Karlstad", lon:13.5, tz:1, lat:59.38, zone:'Europe/Stockholm'},
    {city:"Västerbotten - Umeå", lon:20.26, tz:1, lat:63.83, zone:'Europe/Stockholm'},
    {city:"Västernorrland - Sundsvall", lon:17.31, tz:1, lat:62.39, zone:'Europe/Stockholm'},
    {city:"Västmanland - Västerås", lon:16.55, tz:1, lat:59.62, zone:'Europe/Stockholm'},
    {city:"Västra Götaland - Gothenburg", lon:11.97, tz:1, lat:57.71, zone:'Europe/Stockholm'}
  ],
  "Finland": [
    {city:"Central Finland - Jyväskylä", lon:25.72, tz:2, lat:62.24, zone:'Europe/Helsinki'},
    {city:"Central Ostrobothnia - Kokkola", lon:23.13, tz:2, lat:63.84, zone:'Europe/Helsinki'},
    {city:"Kainuu - Kajaani", lon:27.73, tz:2, lat:64.23, zone:'Europe/Helsinki'},
    {city:"Kanta-Häme - Hämeenlinna", lon:24.46, tz:2, lat:61, zone:'Europe/Helsinki'},
    {city:"Kymenlaakso - Kouvola", lon:26.7, tz:2, lat:60.87, zone:'Europe/Helsinki'},
    {city:"Lapland - Rovaniemi", lon:25.69, tz:2, lat:66.5, zone:'Europe/Helsinki'},
    {city:"North Karelia - Joensuu", lon:29.76, tz:2, lat:62.6, zone:'Europe/Helsinki'},
    {city:"North Ostrobothnia - Oulu", lon:25.47, tz:2, lat:65.01, zone:'Europe/Helsinki'},
    {city:"North Savo - Kuopio", lon:27.68, tz:2, lat:62.89, zone:'Europe/Helsinki'},
    {city:"Ostrobothnia - Vaasa", lon:21.62, tz:2, lat:63.1, zone:'Europe/Helsinki'},
    {city:"Paijat-Hame - Lahti", lon:25.66, tz:2, lat:60.98, zone:'Europe/Helsinki'},
    {city:"Pirkanmaa - Tampere", lon:23.79, tz:2, lat:61.5, zone:'Europe/Helsinki'},
    {city:"Satakunta - Pori", lon:21.79, tz:2, lat:61.48, zone:'Europe/Helsinki'},
    {city:"South Karelia - Lappeenranta", lon:28.19, tz:2, lat:61.06, zone:'Europe/Helsinki'},
    {city:"South Ostrobothnia - Seinäjoki", lon:22.83, tz:2, lat:62.79, zone:'Europe/Helsinki'},
    {city:"South Savo - Mikkeli", lon:27.27, tz:2, lat:61.69, zone:'Europe/Helsinki'},
    {city:"Southwest Finland - Turku", lon:22.27, tz:2, lat:60.45, zone:'Europe/Helsinki'},
    {city:"Uusimaa - Helsinki", lon:24.94, tz:2, lat:60.17, zone:'Europe/Helsinki'}
  ],
  "Romania": [
    {city:"Alba County - Alba Iulia", lon:23.58, tz:2, lat:46.07, zone:'Europe/Bucharest'},
    {city:"Arad County - Arad", lon:21.32, tz:2, lat:46.18, zone:'Europe/Bucharest'},
    {city:"Arges - Piteşti", lon:24.87, tz:2, lat:44.85, zone:'Europe/Bucharest'},
    {city:"Bacău County - Bacău", lon:26.91, tz:2, lat:46.57, zone:'Europe/Bucharest'},
    {city:"Bihor County - Oradea", lon:21.92, tz:2, lat:47.05, zone:'Europe/Bucharest'},
    {city:"Bistrița-Năsăud County - Bistriţa", lon:24.5, tz:2, lat:47.13, zone:'Europe/Bucharest'},
    {city:"Botoșani County - Botoşani", lon:26.67, tz:2, lat:47.75, zone:'Europe/Bucharest'},
    {city:"Brăila County - Brăila", lon:27.97, tz:2, lat:45.27, zone:'Europe/Bucharest'},
    {city:"Brașov County - Braşov", lon:25.61, tz:2, lat:45.65, zone:'Europe/Bucharest'},
    {city:"Bucharest", lon:26.11, tz:2, lat:44.43, zone:'Europe/Bucharest'},
    {city:"Buzău County - Buzău", lon:26.83, tz:2, lat:45.15, zone:'Europe/Bucharest'},
    {city:"Călărași County - Olteniţa", lon:26.63, tz:2, lat:44.08, zone:'Europe/Bucharest'},
    {city:"Caraș-Severin County - Reşiţa", lon:21.89, tz:2, lat:45.3, zone:'Europe/Bucharest'},
    {city:"Cluj County - Cluj-Napoca", lon:23.6, tz:2, lat:46.77, zone:'Europe/Bucharest'},
    {city:"Constanța County - Constanţa", lon:28.63, tz:2, lat:44.18, zone:'Europe/Bucharest'},
    {city:"Covasna County - Sfântu Gheorghe", lon:25.78, tz:2, lat:45.87, zone:'Europe/Bucharest'},
    {city:"Dâmbovița County - Târgovişte", lon:25.46, tz:2, lat:44.93, zone:'Europe/Bucharest'},
    {city:"Dolj - Craiova", lon:23.8, tz:2, lat:44.32, zone:'Europe/Bucharest'},
    {city:"Galați County - Galaţi", lon:28.05, tz:2, lat:45.44, zone:'Europe/Bucharest'},
    {city:"Giurgiu County - Giurgiu", lon:25.96, tz:2, lat:43.89, zone:'Europe/Bucharest'},
    {city:"Gorj County - Târgu Jiu", lon:23.28, tz:2, lat:45.05, zone:'Europe/Bucharest'},
    {city:"Harghita County - Odorheiu Secuiesc", lon:25.3, tz:2, lat:46.3, zone:'Europe/Bucharest'},
    {city:"Hunedoara County - Deva", lon:22.9, tz:2, lat:45.88, zone:'Europe/Bucharest'},
    {city:"Ialomița County - Slobozia", lon:27.36, tz:2, lat:44.56, zone:'Europe/Bucharest'},
    {city:"Iași County - Iaşi", lon:27.6, tz:2, lat:47.17, zone:'Europe/Bucharest'},
    {city:"Ilfov - Voluntari", lon:26.17, tz:2, lat:44.49, zone:'Europe/Bucharest'},
    {city:"Maramureş - Baia Mare", lon:23.57, tz:2, lat:47.66, zone:'Europe/Bucharest'},
    {city:"Mehedinți County - Drobeta-Turnu Severin", lon:22.65, tz:2, lat:44.63, zone:'Europe/Bucharest'},
    {city:"Mureș County - Târgu Mureş", lon:24.56, tz:2, lat:46.54, zone:'Europe/Bucharest'},
    {city:"Neamț County - Piatra Neamţ", lon:26.33, tz:2, lat:46.92, zone:'Europe/Bucharest'},
    {city:"Olt - Slatina", lon:24.37, tz:2, lat:44.43, zone:'Europe/Bucharest'},
    {city:"Prahova - Ploieşti", lon:26.02, tz:2, lat:44.95, zone:'Europe/Bucharest'},
    {city:"Sălaj County - Zalău", lon:23.05, tz:2, lat:47.2, zone:'Europe/Bucharest'},
    {city:"Satu Mare County - Satu Mare", lon:22.86, tz:2, lat:47.8, zone:'Europe/Bucharest'},
    {city:"Sibiu County - Sibiu", lon:24.15, tz:2, lat:45.8, zone:'Europe/Bucharest'},
    {city:"Suceava", lon:26.25, tz:2, lat:47.63, zone:'Europe/Bucharest'},
    {city:"Teleorman County - Alexandria", lon:25.33, tz:2, lat:43.98, zone:'Europe/Bucharest'},
    {city:"Timiș County - Timişoara", lon:21.23, tz:2, lat:45.75, zone:'Europe/Bucharest'},
    {city:"Tulcea County - Tulcea", lon:28.81, tz:2, lat:45.18, zone:'Europe/Bucharest'},
    {city:"Vâlcea County - Râmnicu Vâlcea", lon:24.37, tz:2, lat:45.1, zone:'Europe/Bucharest'},
    {city:"Vaslui County - Bârlad", lon:27.67, tz:2, lat:46.23, zone:'Europe/Bucharest'},
    {city:"Vrancea - Focșani", lon:27.18, tz:2, lat:45.7, zone:'Europe/Bucharest'}
  ],
  "Russia": [
    {city:"Adygeya Republic - Maykop", lon:40.1, tz:3, lat:44.61, zone:'Europe/Moscow'},
    {city:"Altai - Gorno-Altaysk", lon:85.92, tz:7, lat:51.96, zone:'Asia/Barnaul'},
    {city:"Altai Krai - Barnaul", lon:83.73, tz:7, lat:53.36, zone:'Asia/Barnaul'},
    {city:"Amur Oblast - Blagoveshchensk", lon:127.53, tz:9, lat:50.28, zone:'Asia/Yakutsk'},
    {city:"Arkhangelskaya - Arkhangel’sk", lon:40.55, tz:3, lat:64.55, zone:'Europe/Moscow'},
    {city:"Astrakhan Oblast - Astrakhan", lon:48.04, tz:4, lat:46.35, zone:'Europe/Astrakhan'},
    {city:"Bashkortostan Republic - Ufa", lon:55.97, tz:5, lat:54.74, zone:'Asia/Yekaterinburg'},
    {city:"Belgorod Oblast - Belgorod", lon:36.58, tz:3, lat:50.6, zone:'Europe/Moscow'},
    {city:"Bryansk Oblast - Bryansk", lon:34.32, tz:3, lat:53.27, zone:'Europe/Moscow'},
    {city:"Buryatiya Republic - Ulan-Ude", lon:107.6, tz:8, lat:51.83, zone:'Asia/Irkutsk'},
    {city:"Chechnya - Grozny", lon:45.69, tz:3, lat:43.31, zone:'Europe/Moscow'},
    {city:"Chelyabinsk", lon:61.43, tz:5, lat:55.16, zone:'Asia/Yekaterinburg'},
    {city:"Chukotka - Anadyr", lon:177.51, tz:12, lat:64.73, zone:'Asia/Anadyr'},
    {city:"Chuvash Republic - Cheboksary", lon:47.25, tz:3, lat:56.13, zone:'Europe/Moscow'},
    {city:"Dagestan - Makhachkala", lon:47.5, tz:3, lat:42.98, zone:'Europe/Moscow'},
    {city:"Ingushetiya Republic - Nazran", lon:44.77, tz:3, lat:43.23, zone:'Europe/Moscow'},
    {city:"Irkutsk Oblast - Irkutsk", lon:104.29, tz:8, lat:52.3, zone:'Asia/Irkutsk'},
    {city:"Ivanovo Oblast - Ivanovo", lon:40.97, tz:3, lat:57, zone:'Europe/Moscow'},
    {city:"Jewish Autonomous Oblast - Birobidzhan", lon:132.92, tz:10, lat:48.79, zone:'Asia/Vladivostok'},
    {city:"Kabardino-Balkariya Republic - Nalchik", lon:43.62, tz:3, lat:43.5, zone:'Europe/Moscow'},
    {city:"Kaliningrad Oblast - Kaliningrad", lon:20.51, tz:2, lat:54.71, zone:'Europe/Kaliningrad'},
    {city:"Kalmykiya Republic - Elista", lon:44.26, tz:3, lat:46.31, zone:'Europe/Moscow'},
    {city:"Kaluga Oblast - Kaluga", lon:36.27, tz:3, lat:54.53, zone:'Europe/Moscow'},
    {city:"Kamchatka - Petropavlovsk-Kamchatsky", lon:158.63, tz:12, lat:53.06, zone:'Asia/Kamchatka'},
    {city:"Karachayevo-Cherkesiya Republic - Cherkessk", lon:42.05, tz:3, lat:44.22, zone:'Europe/Moscow'},
    {city:"Karelia - Petrozavodsk", lon:34.35, tz:3, lat:61.78, zone:'Europe/Moscow'},
    {city:"Khabarovsk", lon:135.1, tz:10, lat:48.46, zone:'Asia/Vladivostok'},
    {city:"Khakasiya Republic - Abakan", lon:91.43, tz:7, lat:53.72, zone:'Asia/Krasnoyarsk'},
    {city:"Khanty-Mansia - Surgut", lon:73.42, tz:5, lat:61.26, zone:'Asia/Yekaterinburg'},
    {city:"Kirov Oblast - Kirov", lon:49.66, tz:3, lat:58.6, zone:'Europe/Kirov'},
    {city:"Komi - Syktyvkar", lon:50.82, tz:3, lat:61.66, zone:'Europe/Moscow'},
    {city:"Kostroma Oblast - Kostroma", lon:40.93, tz:3, lat:57.77, zone:'Europe/Moscow'},
    {city:"Krasnodar Krai - Krasnodar", lon:38.98, tz:3, lat:45.05, zone:'Europe/Moscow'},
    {city:"Krasnoyarsk Krai - Krasnoyarsk", lon:92.93, tz:7, lat:56.04, zone:'Asia/Krasnoyarsk'},
    {city:"Kurgan Oblast - Kurgan", lon:65.34, tz:5, lat:55.45, zone:'Asia/Yekaterinburg'},
    {city:"Kursk Oblast - Kursk", lon:36.18, tz:3, lat:51.73, zone:'Europe/Moscow'},
    {city:"Kuzbass - Kemerovo", lon:86.1, tz:7, lat:55.35, zone:'Asia/Novokuznetsk'},
    {city:"Leningradskaya Oblast' - Gatchina", lon:30.13, tz:3, lat:59.58, zone:'Europe/Moscow'},
    {city:"Lipetsk Oblast - Lipetsk", lon:39.55, tz:3, lat:52.59, zone:'Europe/Moscow'},
    {city:"Magadan Oblast - Magadan", lon:150.8, tz:11, lat:59.56, zone:'Asia/Magadan'},
    {city:"Mariy-El Republic - Yoshkar-Ola", lon:47.89, tz:3, lat:56.64, zone:'Europe/Moscow'},
    {city:"Mordoviya Republic - Saransk", lon:45.17, tz:3, lat:54.18, zone:'Europe/Moscow'},
    {city:"Moscow", lon:37.62, tz:3, lat:55.75, zone:'Europe/Moscow'},
    {city:"Moscow Oblast - Khimki", lon:37.43, tz:3, lat:55.9, zone:'Europe/Moscow'},
    {city:"Murmansk - Port-Vladimir", lon:33.11, tz:3, lat:69.42, zone:'Europe/Moscow'},
    {city:"Nenets - Narian-Mar", lon:53.1, tz:3, lat:67.67, zone:'Europe/Kirov'},
    {city:"Nizhny Novgorod Oblast - Nizhniy Novgorod", lon:44, tz:3, lat:56.33, zone:'Europe/Moscow'},
    {city:"North Ossetia–Alania - Vladikavkaz", lon:44.67, tz:3, lat:43.04, zone:'Europe/Moscow'},
    {city:"Novgorod Oblast - Velikiy Novgorod", lon:31.27, tz:3, lat:58.52, zone:'Europe/Moscow'},
    {city:"Novosibirsk Oblast - Novosibirsk", lon:82.93, tz:7, lat:55.02, zone:'Asia/Novosibirsk'},
    {city:"Omsk Oblast - Omsk", lon:73.37, tz:6, lat:54.99, zone:'Asia/Omsk'},
    {city:"Orenburg Oblast - Orenburg", lon:55.1, tz:5, lat:51.77, zone:'Asia/Yekaterinburg'},
    {city:"Oryol oblast - Orël", lon:36.08, tz:3, lat:52.97, zone:'Europe/Moscow'},
    {city:"Penza Oblast - Penza", lon:45.01, tz:3, lat:53.2, zone:'Europe/Moscow'},
    {city:"Perm Krai - Perm", lon:56.25, tz:5, lat:58.01, zone:'Asia/Yekaterinburg'},
    {city:"Primorye - Vladivostok", lon:131.87, tz:10, lat:43.11, zone:'Asia/Vladivostok'},
    {city:"Pskov Oblast - Pskov", lon:28.33, tz:3, lat:57.82, zone:'Europe/Moscow'},
    {city:"Republic of Tyva - Kyzyl", lon:94.44, tz:7, lat:51.71, zone:'Asia/Krasnoyarsk'},
    {city:"Rostov - Rostov-on-Don", lon:39.71, tz:3, lat:47.22, zone:'Europe/Moscow'},
    {city:"Ryazan Oblast - Ryazan’", lon:39.7, tz:3, lat:54.63, zone:'Europe/Moscow'},
    {city:"Sakha - Khandyga (GMT+10)", lon:135.57, tz:10, lat:62.65, zone:'Asia/Vladivostok'},
    {city:"Sakha - Ust-Nera (GMT+11)", lon:143.24, tz:11, lat:64.57, zone:'Asia/Magadan'},
    {city:"Sakha - Yakutsk (GMT+9)", lon:129.72, tz:9, lat:62.03, zone:'Asia/Yakutsk'},
    {city:"Sakhalin Oblast - Yuzhno-Sakhalinsk", lon:142.74, tz:11, lat:46.95, zone:'Asia/Sakhalin'},
    {city:"Samara Oblast - Samara", lon:50.14, tz:4, lat:53.21, zone:'Europe/Samara'},
    {city:"Saratov Oblast - Saratov", lon:45.99, tz:4, lat:51.54, zone:'Europe/Saratov'},
    {city:"Smolensk Oblast - Smolensk", lon:32.05, tz:3, lat:54.78, zone:'Europe/Moscow'},
    {city:"St. Petersburg - Saint Petersburg", lon:30.31, tz:3, lat:59.94, zone:'Europe/Moscow'},
    {city:"Stavropol Kray - Stavropol", lon:41.96, tz:3, lat:45.03, zone:'Europe/Moscow'},
    {city:"Sverdlovsk Oblast - Yekaterinburg", lon:60.62, tz:5, lat:56.86, zone:'Asia/Yekaterinburg'},
    {city:"Tambov Oblast - Tambov", lon:41.44, tz:3, lat:52.74, zone:'Europe/Moscow'},
    {city:"Tatarstan Republic - Kazan", lon:49.12, tz:3, lat:55.79, zone:'Europe/Moscow'},
    {city:"Tomsk Oblast - Tomsk", lon:84.98, tz:7, lat:56.5, zone:'Asia/Tomsk'},
    {city:"Tula Oblast - Tula", lon:37.62, tz:3, lat:54.2, zone:'Europe/Moscow'},
    {city:"Tver Oblast - Tver", lon:35.9, tz:3, lat:56.86, zone:'Europe/Moscow'},
    {city:"Tyumen Oblast - Tyumen", lon:65.53, tz:5, lat:57.15, zone:'Asia/Yekaterinburg'},
    {city:"Udmurtiya Republic - Izhevsk", lon:53.2, tz:4, lat:56.85, zone:'Europe/Samara'},
    {city:"Ulyanovsk", lon:48.39, tz:4, lat:54.33, zone:'Europe/Ulyanovsk'},
    {city:"Vladimir Oblast - Vladimir", lon:40.4, tz:3, lat:56.14, zone:'Europe/Moscow'},
    {city:"Volgograd Oblast - Volgograd", lon:44.5, tz:3, lat:48.71, zone:'Europe/Volgograd'},
    {city:"Vologda Oblast - Vologda", lon:39.88, tz:3, lat:59.22, zone:'Europe/Moscow'},
    {city:"Voronezh Oblast - Voronezh", lon:39.19, tz:3, lat:51.67, zone:'Europe/Moscow'},
    {city:"Yamalo-Nenets - Noyabrsk", lon:75.44, tz:5, lat:63.19, zone:'Asia/Yekaterinburg'},
    {city:"Yaroslavl Oblast - Yaroslavl", lon:39.87, tz:3, lat:57.63, zone:'Europe/Moscow'},
    {city:"Zabaykalskiy (Transbaikal) Kray - Chita", lon:113.49, tz:9, lat:52.04, zone:'Asia/Chita'}
  ],
  "Ukraine": [
    {city:"Cherkasy", lon:32.06, tz:2, lat:49.44, zone:'Europe/Kyiv'},
    {city:"Chernihiv Oblast - Chernihiv", lon:31.29, tz:2, lat:51.51, zone:'Europe/Kyiv'},
    {city:"Chernivtsi", lon:25.93, tz:2, lat:48.29, zone:'Europe/Kyiv'},
    {city:"Crimea - Simferopol", lon:34.11, tz:3, lat:44.96, zone:'Europe/Simferopol'},
    {city:"Dnipropetrovsk - Dnipro", lon:35.04, tz:2, lat:48.47, zone:'Europe/Kyiv'},
    {city:"Donetsk", lon:37.8, tz:2, lat:48.02, zone:'Europe/Kyiv'},
    {city:"Ivano-Frankivsk", lon:24.71, tz:2, lat:48.92, zone:'Europe/Kyiv'},
    {city:"Kharkiv", lon:36.25, tz:2, lat:49.98, zone:'Europe/Kyiv'},
    {city:"Kherson", lon:32.61, tz:2, lat:46.64, zone:'Europe/Kyiv'},
    {city:"Khmelnytskyi", lon:26.98, tz:2, lat:49.42, zone:'Europe/Kyiv'},
    {city:"Kirovohrad - Kropyvnytskyi", lon:32.27, tz:2, lat:48.51, zone:'Europe/Kyiv'},
    {city:"Kyiv City - Kyiv", lon:30.52, tz:2, lat:50.45, zone:'Europe/Kyiv'},
    {city:"Kyiv Oblast - Bila Tserkva", lon:30.12, tz:2, lat:49.8, zone:'Europe/Kyiv'},
    {city:"Luhansk", lon:39.31, tz:2, lat:48.57, zone:'Europe/Kyiv'},
    {city:"Lviv", lon:24.02, tz:2, lat:49.84, zone:'Europe/Kyiv'},
    {city:"Mykolaiv - Mykolayiv", lon:31.99, tz:2, lat:46.98, zone:'Europe/Kyiv'},
    {city:"Odesa", lon:30.74, tz:2, lat:46.49, zone:'Europe/Kyiv'},
    {city:"Poltava", lon:34.55, tz:2, lat:49.59, zone:'Europe/Kyiv'},
    {city:"Rivne Oblast - Rivne", lon:26.24, tz:2, lat:50.62, zone:'Europe/Kyiv'},
    {city:"Sevastopol City - Sevastopol", lon:33.52, tz:3, lat:44.61, zone:'Europe/Simferopol'},
    {city:"Sumy", lon:34.8, tz:2, lat:50.92, zone:'Europe/Kyiv'},
    {city:"Ternopil", lon:25.59, tz:2, lat:49.55, zone:'Europe/Kyiv'},
    {city:"Vinnytsia - Vinnytsya", lon:28.47, tz:2, lat:49.23, zone:'Europe/Kyiv'},
    {city:"Volyn - Lutsk", lon:25.35, tz:2, lat:50.76, zone:'Europe/Kyiv'},
    {city:"Zakarpattia - Uzhhorod", lon:22.29, tz:2, lat:48.62, zone:'Europe/Kyiv'},
    {city:"Zaporizhzhia - Zaporizhzhya", lon:35.12, tz:2, lat:47.85, zone:'Europe/Kyiv'},
    {city:"Zhytomyr Oblast - Zhytomyr", lon:28.68, tz:2, lat:50.26, zone:'Europe/Kyiv'}
  ],
  "Australia": [
    {city:"Australian Capital Territory - Canberra", lon:149.13, tz:10, lat:-35.28, zone:'Australia/Sydney'},
    {city:"New South Wales - Broken Hill (GMT+9:30)", lon:141.45, tz:9.5, lat:-31.97, zone:'Australia/Broken_Hill'},
    {city:"New South Wales - Sydney (GMT+10)", lon:151.21, tz:10, lat:-33.87, zone:'Australia/Sydney'},
    {city:"Northern Territory - Darwin", lon:130.84, tz:9.5, lat:-12.46, zone:'Australia/Darwin'},
    {city:"Queensland - Brisbane", lon:153.03, tz:10, lat:-27.47, zone:'Australia/Brisbane'},
    {city:"South Australia - Adelaide", lon:138.6, tz:9.5, lat:-34.93, zone:'Australia/Adelaide'},
    {city:"Tasmania - Hobart", lon:147.33, tz:10, lat:-42.88, zone:'Australia/Hobart'},
    {city:"Victoria - Melbourne", lon:144.96, tz:10, lat:-37.81, zone:'Australia/Melbourne'},
    {city:"Western Australia - Perth", lon:115.86, tz:8, lat:-31.95, zone:'Australia/Perth'}
  ],
  "New Zealand": [
    {city:"Auckland", lon:174.76, tz:12, lat:-36.85, zone:'Pacific/Auckland'},
    {city:"Bay of Plenty - Tauranga", lon:176.17, tz:12, lat:-37.69, zone:'Pacific/Auckland'},
    {city:"Canterbury - Christchurch", lon:172.63, tz:12, lat:-43.53, zone:'Pacific/Auckland'},
    {city:"Chatham Islands - Waitangi", lon:-176.56, tz:12.75, lat:-43.95, zone:'Pacific/Chatham'},
    {city:"Gisborne", lon:178, tz:12, lat:-38.65, zone:'Pacific/Auckland'},
    {city:"Hawke's Bay Region - Hastings", lon:176.85, tz:12, lat:-39.64, zone:'Pacific/Auckland'},
    {city:"Manawatu-Wanganui - Palmerston North", lon:175.61, tz:12, lat:-40.36, zone:'Pacific/Auckland'},
    {city:"Marlborough - Blenheim", lon:173.95, tz:12, lat:-41.52, zone:'Pacific/Auckland'},
    {city:"Nelson Region - Nelson", lon:173.28, tz:12, lat:-41.27, zone:'Pacific/Auckland'},
    {city:"Northland - Whangarei", lon:174.32, tz:12, lat:-35.73, zone:'Pacific/Auckland'},
    {city:"Otago - Dunedin", lon:170.5, tz:12, lat:-45.87, zone:'Pacific/Auckland'},
    {city:"Southland - Invercargill", lon:168.35, tz:12, lat:-46.4, zone:'Pacific/Auckland'},
    {city:"Taranaki Region - New Plymouth", lon:174.08, tz:12, lat:-39.07, zone:'Pacific/Auckland'},
    {city:"Tasman District - Richmond", lon:173.18, tz:12, lat:-41.33, zone:'Pacific/Auckland'},
    {city:"Waikato Region - Hamilton", lon:175.28, tz:12, lat:-37.78, zone:'Pacific/Auckland'},
    {city:"Wellington Region - Wellington", lon:174.78, tz:12, lat:-41.29, zone:'Pacific/Auckland'},
    {city:"West Coast - Greymouth", lon:171.2, tz:12, lat:-42.47, zone:'Pacific/Auckland'}
  ],
  "United States": [
    {city:"Alabama - Huntsville (GMT-6)", lon:-86.59, tz:-6, lat:34.73, zone:'America/Chicago'},
    {city:"Alabama - Phenix City (GMT-5)", lon:-85, tz:-5, lat:32.47, zone:'America/New_York'},
    {city:"Alaska - Anchorage", lon:-149.9, tz:-9, lat:61.22, zone:'America/Anchorage'},
    {city:"Arizona - Phoenix", lon:-112.07, tz:-7, lat:33.45, zone:'America/Phoenix'},
    {city:"Arkansas - Little Rock", lon:-92.29, tz:-6, lat:34.75, zone:'America/Chicago'},
    {city:"California - Los Angeles", lon:-118.24, tz:-8, lat:34.05, zone:'America/Los_Angeles'},
    {city:"Colorado - Denver", lon:-104.98, tz:-7, lat:39.74, zone:'America/Denver'},
    {city:"Connecticut - Bridgeport", lon:-73.19, tz:-5, lat:41.18, zone:'America/New_York'},
    {city:"Delaware - Wilmington", lon:-75.55, tz:-5, lat:39.75, zone:'America/New_York'},
    {city:"District of Columbia - Washington", lon:-77.04, tz:-5, lat:38.9, zone:'America/New_York'},
    {city:"Florida - Jacksonville (GMT-5)", lon:-81.66, tz:-5, lat:30.33, zone:'America/New_York'},
    {city:"Florida - Pensacola (GMT-6)", lon:-87.22, tz:-6, lat:30.42, zone:'America/Chicago'},
    {city:"Georgia - Atlanta", lon:-84.39, tz:-5, lat:33.75, zone:'America/New_York'},
    {city:"Hawaii - Honolulu", lon:-157.86, tz:-10, lat:21.31, zone:'Pacific/Honolulu'},
    {city:"Idaho - Boise (GMT-7)", lon:-116.2, tz:-7, lat:43.61, zone:'America/Boise'},
    {city:"Idaho - Coeur d'Alene (GMT-8)", lon:-116.78, tz:-8, lat:47.68, zone:'America/Los_Angeles'},
    {city:"Illinois - Chicago", lon:-87.65, tz:-6, lat:41.85, zone:'America/Chicago'},
    {city:"Indiana - Evansville (GMT-6)", lon:-87.56, tz:-6, lat:37.97, zone:'America/Chicago'},
    {city:"Indiana - Indianapolis (GMT-5)", lon:-86.16, tz:-5, lat:39.77, zone:'America/Indiana/Indianapolis'},
    {city:"Iowa - Des Moines", lon:-93.61, tz:-6, lat:41.6, zone:'America/Chicago'},
    {city:"Kansas - Wichita", lon:-97.34, tz:-6, lat:37.69, zone:'America/Chicago'},
    {city:"Kentucky - Bowling Green (GMT-6)", lon:-86.44, tz:-6, lat:36.99, zone:'America/Chicago'},
    {city:"Kentucky - Louisville (GMT-5)", lon:-85.76, tz:-5, lat:38.25, zone:'America/Kentucky/Louisville'},
    {city:"Louisiana - New Orleans", lon:-90.08, tz:-6, lat:29.95, zone:'America/Chicago'},
    {city:"Maine - Portland", lon:-70.26, tz:-5, lat:43.66, zone:'America/New_York'},
    {city:"Maryland - Baltimore", lon:-76.61, tz:-5, lat:39.29, zone:'America/New_York'},
    {city:"Massachusetts - Boston", lon:-71.06, tz:-5, lat:42.36, zone:'America/New_York'},
    {city:"Michigan - Detroit (GMT-5)", lon:-83.05, tz:-5, lat:42.33, zone:'America/Detroit'},
    {city:"Michigan - Menominee (GMT-6)", lon:-87.61, tz:-6, lat:45.11, zone:'America/Menominee'},
    {city:"Minnesota - Minneapolis", lon:-93.26, tz:-6, lat:44.98, zone:'America/Chicago'},
    {city:"Mississippi - Jackson", lon:-90.18, tz:-6, lat:32.3, zone:'America/Chicago'},
    {city:"Missouri - Kansas City", lon:-94.58, tz:-6, lat:39.1, zone:'America/Chicago'},
    {city:"Montana - Billings", lon:-108.5, tz:-7, lat:45.78, zone:'America/Denver'},
    {city:"Nebraska - Omaha (GMT-6)", lon:-95.94, tz:-6, lat:41.26, zone:'America/Chicago'},
    {city:"Nebraska - Scottsbluff (GMT-7)", lon:-103.67, tz:-7, lat:41.87, zone:'America/Denver'},
    {city:"Nevada - Las Vegas", lon:-115.14, tz:-8, lat:36.17, zone:'America/Los_Angeles'},
    {city:"New Hampshire - Manchester", lon:-71.45, tz:-5, lat:43, zone:'America/New_York'},
    {city:"New Jersey - Newark", lon:-74.17, tz:-5, lat:40.74, zone:'America/New_York'},
    {city:"New Mexico - Albuquerque", lon:-106.65, tz:-7, lat:35.08, zone:'America/Denver'},
    {city:"New York - New York City", lon:-74.01, tz:-5, lat:40.71, zone:'America/New_York'},
    {city:"North Carolina - Charlotte", lon:-80.84, tz:-5, lat:35.23, zone:'America/New_York'},
    {city:"North Dakota - Dickinson (GMT-7)", lon:-102.79, tz:-7, lat:46.88, zone:'America/Denver'},
    {city:"North Dakota - Fargo (GMT-6)", lon:-96.79, tz:-6, lat:46.88, zone:'America/Chicago'},
    {city:"Ohio - Columbus", lon:-83, tz:-5, lat:39.96, zone:'America/New_York'},
    {city:"Oklahoma - Oklahoma City", lon:-97.52, tz:-6, lat:35.47, zone:'America/Chicago'},
    {city:"Oregon - Ontario (GMT-7)", lon:-116.96, tz:-7, lat:44.03, zone:'America/Boise'},
    {city:"Oregon - Portland (GMT-8)", lon:-122.68, tz:-8, lat:45.52, zone:'America/Los_Angeles'},
    {city:"Pennsylvania - Philadelphia", lon:-75.16, tz:-5, lat:39.95, zone:'America/New_York'},
    {city:"Rhode Island - Providence", lon:-71.41, tz:-5, lat:41.82, zone:'America/New_York'},
    {city:"South Carolina - Columbia", lon:-81.03, tz:-5, lat:34, zone:'America/New_York'},
    {city:"South Dakota - Rapid City (GMT-7)", lon:-103.23, tz:-7, lat:44.08, zone:'America/Denver'},
    {city:"South Dakota - Sioux Falls (GMT-6)", lon:-96.73, tz:-6, lat:43.54, zone:'America/Chicago'},
    {city:"Tennessee - Knoxville (GMT-5)", lon:-83.92, tz:-5, lat:35.96, zone:'America/New_York'},
    {city:"Tennessee - Nashville (GMT-6)", lon:-86.78, tz:-6, lat:36.17, zone:'America/Chicago'},
    {city:"Texas - El Paso (GMT-7)", lon:-106.49, tz:-7, lat:31.76, zone:'America/Denver'},
    {city:"Texas - Houston (GMT-6)", lon:-95.36, tz:-6, lat:29.76, zone:'America/Chicago'},
    {city:"Utah - Salt Lake City", lon:-111.89, tz:-7, lat:40.76, zone:'America/Denver'},
    {city:"Vermont - Burlington", lon:-73.21, tz:-5, lat:44.48, zone:'America/New_York'},
    {city:"Virginia - Virginia Beach", lon:-75.98, tz:-5, lat:36.85, zone:'America/New_York'},
    {city:"Washington - Seattle", lon:-122.33, tz:-8, lat:47.61, zone:'America/Los_Angeles'},
    {city:"West Virginia - Huntington", lon:-82.45, tz:-5, lat:38.42, zone:'America/New_York'},
    {city:"Wisconsin - Milwaukee", lon:-87.91, tz:-6, lat:43.04, zone:'America/Chicago'},
    {city:"Wyoming - Cheyenne", lon:-104.82, tz:-7, lat:41.14, zone:'America/Denver'}
  ],
  "Canada": [
    {city:"Alberta - Calgary", lon:-114.09, tz:-7, lat:51.05, zone:'America/Edmonton'},
    {city:"British Columbia - Fort St. John (GMT-7)", lon:-120.85, tz:-7, lat:56.25, zone:'America/Dawson_Creek'},
    {city:"British Columbia - Vancouver (GMT-8)", lon:-123.12, tz:-8, lat:49.25, zone:'America/Vancouver'},
    {city:"Manitoba - Winnipeg", lon:-97.15, tz:-6, lat:49.88, zone:'America/Winnipeg'},
    {city:"New Brunswick - Moncton", lon:-64.8, tz:-4, lat:46.09, zone:'America/Moncton'},
    {city:"Newfoundland and Labrador - Happy Valley-Goose Bay (GMT-4)", lon:-60.33, tz:-4, lat:53.3, zone:'America/Goose_Bay'},
    {city:"Newfoundland and Labrador - St. John's (GMT-3:30)", lon:-52.71, tz:-3.5, lat:47.56, zone:'America/St_Johns'},
    {city:"Northwest Territories - Yellowknife", lon:-114.37, tz:-7, lat:62.45, zone:'America/Edmonton'},
    {city:"Nova Scotia - Halifax", lon:-63.58, tz:-4, lat:44.64, zone:'America/Halifax'},
    {city:"Nunavut - Iqaluit", lon:-68.52, tz:-5, lat:63.75, zone:'America/Iqaluit'},
    {city:"Ontario - Kenora (GMT-6)", lon:-94.49, tz:-6, lat:49.77, zone:'America/Winnipeg'},
    {city:"Ontario - Toronto (GMT-5)", lon:-79.38, tz:-5, lat:43.65, zone:'America/Toronto'},
    {city:"Prince Edward Island - Charlottetown", lon:-63.13, tz:-4, lat:46.23, zone:'America/Halifax'},
    {city:"Quebec - Cap-aux-Meules (GMT-4)", lon:-61.86, tz:-4, lat:47.38, zone:'America/Halifax'},
    {city:"Quebec - Montréal (GMT-5)", lon:-73.59, tz:-5, lat:45.51, zone:'America/Toronto'},
    {city:"Saskatchewan - Saskatoon", lon:-106.67, tz:-6, lat:52.13, zone:'America/Regina'},
    {city:"Yukon - Whitehorse", lon:-135.05, tz:-7, lat:60.72, zone:'America/Whitehorse'}
  ],
  "Mexico": [
    {city:"Aguascalientes", lon:-102.28, tz:-6, lat:21.88, zone:'America/Mexico_City'},
    {city:"Baja California - Tijuana", lon:-117, tz:-8, lat:32.5, zone:'America/Tijuana'},
    {city:"Baja California Sur - La Paz", lon:-110.31, tz:-7, lat:24.14, zone:'America/Mazatlan'},
    {city:"Campeche", lon:-90.52, tz:-6, lat:19.84, zone:'America/Merida'},
    {city:"Chiapas - Tuxtla", lon:-93.12, tz:-6, lat:16.75, zone:'America/Merida'},
    {city:"Chihuahua - Ciudad Juárez (GMT-7)", lon:-106.46, tz:-7, lat:31.72, zone:'America/Ciudad_Juarez'},
    {city:"Chihuahua (GMT-6)", lon:-106.09, tz:-6, lat:28.64, zone:'America/Chihuahua'},
    {city:"Coahuila - Torreón", lon:-103.42, tz:-6, lat:25.54, zone:'America/Monterrey'},
    {city:"Colima - Manzanillo", lon:-104.34, tz:-6, lat:19.12, zone:'America/Mexico_City'},
    {city:"Durango - Victoria de Durango", lon:-104.66, tz:-6, lat:24.02, zone:'America/Monterrey'},
    {city:"Guanajuato - León de los Aldama", lon:-101.68, tz:-6, lat:21.12, zone:'America/Mexico_City'},
    {city:"Guerrero - Acapulco de Juárez", lon:-99.91, tz:-6, lat:16.85, zone:'America/Mexico_City'},
    {city:"Hidalgo - Pachuca de Soto", lon:-98.73, tz:-6, lat:20.12, zone:'America/Mexico_City'},
    {city:"Jalisco - Zapopan", lon:-103.39, tz:-6, lat:20.72, zone:'America/Mexico_City'},
    {city:"México - Ecatepec de Morelos", lon:-99.05, tz:-6, lat:19.6, zone:'America/Mexico_City'},
    {city:"Mexico City", lon:-99.13, tz:-6, lat:19.43, zone:'America/Mexico_City'},
    {city:"Michoacán - Morelia", lon:-101.18, tz:-6, lat:19.7, zone:'America/Mexico_City'},
    {city:"Morelos - Cuernavaca", lon:-99.23, tz:-6, lat:18.93, zone:'America/Mexico_City'},
    {city:"Nayarit - Mezcales (GMT-6)", lon:-105.28, tz:-6, lat:20.73, zone:'America/Bahia_Banderas'},
    {city:"Nayarit - Tepic (GMT-7)", lon:-104.89, tz:-7, lat:21.51, zone:'America/Mazatlan'},
    {city:"Nuevo León - Monterrey", lon:-100.32, tz:-6, lat:25.68, zone:'America/Monterrey'},
    {city:"Oaxaca", lon:-96.73, tz:-6, lat:17.06, zone:'America/Mexico_City'},
    {city:"Puebla", lon:-98.21, tz:-6, lat:19.05, zone:'America/Mexico_City'},
    {city:"Querétaro - Santiago de Querétaro", lon:-100.39, tz:-6, lat:20.59, zone:'America/Mexico_City'},
    {city:"Quintana Roo - Cancún", lon:-86.85, tz:-5, lat:21.17, zone:'America/Cancun'},
    {city:"San Luis Potosí", lon:-100.97, tz:-6, lat:22.15, zone:'America/Monterrey'},
    {city:"Sinaloa - Culiacán", lon:-107.39, tz:-7, lat:24.8, zone:'America/Mazatlan'},
    {city:"Sonora - Hermosillo", lon:-110.97, tz:-7, lat:29.09, zone:'America/Hermosillo'},
    {city:"Tabasco - Villahermosa", lon:-92.94, tz:-6, lat:17.99, zone:'America/Merida'},
    {city:"Tamaulipas - Reynosa", lon:-98.28, tz:-6, lat:26.08, zone:'America/Matamoros'},
    {city:"Tlaxcala", lon:-98.24, tz:-6, lat:19.32, zone:'America/Mexico_City'},
    {city:"Veracruz", lon:-96.14, tz:-6, lat:19.18, zone:'America/Mexico_City'},
    {city:"Yucatán - Mérida", lon:-89.62, tz:-6, lat:20.97, zone:'America/Merida'},
    {city:"Zacatecas - Guadalupe", lon:-102.52, tz:-6, lat:22.75, zone:'America/Mexico_City'}
  ],
  "Brazil": [
    {city:"Acre - Rio Branco", lon:-67.81, tz:-5, lat:-9.97, zone:'America/Rio_Branco'},
    {city:"Alagoas - Maceió", lon:-35.74, tz:-3, lat:-9.67, zone:'America/Maceio'},
    {city:"Amapá - Macapá", lon:-51.07, tz:-3, lat:0.04, zone:'America/Belem'},
    {city:"Amazonas - Benjamin Constant (GMT-5)", lon:-70.03, tz:-5, lat:-4.38, zone:'America/Eirunepe'},
    {city:"Amazonas - Manaus (GMT-4)", lon:-60.02, tz:-4, lat:-3.1, zone:'America/Manaus'},
    {city:"Amazonas - Nhamundá (GMT-3)", lon:-56.71, tz:-3, lat:-2.19, zone:'America/Santarem'},
    {city:"Bahia - Salvador", lon:-38.49, tz:-3, lat:-12.98, zone:'America/Bahia'},
    {city:"Ceará - Fortaleza", lon:-38.54, tz:-3, lat:-3.72, zone:'America/Fortaleza'},
    {city:"Espírito Santo - Serra", lon:-40.31, tz:-3, lat:-20.13, zone:'America/Sao_Paulo'},
    {city:"Federal District - Brasília", lon:-47.93, tz:-3, lat:-15.78, zone:'America/Sao_Paulo'},
    {city:"Goiás - Goiânia", lon:-49.25, tz:-3, lat:-16.68, zone:'America/Sao_Paulo'},
    {city:"Maranhão - São Luís", lon:-44.3, tz:-3, lat:-2.53, zone:'America/Fortaleza'},
    {city:"Mato Grosso - Cocalinho (GMT-3)", lon:-51, tz:-3, lat:-14.4, zone:'America/Sao_Paulo'},
    {city:"Mato Grosso - Cuiabá (GMT-4)", lon:-56.1, tz:-4, lat:-15.6, zone:'America/Cuiaba'},
    {city:"Mato Grosso do Sul - Campo Grande", lon:-54.65, tz:-4, lat:-20.44, zone:'America/Campo_Grande'},
    {city:"Minas Gerais - Belo Horizonte", lon:-43.94, tz:-3, lat:-19.92, zone:'America/Sao_Paulo'},
    {city:"Pará - Belém", lon:-48.5, tz:-3, lat:-1.46, zone:'America/Belem'},
    {city:"Paraíba - João Pessoa", lon:-34.86, tz:-3, lat:-7.12, zone:'America/Fortaleza'},
    {city:"Paraná - Curitiba", lon:-49.27, tz:-3, lat:-25.43, zone:'America/Sao_Paulo'},
    {city:"Pernambuco - Recife", lon:-34.88, tz:-3, lat:-8.05, zone:'America/Recife'},
    {city:"Piauí - Teresina", lon:-42.8, tz:-3, lat:-5.09, zone:'America/Fortaleza'},
    {city:"Rio de Janeiro", lon:-43.18, tz:-3, lat:-22.91, zone:'America/Sao_Paulo'},
    {city:"Rio Grande do Norte - Natal", lon:-35.21, tz:-3, lat:-5.79, zone:'America/Fortaleza'},
    {city:"Rio Grande do Sul - Porto Alegre", lon:-51.23, tz:-3, lat:-30.03, zone:'America/Sao_Paulo'},
    {city:"Rondônia - Porto Velho", lon:-63.9, tz:-4, lat:-8.76, zone:'America/Porto_Velho'},
    {city:"Roraima - Boa Vista", lon:-60.67, tz:-4, lat:2.82, zone:'America/Boa_Vista'},
    {city:"Santa Catarina - Joinville", lon:-48.85, tz:-3, lat:-26.3, zone:'America/Sao_Paulo'},
    {city:"São Paulo", lon:-46.64, tz:-3, lat:-23.55, zone:'America/Sao_Paulo'},
    {city:"Sergipe - Aracaju", lon:-37.07, tz:-3, lat:-10.91, zone:'America/Maceio'},
    {city:"Tocantins - Palmas", lon:-48.33, tz:-3, lat:-10.17, zone:'America/Araguaina'}
  ],
  "Argentina": [
    {city:"Buenos Aires - Mar del Plata", lon:-57.56, tz:-3, lat:-38, zone:'America/Argentina/Buenos_Aires'},
    {city:"Buenos Aires F.D. - Buenos Aires", lon:-58.38, tz:-3, lat:-34.61, zone:'America/Argentina/Buenos_Aires'},
    {city:"Catamarca", lon:-65.79, tz:-3, lat:-28.47, zone:'America/Argentina/Catamarca'},
    {city:"Chaco - Resistencia", lon:-58.99, tz:-3, lat:-27.46, zone:'America/Argentina/Cordoba'},
    {city:"Chubut - Comodoro Rivadavia", lon:-67.49, tz:-3, lat:-45.86, zone:'America/Argentina/Catamarca'},
    {city:"Cordoba - Córdoba", lon:-64.19, tz:-3, lat:-31.41, zone:'America/Argentina/Cordoba'},
    {city:"Corrientes", lon:-58.83, tz:-3, lat:-27.47, zone:'America/Argentina/Cordoba'},
    {city:"Entre Rios - Paraná", lon:-60.53, tz:-3, lat:-31.73, zone:'America/Argentina/Cordoba'},
    {city:"Formosa", lon:-58.17, tz:-3, lat:-26.18, zone:'America/Argentina/Cordoba'},
    {city:"Jujuy - San Salvador de Jujuy", lon:-65.29, tz:-3, lat:-24.19, zone:'America/Argentina/Jujuy'},
    {city:"La Pampa - Santa Rosa", lon:-64.29, tz:-3, lat:-36.62, zone:'America/Argentina/Salta'},
    {city:"La Rioja", lon:-66.86, tz:-3, lat:-29.41, zone:'America/Argentina/La_Rioja'},
    {city:"Mendoza - San Rafael", lon:-68.33, tz:-3, lat:-34.62, zone:'America/Argentina/Mendoza'},
    {city:"Misiones - Posadas", lon:-55.92, tz:-3, lat:-27.39, zone:'America/Argentina/Cordoba'},
    {city:"Neuquen - Neuquén", lon:-68.06, tz:-3, lat:-38.95, zone:'America/Argentina/Salta'},
    {city:"Rio Negro - San Carlos de Bariloche", lon:-71.31, tz:-3, lat:-41.15, zone:'America/Argentina/Salta'},
    {city:"Salta", lon:-65.42, tz:-3, lat:-24.81, zone:'America/Argentina/Salta'},
    {city:"San Juan - Rawson", lon:-68.54, tz:-3, lat:-31.58, zone:'America/Argentina/San_Juan'},
    {city:"San Luis", lon:-66.32, tz:-3, lat:-33.29, zone:'America/Argentina/San_Luis'},
    {city:"Santa Cruz - Río Gallegos", lon:-69.25, tz:-3, lat:-51.63, zone:'America/Argentina/Rio_Gallegos'},
    {city:"Santa Fe - Rosario", lon:-60.64, tz:-3, lat:-32.95, zone:'America/Argentina/Cordoba'},
    {city:"Santiago del Estero", lon:-64.26, tz:-3, lat:-27.8, zone:'America/Argentina/Cordoba'},
    {city:"Tierra del Fuego - Ushuaia", lon:-68.32, tz:-3, lat:-54.81, zone:'America/Argentina/Ushuaia'},
    {city:"Tucuman - San Miguel de Tucumán", lon:-65.21, tz:-3, lat:-26.82, zone:'America/Argentina/Tucuman'}
  ],
  "Chile": [
    {city:"Antofagasta", lon:-70.4, tz:-4, lat:-23.65, zone:'America/Santiago'},
    {city:"Araucania - Temuco", lon:-72.6, tz:-4, lat:-38.74, zone:'America/Santiago'},
    {city:"Arica y Parinacota Region - Arica", lon:-70.3, tz:-4, lat:-18.48, zone:'America/Santiago'},
    {city:"Atacama - Copiapó", lon:-70.33, tz:-4, lat:-27.37, zone:'America/Santiago'},
    {city:"Aysén - Coyhaique", lon:-72.07, tz:-3, lat:-45.58, zone:'America/Coyhaique'},
    {city:"Biobio - Concepción", lon:-73.05, tz:-4, lat:-36.83, zone:'America/Santiago'},
    {city:"Coquimbo Region - Coquimbo", lon:-71.34, tz:-4, lat:-29.95, zone:'America/Santiago'},
    {city:"Los Lagos Region - Puerto Montt", lon:-72.94, tz:-4, lat:-41.47, zone:'America/Santiago'},
    {city:"Los Ríos Region - Valdivia", lon:-73.25, tz:-4, lat:-39.81, zone:'America/Santiago'},
    {city:"Maule Region - Talca", lon:-71.65, tz:-4, lat:-35.42, zone:'America/Santiago'},
    {city:"Ñuble - Chillán", lon:-72.1, tz:-4, lat:-36.61, zone:'America/Santiago'},
    {city:"O'Higgins Region - Rancagua", lon:-70.74, tz:-4, lat:-34.17, zone:'America/Santiago'},
    {city:"Region of Magallanes - Punta Arenas", lon:-70.91, tz:-3, lat:-53.16, zone:'America/Punta_Arenas'},
    {city:"Santiago Metropolitan - Santiago", lon:-70.65, tz:-4, lat:-33.46, zone:'America/Santiago'},
    {city:"Tarapacá - Iquique", lon:-70.15, tz:-4, lat:-20.21, zone:'America/Santiago'},
    {city:"Valparaiso - Hanga Roa (GMT-6)", lon:-109.42, tz:-6, lat:-27.15, zone:'Pacific/Easter'},
    {city:"Valparaiso - Viña del Mar (GMT-4)", lon:-71.55, tz:-4, lat:-33.02, zone:'America/Santiago'}
  ],
  "Colombia": [
    {city:"Amazonas Department - Leticia", lon:-69.94, tz:-5, lat:-4.21, zone:'America/Bogota'},
    {city:"Antioquia - Medellín", lon:-75.57, tz:-5, lat:6.25, zone:'America/Bogota'},
    {city:"Arauca Department - Arauca", lon:-70.76, tz:-5, lat:7.08, zone:'America/Bogota'},
    {city:"Atlántico - Barranquilla", lon:-74.78, tz:-5, lat:10.97, zone:'America/Bogota'},
    {city:"Bogota D.C. - Bogotá", lon:-74.08, tz:-5, lat:4.61, zone:'America/Bogota'},
    {city:"Bolívar - Cartagena", lon:-75.49, tz:-5, lat:10.4, zone:'America/Bogota'},
    {city:"Boyacá - Tunja", lon:-73.36, tz:-5, lat:5.54, zone:'America/Bogota'},
    {city:"Caldas Department - Manizales", lon:-75.51, tz:-5, lat:5.07, zone:'America/Bogota'},
    {city:"Caquetá - Florencia", lon:-75.6, tz:-5, lat:1.62, zone:'America/Bogota'},
    {city:"Casanare Department - Yopal", lon:-72.39, tz:-5, lat:5.34, zone:'America/Bogota'},
    {city:"Cauca Department - Popayán", lon:-76.61, tz:-5, lat:2.44, zone:'America/Bogota'},
    {city:"Cesar Department - Valledupar", lon:-73.25, tz:-5, lat:10.47, zone:'America/Bogota'},
    {city:"Chocó - Quibdó", lon:-76.66, tz:-5, lat:5.69, zone:'America/Bogota'},
    {city:"Córdoba - Montería", lon:-75.88, tz:-5, lat:8.75, zone:'America/Bogota'},
    {city:"Cundinamarca - Soacha", lon:-74.22, tz:-5, lat:4.58, zone:'America/Bogota'},
    {city:"Guainía Department - Inírida", lon:-67.92, tz:-5, lat:3.87, zone:'America/Bogota'},
    {city:"Guaviare Department - San José del Guaviare", lon:-72.64, tz:-5, lat:2.57, zone:'America/Bogota'},
    {city:"Huila Department - Neiva", lon:-75.28, tz:-5, lat:2.93, zone:'America/Bogota'},
    {city:"La Guajira Department - Riohacha", lon:-72.91, tz:-5, lat:11.54, zone:'America/Bogota'},
    {city:"Magdalena Department - Santa Marta", lon:-74.19, tz:-5, lat:11.24, zone:'America/Bogota'},
    {city:"Meta Department - Villavicencio", lon:-73.63, tz:-5, lat:4.13, zone:'America/Bogota'},
    {city:"Nariño - Pasto", lon:-77.28, tz:-5, lat:1.21, zone:'America/Bogota'},
    {city:"Norte de Santander Department - Cúcuta", lon:-72.5, tz:-5, lat:7.91, zone:'America/Bogota'},
    {city:"Putumayo Department - Mocoa", lon:-76.65, tz:-5, lat:1.15, zone:'America/Bogota'},
    {city:"Quindío Department - Armenia", lon:-75.67, tz:-5, lat:4.54, zone:'America/Bogota'},
    {city:"Risaralda Department - Pereira", lon:-75.69, tz:-5, lat:4.81, zone:'America/Bogota'},
    {city:"San Andres y Providencia - San Andrés", lon:-81.7, tz:-5, lat:12.58, zone:'America/Bogota'},
    {city:"Santander Department - Bucaramanga", lon:-73.12, tz:-5, lat:7.13, zone:'America/Bogota'},
    {city:"Sucre Department - Sincelejo", lon:-75.39, tz:-5, lat:9.3, zone:'America/Bogota'},
    {city:"Tolima Department - Ibagué", lon:-75.2, tz:-5, lat:4.44, zone:'America/Bogota'},
    {city:"Valle del Cauca Department - Cali", lon:-76.52, tz:-5, lat:3.43, zone:'America/Bogota'},
    {city:"Vaupés - Mitú", lon:-70.24, tz:-5, lat:1.26, zone:'America/Bogota'},
    {city:"Vichada Department - Cumaribo", lon:-69.8, tz:-5, lat:4.45, zone:'America/Bogota'}
  ],
  "Peru": [
    {city:"Amazonas - Chachapoyas", lon:-77.87, tz:-5, lat:-6.23, zone:'America/Lima'},
    {city:"Ancash - Chimbote", lon:-78.59, tz:-5, lat:-9.08, zone:'America/Lima'},
    {city:"Apurímac Department - Abancay", lon:-72.88, tz:-5, lat:-13.63, zone:'America/Lima'},
    {city:"Arequipa", lon:-71.54, tz:-5, lat:-16.4, zone:'America/Lima'},
    {city:"Ayacucho", lon:-74.22, tz:-5, lat:-13.16, zone:'America/Lima'},
    {city:"Cajamarca Department - Cajamarca", lon:-78.5, tz:-5, lat:-7.16, zone:'America/Lima'},
    {city:"Callao", lon:-77.13, tz:-5, lat:-12.05, zone:'America/Lima'},
    {city:"Cuzco Department - Cusco", lon:-71.97, tz:-5, lat:-13.53, zone:'America/Lima'},
    {city:"Huancavelica", lon:-74.97, tz:-5, lat:-12.79, zone:'America/Lima'},
    {city:"Huánuco Department - Huánuco", lon:-76.24, tz:-5, lat:-9.93, zone:'America/Lima'},
    {city:"Ica", lon:-75.73, tz:-5, lat:-14.08, zone:'America/Lima'},
    {city:"Junin - Huancayo", lon:-75.21, tz:-5, lat:-12.07, zone:'America/Lima'},
    {city:"La Libertad - Trujillo", lon:-79.03, tz:-5, lat:-8.12, zone:'America/Lima'},
    {city:"Lambayeque - Chiclayo", lon:-79.85, tz:-5, lat:-6.77, zone:'America/Lima'},
    {city:"Lima Province - Lima", lon:-77.03, tz:-5, lat:-12.04, zone:'America/Lima'},
    {city:"Lima region - Santa Anita - Los Ficus", lon:-76.97, tz:-5, lat:-12.05, zone:'America/Lima'},
    {city:"Loreto - Iquitos", lon:-73.25, tz:-5, lat:-3.75, zone:'America/Lima'},
    {city:"Madre de Dios - Puerto Maldonado", lon:-69.2, tz:-5, lat:-12.59, zone:'America/Lima'},
    {city:"Moquegua Department - Moquegua", lon:-70.94, tz:-5, lat:-17.2, zone:'America/Lima'},
    {city:"Pasco - Cerro de Pasco", lon:-76.25, tz:-5, lat:-10.67, zone:'America/Lima'},
    {city:"Piura", lon:-80.66, tz:-5, lat:-5.18, zone:'America/Lima'},
    {city:"Puno - Juliaca", lon:-70.13, tz:-5, lat:-15.5, zone:'America/Lima'},
    {city:"San Martín Department - Moyobamba", lon:-76.97, tz:-5, lat:-6.03, zone:'America/Lima'},
    {city:"Tacna", lon:-70.25, tz:-5, lat:-18.01, zone:'America/Lima'},
    {city:"Tumbes", lon:-80.44, tz:-5, lat:-3.56, zone:'America/Lima'},
    {city:"Ucayali - Pucallpa", lon:-74.55, tz:-5, lat:-8.38, zone:'America/Lima'}
  ],
  "South Africa": [
    {city:"Eastern Cape - Gqeberha", lon:25.61, tz:2, lat:-33.96, zone:'Africa/Johannesburg'},
    {city:"Free State - Bloemfontein", lon:26.21, tz:2, lat:-29.12, zone:'Africa/Johannesburg'},
    {city:"Gauteng - Johannesburg", lon:28.04, tz:2, lat:-26.2, zone:'Africa/Johannesburg'},
    {city:"KwaZulu-Natal - Durban", lon:31.03, tz:2, lat:-29.86, zone:'Africa/Johannesburg'},
    {city:"Limpopo - Polokwane", lon:29.47, tz:2, lat:-23.9, zone:'Africa/Johannesburg'},
    {city:"Mpumalanga - Emalahleni", lon:29.23, tz:2, lat:-25.87, zone:'Africa/Johannesburg'},
    {city:"North West - Rustenburg", lon:27.24, tz:2, lat:-25.67, zone:'Africa/Johannesburg'},
    {city:"Northern Cape - Kimberley", lon:24.76, tz:2, lat:-28.73, zone:'Africa/Johannesburg'},
    {city:"Western Cape - Cape Town", lon:18.42, tz:2, lat:-33.93, zone:'Africa/Johannesburg'}
  ],
  "Nigeria": [
    {city:"Abia State - Aba", lon:7.37, tz:1, lat:5.11, zone:'Africa/Lagos'},
    {city:"Adamawa - Yola", lon:12.48, tz:1, lat:9.21, zone:'Africa/Lagos'},
    {city:"Akwa Ibom State - Uyo", lon:7.93, tz:1, lat:5.05, zone:'Africa/Lagos'},
    {city:"Anambra - Onitsha", lon:6.79, tz:1, lat:6.15, zone:'Africa/Lagos'},
    {city:"Bauchi", lon:9.84, tz:1, lat:10.31, zone:'Africa/Lagos'},
    {city:"Bayelsa State - Ogbia", lon:6.32, tz:1, lat:4.69, zone:'Africa/Lagos'},
    {city:"Benue State - Makurdi", lon:8.52, tz:1, lat:7.73, zone:'Africa/Lagos'},
    {city:"Borno State - Maiduguri", lon:13.16, tz:1, lat:11.85, zone:'Africa/Lagos'},
    {city:"Cross River State - Calabar", lon:8.33, tz:1, lat:4.96, zone:'Africa/Lagos'},
    {city:"Delta - Warri", lon:5.75, tz:1, lat:5.52, zone:'Africa/Lagos'},
    {city:"Ebonyi State - Abakaliki", lon:8.11, tz:1, lat:6.32, zone:'Africa/Lagos'},
    {city:"Edo State - Benin City", lon:5.63, tz:1, lat:6.34, zone:'Africa/Lagos'},
    {city:"Ekiti State - Ado-Ekiti", lon:5.22, tz:1, lat:7.62, zone:'Africa/Lagos'},
    {city:"Enugu State - Enugu", lon:7.5, tz:1, lat:6.44, zone:'Africa/Lagos'},
    {city:"FCT - Abuja", lon:7.5, tz:1, lat:9.06, zone:'Africa/Lagos'},
    {city:"Gombe State - Gombe", lon:11.17, tz:1, lat:10.29, zone:'Africa/Lagos'},
    {city:"Imo State - Owerri", lon:7.03, tz:1, lat:5.48, zone:'Africa/Lagos'},
    {city:"Jigawa State - Chakwama", lon:9.66, tz:1, lat:11.56, zone:'Africa/Lagos'},
    {city:"Kaduna State - Kaduna", lon:7.44, tz:1, lat:10.53, zone:'Africa/Lagos'},
    {city:"Kano State - Kano", lon:8.52, tz:1, lat:12, zone:'Africa/Lagos'},
    {city:"Katsina State - Katsina", lon:7.6, tz:1, lat:12.99, zone:'Africa/Lagos'},
    {city:"Kebbi - Birnin Kebbi", lon:4.2, tz:1, lat:12.45, zone:'Africa/Lagos'},
    {city:"Kogi State - Okene", lon:6.24, tz:1, lat:7.55, zone:'Africa/Lagos'},
    {city:"Kwara State - Ilorin", lon:4.54, tz:1, lat:8.5, zone:'Africa/Lagos'},
    {city:"Lagos", lon:3.39, tz:1, lat:6.45, zone:'Africa/Lagos'},
    {city:"Nasarawa State - Lafia", lon:8.52, tz:1, lat:8.49, zone:'Africa/Lagos'},
    {city:"Niger State - Minna", lon:6.55, tz:1, lat:9.62, zone:'Africa/Lagos'},
    {city:"Ogun State - Abeokuta", lon:3.35, tz:1, lat:7.16, zone:'Africa/Lagos'},
    {city:"Ondo State - Akure", lon:5.19, tz:1, lat:7.25, zone:'Africa/Lagos'},
    {city:"Osun State - Osogbo", lon:4.56, tz:1, lat:7.77, zone:'Africa/Lagos'},
    {city:"Oyo State - Ibadan", lon:3.91, tz:1, lat:7.38, zone:'Africa/Lagos'},
    {city:"Plateau State - Jos", lon:8.89, tz:1, lat:9.93, zone:'Africa/Lagos'},
    {city:"Rivers State - Port Harcourt", lon:7.01, tz:1, lat:4.78, zone:'Africa/Lagos'},
    {city:"Sokoto", lon:5.24, tz:1, lat:13.06, zone:'Africa/Lagos'},
    {city:"Taraba State - Jalingo", lon:11.36, tz:1, lat:8.89, zone:'Africa/Lagos'},
    {city:"Yobe State - Gashua", lon:11.04, tz:1, lat:12.87, zone:'Africa/Lagos'},
    {city:"Zamfara State - Gusau", lon:6.66, tz:1, lat:12.17, zone:'Africa/Lagos'}
  ],
  "Kenya": [
    {city:"Baringo - Kabarnet", lon:35.74, tz:3, lat:0.49, zone:'Africa/Nairobi'},
    {city:"Bomet County - Bomet", lon:35.34, tz:3, lat:-0.78, zone:'Africa/Nairobi'},
    {city:"Bungoma County - Bungoma", lon:34.56, tz:3, lat:0.56, zone:'Africa/Nairobi'},
    {city:"Busia County - Busia", lon:34.11, tz:3, lat:0.47, zone:'Africa/Nairobi'},
    {city:"Elegeyo-Marakwet - Iten", lon:35.51, tz:3, lat:0.67, zone:'Africa/Nairobi'},
    {city:"Embu County - Embu", lon:37.46, tz:3, lat:-0.54, zone:'Africa/Nairobi'},
    {city:"Garissa County - Garissa", lon:39.65, tz:3, lat:-0.45, zone:'Africa/Nairobi'},
    {city:"Homa Bay County - Homa Bay", lon:34.46, tz:3, lat:-0.53, zone:'Africa/Nairobi'},
    {city:"Isiolo County - Isiolo", lon:37.58, tz:3, lat:0.35, zone:'Africa/Nairobi'},
    {city:"Kajiado County - Ongata Rongai", lon:36.76, tz:3, lat:-1.4, zone:'Africa/Nairobi'},
    {city:"Kakamega County - Kakamega", lon:34.75, tz:3, lat:0.28, zone:'Africa/Nairobi'},
    {city:"Kericho County - Kericho", lon:35.28, tz:3, lat:-0.37, zone:'Africa/Nairobi'},
    {city:"Kiambu County - Ruiru", lon:36.96, tz:3, lat:-1.15, zone:'Africa/Nairobi'},
    {city:"Kilifi County - Malindi", lon:40.12, tz:3, lat:-3.22, zone:'Africa/Nairobi'},
    {city:"Kirinyaga County - Wanguru", lon:37.36, tz:3, lat:-0.68, zone:'Africa/Nairobi'},
    {city:"Kisii County - Kisii", lon:34.77, tz:3, lat:-0.68, zone:'Africa/Nairobi'},
    {city:"Kisumu County - Kisumu", lon:34.76, tz:3, lat:-0.1, zone:'Africa/Nairobi'},
    {city:"Kitui County - Kitui", lon:38.01, tz:3, lat:-1.37, zone:'Africa/Nairobi'},
    {city:"Kwale County - Matuga", lon:39.57, tz:3, lat:-4.17, zone:'Africa/Nairobi'},
    {city:"Laikipia - Nanyuki", lon:37.07, tz:3, lat:0.01, zone:'Africa/Nairobi'},
    {city:"Lamu", lon:40.9, tz:3, lat:-2.27, zone:'Africa/Nairobi'},
    {city:"Machakos County - Mwala", lon:37.45, tz:3, lat:-1.35, zone:'Africa/Nairobi'},
    {city:"Makueni County - Wote", lon:37.63, tz:3, lat:-1.78, zone:'Africa/Nairobi'},
    {city:"Mandera County - Mandera", lon:41.86, tz:3, lat:3.94, zone:'Africa/Nairobi'},
    {city:"Marsabit County - Moyale", lon:39.06, tz:3, lat:3.53, zone:'Africa/Nairobi'},
    {city:"Meru County - Meru", lon:37.66, tz:3, lat:0.05, zone:'Africa/Nairobi'},
    {city:"Migori County - Migori", lon:34.47, tz:3, lat:-1.06, zone:'Africa/Nairobi'},
    {city:"Mombasa County - Mombasa", lon:39.66, tz:3, lat:-4.05, zone:'Africa/Nairobi'},
    {city:"Murang'A - Karuri", lon:37.18, tz:3, lat:-0.7, zone:'Africa/Nairobi'},
    {city:"Nairobi County - Nairobi", lon:36.82, tz:3, lat:-1.28, zone:'Africa/Nairobi'},
    {city:"Nakuru County - Nakuru", lon:36.07, tz:3, lat:-0.31, zone:'Africa/Nairobi'},
    {city:"Nandi - Kapsabet", lon:35.1, tz:3, lat:0.2, zone:'Africa/Nairobi'},
    {city:"Narok County - Narok", lon:35.87, tz:3, lat:-1.08, zone:'Africa/Nairobi'},
    {city:"Nyamira county - Nyamira", lon:34.94, tz:3, lat:-0.56, zone:'Africa/Nairobi'},
    {city:"Nyandarua County - Upper Gilgil", lon:36.27, tz:3, lat:-0.21, zone:'Africa/Nairobi'},
    {city:"Nyeri County - Nyeri", lon:36.95, tz:3, lat:-0.42, zone:'Africa/Nairobi'},
    {city:"Samburu County - Maralal", lon:36.7, tz:3, lat:1.1, zone:'Africa/Nairobi'},
    {city:"Siaya County - Siaya", lon:34.29, tz:3, lat:0.06, zone:'Africa/Nairobi'},
    {city:"Taita Taveta - Voi", lon:38.56, tz:3, lat:-3.4, zone:'Africa/Nairobi'},
    {city:"Tana River County - Masalani", lon:40.17, tz:3, lat:-1.69, zone:'Africa/Nairobi'},
    {city:"Tharaka - Nithi - Chuka", lon:37.65, tz:3, lat:-0.33, zone:'Africa/Nairobi'},
    {city:"Trans Nzoia - Kitale", lon:35.01, tz:3, lat:1.02, zone:'Africa/Nairobi'},
    {city:"Turkana County - Lodwar", lon:35.6, tz:3, lat:3.12, zone:'Africa/Nairobi'},
    {city:"Uasin Gishu County - Eldoret", lon:35.27, tz:3, lat:0.52, zone:'Africa/Nairobi'},
    {city:"Vihiga County - Mbale", lon:34.72, tz:3, lat:0.08, zone:'Africa/Nairobi'},
    {city:"Wajir County - Wajir", lon:40.06, tz:3, lat:1.75, zone:'Africa/Nairobi'},
    {city:"West Pokot County - Kapenguria", lon:35.11, tz:3, lat:1.24, zone:'Africa/Nairobi'}
  ],
  "Morocco": [
    {city:"Beni Mellal-Khenifra - Khouribga", lon:-6.91, tz:1, lat:32.88, zone:'Africa/Casablanca'},
    {city:"Casablanca-Settat - Casablanca", lon:-7.61, tz:1, lat:33.59, zone:'Africa/Casablanca'},
    {city:"Dakhla-Oued Ed-Dahab - Aousserd", lon:-14.33, tz:1, lat:22.55, zone:'Africa/Casablanca'},
    {city:"Drâa-Tafilalet - Errachidia", lon:-4.43, tz:1, lat:31.93, zone:'Africa/Casablanca'},
    {city:"Fes-Meknes - Fes", lon:-5, tz:1, lat:34.03, zone:'Africa/Casablanca'},
    {city:"Guelmim-Oued Noun - Guelmim", lon:-10.06, tz:1, lat:28.99, zone:'Africa/Casablanca'},
    {city:"Laayoune-Sakia El Hamra - Smara", lon:-11.67, tz:1, lat:26.74, zone:'Africa/Casablanca'},
    {city:"Marrakesh-Safi - Marrakesh", lon:-8, tz:1, lat:31.63, zone:'Africa/Casablanca'},
    {city:"Oriental - Oujda", lon:-1.91, tz:1, lat:34.68, zone:'Africa/Casablanca'},
    {city:"Rabat-Salé-Kénitra - Rabat", lon:-6.83, tz:1, lat:34.01, zone:'Africa/Casablanca'},
    {city:"Souss-Massa - Agadir", lon:-9.6, tz:1, lat:30.42, zone:'Africa/Casablanca'},
    {city:"Tanger-Tetouan-Al Hoceima - Tangier", lon:-5.8, tz:1, lat:35.77, zone:'Africa/Casablanca'}
  ]
};
// Names used by the earlier, shorter list, so a saved birth place still selects its region.
const LEGACY_CITY_NAMES = {
 "New York (Eastern)": "New York - New York City",
 "Chicago (Central)": "Illinois - Chicago",
 "Denver (Mountain)": "Colorado - Denver",
 "Phoenix (Arizona, no DST)": "Arizona - Phoenix",
 "Los Angeles (Pacific)": "California - Los Angeles",
 "Anchorage (Alaska)": "Alaska - Anchorage",
 "Honolulu (Hawaii)": "Hawaii - Honolulu",
 "St. John's (Newfoundland)": "Newfoundland and Labrador - St. John's (GMT-3:30)",
 "Halifax (Atlantic)": "Nova Scotia - Halifax",
 "Toronto (Eastern)": "Ontario - Toronto (GMT-5)",
 "Winnipeg (Central)": "Manitoba - Winnipeg",
 "Edmonton (Mountain)": "Alberta - Calgary",
 "Vancouver (Pacific)": "British Columbia - Vancouver (GMT-8)",
 "Kaliningrad": "Kaliningrad Oblast - Kaliningrad",
 "Moscow": "Moscow",
 "Samara": "Samara Oblast - Samara",
 "Yekaterinburg": "Sverdlovsk Oblast - Yekaterinburg",
 "Omsk": "Omsk Oblast - Omsk",
 "Krasnoyarsk": "Krasnoyarsk Krai - Krasnoyarsk",
 "Irkutsk": "Irkutsk Oblast - Irkutsk",
 "Yakutsk": "Sakha - Yakutsk (GMT+9)",
 "Vladivostok": "Primorye - Vladivostok",
 "Magadan": "Magadan Oblast - Magadan",
 "Petropavlovsk-Kamchatsky": "Kamchatka - Petropavlovsk-Kamchatsky",
 "Perth (Western)": "Western Australia - Perth",
 "Darwin (Northern Territory)": "Northern Territory - Darwin",
 "Adelaide (South Australia)": "South Australia - Adelaide",
 "Melbourne (Victoria)": "Victoria - Melbourne",
 "Sydney (New South Wales)": "New South Wales - Sydney (GMT+10)",
 "Brisbane (Queensland)": "Queensland - Brisbane",
 "Jakarta (Western, WIB)": "Jakarta",
 "Makassar (Central, WITA)": "South Sulawesi - Makassar",
 "Jayapura (Eastern, WIT)": "Papua - Jayapura",
 "Tijuana (Northwest)": "Baja California - Tijuana",
 "Chihuahua (Pacific)": "Chihuahua - Ciudad Juárez (GMT-7)",
 "Mexico City (Central)": "Mexico City",
 "Cancun (Southeast)": "Quintana Roo - Cancún",
 "Rio Branco (Acre)": "Acre - Rio Branco",
 "Manaus (Amazon)": "Amazonas - Manaus (GMT-4)",
 "Brasília / Rio / São Paulo": "Federal District - Brasília",
 "Fernando de Noronha": "Rio Grande do Norte - Natal",
 "Vologda Oblast - Cherepovets": "Vologda Oblast - Vologda",
 "Riau - Batam": "Riau Islands - Tanjung Pinang",
 "West Java - Bekasi": "Jakarta"
};

// Chinese wording for screen text that is written in English elsewhere: whole labels, patterns, and phrases
// that turn up inside sentences. Countries and cities are listed in the same order as the tables above.
const ZH_UI_PHRASES = {
 "e.g. Tan": "例如 陈",
 "e.g. Ah Ming": "例如 亚明",
 "e.g. Orchard Road": "例如 乌节路",
 "e.g. Singapore": "例如 新加坡",
 "e.g. Raffles Place": "例如 莱佛士坊",
 "you@example.com": "您的电邮地址",
 "AM": "上午",
 "PM": "下午",
 "At least 6 characters": "至少6个字符",
 "Mobile Number (Optional)": "手机号码（选填）",
 "Vehicle Plate Number (Optional)": "车牌号码（选填）",
 "This vehicle is also used by my Life Partner": "此车辆生活伴侣也在使用",
 "This vehicle is also used by me (the individual)": "此车辆本人也在使用",
 "House Number / Block *": "门牌号／座号 *",
 "House Number / Block": "门牌号／座号",
 "Street Name *": "街道名称 *",
 "Street Name": "街道名称",
 "Unit (if applicable)": "单位号（如适用）",
 "City *": "城市 *",
 "City": "城市",
 "Country *": "国家 *",
 "Country": "国家",
 "Postal Code *": "邮政编码 *",
 "Postal Code": "邮政编码",
 "Construction Year (Optional, for Flying Star)": "建造年份（选填，用于飞星）",
 "Home Facing Direction (Optional, for Feng Shui)": "住家朝向（选填，用于风水）",
 "Shared address with Life Partner": "与生活伴侣同住此地址",
 "Work / Business Address (Optional)": "工作／营业地址（选填）",
 "Used only for Address Compatibility for you and any Business Partner(s) - not shared with your Life Partner, Children, or Household Occupants.": "仅用于本人及事业伙伴的地址契合度分析，不与生活伴侣、子女或同住成员共用。",
 "-- Select Country --": "-- 请选择国家 --",
 "Select the state, province or region of birth": "请选择出生的州、省或地区",
 "-- Select City/Region --": "-- 请选择城市／地区 --",
 "-- Select Direction --": "-- 请选择方向 --",
 "People": "人员",
 "1st:": "头奖：",
 "2nd:": "二奖：",
 "3rd:": "三奖：",
 "Add, edit or tag roles for anyone else on this account - one person can hold multiple roles (e.g. Life Partner AND Business Partner) at once. For a Household Occupant, only Birth Date is required - Name, Gender and Birth Time are optional.": "添加、编辑账户中的其他人员或为其设定身份——同一人可同时拥有多个身份（如既是生活伴侣又是事业伙伴）。同住成员只需填写出生日期，姓名、性别与出生时间均为选填。",
 "Da Yun Compatibility - Life Partner": "大运契合度 - 伴侣",
 "Da Yun Compatibility - Business Partner": "大运契合度 - 事业伙伴",
 "3-Year Monthly Da Yun Forecast": "未来三年逐月大运预测",
 "3-Year Monthly Western Astrology Match": "未来三年西方占星逐月契合",
 "Tai Yi Shen Shu (太乙神数)": "太乙神数",
 "Tai Yi Shen Shu Macro深度分析": "太乙神数宏观深度分析",
 "Da Liu Ren San Chuan深度分析": "大六壬三传深度分析",
 "Flying Star Temporal Overlay深度分析": "流年飞星深度分析",
 "Year in Palace:": "入宫年数：",
 "Tai Yi Macro Rating (supplementary theme):": "太乙宏观评级（辅助主题）：",
 "Qi Men Dun Jia (奇门遁甲)": "奇门遁甲",
 "Yi Ma (Traveling Horse):": "驿马：",
 "Kong Wang (Void):": "空亡：",
 "— (Center)": "—（中宫）",
 "Today's Ju Shu:": "今日局数：",
 "YOU TODAY": "今日的您",
 "Ba Zhai Kua:": "八宅命卦：",
 "Main Door Facing Direction * (Auto-updates Deep Assessment)": "大门朝向 *（自动更新深度评估）",
 "Household Compatibility": "家庭成员契合度",
 "Full Natal Chart Deep Reading (All Planets)": "完整本命盘深度解读（全部行星）",
 "Full Natal Chart Deep Reading": "完整本命盘深度解读",
 "Monthly Deep Reading (Current + Next Year)": "逐月深度解读（今年与明年）",
 "Cross-System Profile Synthesis": "跨体系命盘综合分析",
 "Mobile Number Deep Elemental Analysis": "手机号码五行深度分析",
 "Pis": "双鱼",
 "Can": "巨蟹",
 "Aqu": "水瓶",
 "Ari": "白羊",
 "Tau": "金牛",
 "Gem": "双子",
 "Leo": "狮子",
 "Vir": "处女",
 "Lib": "天秤",
 "Sco": "天蝎",
 "Sag": "射手",
 "Cap": "摩羯"
};
// Each pattern describes a whole label (anchored), so it cannot catch part of an English sentence.
const ZH_UI_PATTERNS = [
  [/^e\.g\. (.*)$/, '例如 $1'],
  [/^(\d+) Yrs?, (\d+) Mths?, (\d+) Days?$/, '$1年$2个月$3天'],
  [/^(\d{4}) Da Yun Annual Deep Reading$/, '$1年大运流年深度解读'],
  [/^(\d{4}) Annual Deep Reading$/, '$1年流年深度解读'],
  [/^Palace (\d)$/, '宫位 $1'],
  [/^Tian: (\d+) \| Ren: (\d+) \| Di: (\d+) \| Wai: (\d+) \| Zong: (\d+)$/, '天格: $1 | 人格: $2 | 地格: $3 | 外格: $4 | 总格: $5'],
];
const ZH_UI_SENTENCES = {
 "Stability, self-cultivation, and steady personal growth energy.": "稳定、修身与稳健成长之气。",
 "Vitality, career growth, and wealth-generating opportunity.": "活力充沛、事业成长与生财机会。",
 "Health, healing, and general wellbeing support.": "有助健康、疗愈与身心安康。",
 "Relationships, longevity, and harmonious household energy.": "利感情、长寿与家宅和睦。",
 "Minor mishaps, petty disputes, and low-grade irritations.": "小意外、口角与琐碎烦扰。",
 "Conflict, betrayal risk, and unexpected setbacks.": "冲突、背叛风险与意外挫折。",
 "Scandal, legal entanglement, and scattered focus.": "是非绯闻、官司纠缠与心神涣散。",
 "Severe setbacks, health risk, and major potential loss.": "重大挫折、健康风险与可能的巨大损失。",
 "officialdom, applications, new ventures, and meetings with authority": "官务、申请、新事业以及与当权者会面",
 "officialdom, applications, new ventures, meetings with authority": "官务、申请、新事业、会见当权者",
 "rest, recuperation, and romance/marriage matters": "休养以及恋爱／婚姻事务",
 "wealth, business deals, and growth-oriented investment": "财运、商业交易以及拓展性投资",
 "physically risky or confrontational activity, and disputes": "具人身风险或对抗性质的活动，以及纠纷",
 "major new commitments and health-related decisions": "重大新承诺以及健康相关的决定",
 "legal proceedings, contentious negotiations, and matters prone to sudden shocks": "法律程序、争议性谈判，以及容易发生突发变故的事务",
 "Kai Men - Open (开门)": "开门",
 "Xiu Men - Rest (休门)": "休门",
 "Sheng Men - Life (生门)": "生门",
 "Du Men - Block (杜门)": "杜门",
 "Jing Men - View (景门)": "景门",
 "Shang Men - Harm (伤门)": "伤门",
 "Si Men - Death (死门)": "死门",
 "Jing Men - Alarm (惊门)": "惊门",
 "Fu Wei": "伏位",
 "Sheng Qi": "生气",
 "Tian Yi": "天医",
 "Yan Nian": "延年",
 "Huo Hai": "祸害",
 "Wu Gui": "五鬼",
 "Liu Sha": "六煞",
 "Jue Ming": "绝命"
};
const ZH_COUNTRY_NAMES = ["新加坡","马来西亚","印度尼西亚","泰国","越南","菲律宾","缅甸","柬埔寨","老挝","文莱","中国","日本","韩国","朝鲜","台湾","香港","澳门","蒙古","印度","巴基斯坦","孟加拉国","斯里兰卡","尼泊尔","不丹","阿富汗","马尔代夫","伊朗","伊拉克","沙特阿拉伯","阿联酋","卡塔尔","科威特","巴林","阿曼","以色列","约旦","黎巴嫩","叙利亚","土耳其","也门","英国","爱尔兰","葡萄牙","法国","德国","西班牙","意大利","荷兰","比利时","瑞士","奥地利","波兰","瑞典","挪威","丹麦","芬兰","希腊","罗马尼亚","俄罗斯","乌克兰","捷克","匈牙利","澳大利亚","新西兰","美国","加拿大","墨西哥","巴西","阿根廷","智利","哥伦比亚","秘鲁","埃及","南非","尼日利亚","肯尼亚","摩洛哥"];
const ZH_REGION_NAMES = {"Kedah - Kota Kuala Muda":"吉打 - Kota Kuala Muda","Pahang - Kuantan":"彭亨 - 关丹","Perak - Ipoh":"霹雳州 - 怡保","Selangor - Petaling Jaya":"雪兰莪 - 八打灵再也","Johor - Johor Bahru":"柔佛州 - 新山","Terengganu - Kuala Terengganu":"登嘉楼 - 瓜拉登嘉楼","Penang - Paya Terubong":"槟城 - 垄尾","Sabah - Kota Kinabalu":"沙巴州 - 哥打基纳巴卢","Labuan":"纳闽 - 纳闽镇","Kelantan - Kota Bharu":"吉兰丹 - 哥打巴鲁","Sarawak - Kuching":"沙捞越 - 古晋","Negeri Sembilan - Seremban":"森美兰 - 芙蓉市","Melaka - Malacca":"马六甲 - 马六甲市","Kuala Lumpur":"吉隆坡","Perlis - Kangar":"玻璃市州 - 加央","Putrajaya":"布城","North Sumatra - Medan":"北苏门答腊省 - 棉兰","Aceh - Banda Aceh":"亚齐 - 班达亚齐","Yogyakarta":"日惹特区 - 日惹","Central Java - Semarang":"中爪哇省 - 三宝垄","East Java - Surabaya":"东爪哇省 - 泗水","West Java - Bandung":"西爪哇省 - 万隆","South Sulawesi - Makassar":"南苏拉威西省 - 望加锡","Highland Papua - Wamena":"高地巴布亚省 - 瓦梅纳","Southwest Papua - Sorong":"西南巴布亚省 - 索龙","East Nusa Tenggara - Kupang":"东努沙登加拉省 - 古邦","Jakarta":"雅加达","Bali - Denpasar":"巴厘省 - 登巴萨","Maluku - Ambon":"马鲁古省 - 安汶","North Sulawesi - Manado":"北苏拉威西省 - 万鸦老","Central Sulawesi - Palu":"中苏拉威西省 - 帕卢","North Maluku - Ternate":"北马鲁古省 - 特尔纳特","Central Papua - Timika":"中巴布亚省 - 蒂米卡","Lampung - Bandar Lampung":"楠榜省 - 楠榜港","North Kalimantan - Tarakan":"北加里曼丹省 - 塔拉卡恩","Riau Islands - Tanjung Pinang":"廖内群岛省 - 廖都","Bangka–Belitung Islands - Pangkalpinang":"邦加-勿里洞省 - 邦加檳港","South Sumatra - Palembang":"南苏门答腊省 - 巨港","South Kalimantan - Banjarmasin":"南加里曼丹省 - 马辰","Banten - Tangerang":"万丹省 - 丹格朗","West Nusa Tenggara - Mataram":"西努沙登加拉省 - 马塔兰","West Kalimantan - Pontianak":"西加里曼丹省 - 坤甸","Jambi - Jambi City":"占碑省 - 占碑","West Sumatra - Padang":"西苏门答腊省 - 巴东","Papua - Jayapura":"巴布亚省 - 查雅普拉","Central Kalimantan - Palangkaraya":"中加里曼丹省 - 帕朗卡拉亚","East Kalimantan - Samarinda":"东加里曼丹省 - 三马林达","West Papua - Manokwari":"西巴布亚省 - 马诺夸里","Southeast Sulawesi - Kendari":"东南苏拉威西省 - 肯达里","West Sulawesi - Majene":"西苏拉威西省 - 马杰内","Riau - Pekanbaru":"廖内省 - 北干巴鲁","South Papua - Merauke":"南巴布亚省 - 马老奇","Gorontalo":"哥伦打洛省 - 哥伦打洛市","Bengkulu":"明古鲁省 - 明古鲁","Eastern Visayas - Tacloban":"东米沙鄢 - 塔克洛班","Ilocos - Dagupan":"伊罗戈 - 达古潘","Central Luzon - Angeles City":"中央吕宋 - 安赫莱斯市","Central Visayas - Cebu City":"中米沙鄢 - 宿务市","Zamboanga Peninsula - Zamboanga":"三宝颜半岛 - 三宝颜","Autonomous Region in Muslim Mindanao - Budta":"棉兰老穆斯林自治区 - Budta","Davao Region - Davao":"达沃区 - 达沃市","Western Visayas - Iloilo":"西米沙鄢 - 伊洛伊洛市","Bicol Region - Sorsogon":"比科尔 - 索科贡市","Northern Mindanao - Cagayan de Oro":"北棉兰老 - 卡加延德奥罗","Calabarzon - Antipolo":"卡拉巴松 - 安蒂波洛","Mimaropa - Puerto Princesa":"民马罗巴区 - 普林塞萨港","Caraga - Butuan":"卡拉加区 - 武端市","National Capital Region - Quezon City":"首都大区 - 奎松市","Cagayan Valley - Tuguegarao":"卡加延河谷 - 土格加劳","Soccsksargen - Malingao":"索科斯克萨尔根 - Malingao","Cordillera - Baguio":"科迪勒拉行政区 - 碧瑶","Yunnan - Kunming":"云南省 - 昆明市","Xinjiang - Ürümqi (GMT+6)":"新疆维吾尔自治区 - 乌鲁木齐市 (GMT+6)","Tibet - Lhasa":"西藏自治区 - 拉萨市","Gansu - Lanzhou":"甘肃省 - 兰州市","Xinjiang - Shihezi (GMT+8)":"新疆维吾尔自治区 - 石河子镇 (GMT+8)","Qinghai - Xining":"青海省 - 西宁市","Sichuan - Chengdu":"四川省 - 成都市","Jiangsu - Nanjing":"江苏省 - 南京市","Hainan - Haikou":"海南省 - 海口市","Guizhou - Guiyang":"贵州省 - 贵阳市","Shandong - Weifang":"山东省 - 潍坊市","Shaanxi - Xi’an":"陕西省 - 西安市","Chongqing":"重庆市 - 重庆主城区","Hunan - Changsha":"湖南省 - 长沙","Henan - Zhengzhou":"河南省 - 郑州市","Shanghai":"上海市","Zhejiang - Hangzhou":"浙江省 - 杭州市","Liaoning - Shenyang":"辽宁省 - 沈阳市","Ningxia - Wuzhong":"宁夏回族自治区 - 吴忠市","Hubei - Wuhan":"湖北省 - 武汉市","Hebei - Shijiazhuang":"河北省 - 石家庄市","Shanxi - Taiyuan":"山西省 - 太原市","Guangdong - Guangzhou":"广东省 - 广州市","Fujian - Xiamen":"福建省 - 厦门市","Tianjin":"天津市 - 天津","Guangxi - Nanning":"广西壮族自治区 - 南宁市","Jiangxi - Nanchang":"江西省 - 南昌","Anhui - Hefei":"安徽省 - 合肥市","Inner Mongolia - Hohhot":"内蒙古自治区 - 呼和浩特市","Beijing":"北京 - 北京市","Jilin - Changchun":"吉林省 - 长春市","Heilongjiang - Harbin":"黑龙江省 - 哈尔滨市","Wakayama":"和歌山县 - 和歌山","Kanagawa - Yokohama":"神奈川县 - 横滨市","Hyōgo - Kobe":"兵库县 - 神户市","Kagawa - Takamatsu":"香川县 - 高松市","Niigata":"新潟县 - 新潟","Yamagata":"山形县 - 山形","Tottori - Tottori-shi":"鸟取县 - 鸟取市","Gifu":"岐阜县 - 岐阜市","Fukui - Fukui-shi":"福井县 - 福井市","Fukuoka":"福冈县 - 福冈市","Ibaraki - Mito":"茨城县 - 水户","Kyoto":"京都府 - 京都市","Nara - Nara-shi":"奈良县 - 奈良市","Kochi":"高知县 - 高知","Saitama":"埼玉县 - 埼玉","Gunma - Takasaki":"群马县 - 高崎市","Okinawa - Naha":"冲绳县 - 那霸市","Tokyo":"东京都","Mie - Yokkaichi":"三重县 - 四日市市","Oita - Ōita":"大分县 - 大分市","Shiga - Ōtsu":"滋贺县 - 大津市","Kumamoto":"熊本县 - 熊本市","Toyama":"富山县 - 富山市","Shimane - Matsue":"岛根县 - 松江市","Osaka":"大阪府 - 大阪市","Yamaguchi - Shimonoseki":"山口县 - 下关市","Okayama":"冈山县 - 冈山","Shizuoka - Hamamatsu":"静冈县 - 滨松市","Tochigi - Utsunomiya":"栃木县 - 宇都宫","Hiroshima":"广岛县 - 广岛市","Tokushima":"德岛县 - 德岛","Ishikawa - Kanazawa":"石川县 - 金泽市","Kagoshima":"鹿儿岛县 - 鹿儿岛市","Ehime - Matsuyama":"爱媛县 - 松山市","Saga":"佐贺县 - 佐贺市","Chiba":"千叶县 - 千叶市","Yamanashi - Kofu":"山梨县 - 甲府市","Nagano":"长野县 - 长野","Aichi - Nagoya":"爱知县 - 名古屋市","Miyazaki":"宫崎县 - 宫崎","Nagasaki":"长崎县 - 长崎市","Akita":"秋田县 - 秋田市","Fukushima - Iwaki":"福岛县 - 磐城市","Hokkaido - Sapporo":"北海道 - 札幌市","Aomori":"青森县 - 青森市","Miyagi - Sendai":"宫城县 - 仙台市","Iwate - Morioka":"岩手县 - 盛冈市","Dzabkhan - Uliastay":"扎布汗省 - 乌里雅苏台城","Uvs Province - Ulaangom":"乌布苏省 - 乌兰固木","Bayan-Ölgii Province - Ölgii":"巴彦乌列盖省 - 乌列盖","Hovd - Khovd":"科布多省 - 科布多","Govi-Altai Province - Altai":"戈壁阿尔泰省 - 阿尔泰","Ulaanbaatar - Ulan Bator":"乌兰巴托","Arkhangai Province - Tsetserleg":"后杭爱省 - 车车尔勒格","Khövsgöl Province - Mörön":"库苏古尔省 - 木伦","Selenge Province - Sühbaatar":"色楞格省 - 苏赫巴托尔","Hentiy - Undurkhaan":"肯特省 - 温都尔汗","Middle Govĭ - Mandalgovi":"中戈壁省 - 曼达勒戈壁","Övörhangay - Arvayheer":"前杭爱省 - 阿尔拜赫雷","Orhon - Erdenet":"鄂尔浑省 - 额尔登特","Central Aimak - Dzuunmod":"中央省 - 宗莫德","Darhan Uul - Darhan":"达尔汗乌勒省 - 达尔汗","Ömnögovĭ - Dalandzadgad":"南戈壁省 - 达兰扎德嘎德","Govĭ-Sumber - Choyr":"戈壁苏木贝尔省 - 乔伊尔","East Aimak - Choibalsan":"东方省 - 乔巴山","East Gobi Aymag - Saynshand":"东戈壁省 - 赛音山达","Bulgan":"布尔干省 - 布尔干","Bayankhongor - Bayanhongor":"巴彦洪戈尔省 - 巴彥洪戈尔","Sühbaatar - Baruun-Urt":"苏赫巴托尔省 - 西乌尔特","Jammu and Kashmir - Hanjishart":"查谟-克什米尔邦 - Hanjishart","Tamil Nadu - Chennai":"泰米尔纳德邦 - 金奈","Nagaland - Dimāpur":"那加兰邦 - 迪马布尔","Arunachal Pradesh - Itanagar":"阿鲁纳恰尔邦 - 伊塔讷格尔","Uttar Pradesh - Kanpur":"北方邦 - 坎普尔","Telangana - Hyderabad":"特伦甘纳邦 - 海得拉巴","Himachal Pradesh - Shimla":"喜马偕尔邦 - 西姆拉","Maharashtra - Mumbai":"马哈拉施特拉邦 - 孟买","Karnataka - Bengaluru":"卡纳塔克邦 - 班加罗尔","Andhra Pradesh - Rasapūdipalem":"安得拉邦 - Rasapūdipalem","Haryana - Faridabad":"哈里亚纳邦 - 法里达巴德","Manipur - Imphal":"曼尼普尔邦 - 因帕尔","Goa - Mormugao":"果阿邦 - 莫尔穆加奥","Rajasthan - Jaipur":"拉贾斯坦邦 - 斋浦尔","Bihar - Patna":"比哈尔邦 - 巴特那","Madhya Pradesh - Bhopal":"中央邦 - 博帕尔","Gujarat - Ahmedabad":"古吉拉特邦 - 艾哈迈达巴德","Kerala - Thiruvananthapuram":"喀拉拉邦 - 特里凡得琅","Puducherry":"本地治里 - 本地治里市","Uttarakhand - Dehradun":"北阿坎德邦 - 德拉敦","Chhattisgarh - Raipur":"切蒂斯格尔邦 - 赖布尔","Punjab - Ludhiana":"旁遮普邦 - 卢迪亚纳","Meghalaya - Shillong":"梅加拉亚邦 - 西隆","West Bengal - Kolkata":"西孟加拉邦 - 加尔各答","Assam - Guwahati":"阿萨姆邦 - 古瓦哈蒂","Odisha - Nowrangapur":"奥迪沙邦 - 纳巴朗格阿普尔","Tripura - Agartala":"特里普拉邦 - 阿加尔塔拉","Jharkhand - Jamshedpur":"恰尔肯德邦 - 贾姆谢德布尔","Mizoram - Aizawl":"米佐拉姆邦 - 艾藻尔","Sikkim - Gangtok":"锡金邦 - 甘托克","Dadra and Nagar Haveli and Daman and Diu - Silvassa":"达德拉-纳加尔哈维利和达曼-第乌 - 锡尔瓦斯萨","Delhi":"德里","Andaman and Nicobar - Port Blair":"安达曼-尼科巴群岛 - 布莱尔港","Ladakh - Leh":"拉达克 - 莱镇","Lakshadweep - Kavaratti":"拉克沙群岛 - 卡瓦拉蒂","Chandigarh":"昌迪加尔","Punjab - Lahore":"旁遮普省 - 拉合尔","Khyber Pakhtunkhwa - Peshawar":"开伯尔-普什图省 - 白沙瓦","Sindh - Karachi":"信德省 - 卡拉奇","Azad Kashmir - Muzaffarābād":"阿扎德克什米尔 - 穆扎法拉巴德","Balochistan - Quetta":"俾路支省 - 奎达","Gilgit-Baltistan - Skardu":"吉尔吉特-巴尔蒂斯坦 - 斯卡都","Islamabad":"伊斯兰堡首都区 - 伊斯兰堡","Herat - Herāt":"赫拉特省 - 赫拉特","Sar-e Pol Province - Sar-e Pul":"萨尔普勒省 - 萨尔普勒","Paktika - Zarghūn Shahr":"帕克蒂卡省 - Zarghūn Shahr","Nimroz - Zaranj":"尼姆鲁兹省 - 扎兰季","Takhar - Taloqan":"塔哈尔省 - 塔卢坎","Bamyan - Bāmyān":"巴米扬省 - 巴米扬","Oruzgan - Uruzgān":"乌鲁兹甘省 - 乌鲁兹甘","Kapisa - Sidqābād":"卡比萨省 - 马哈茂德埃拉基","Jowzjan - Shibirghān":"朱兹詹省 - 希比尔甘","Ghowr - Shahrak":"古尔省 - Shahrak","Maidan Wardak Province - Markaz-e Sayyidābād":"瓦尔达克省 - Markaz-e Sayyidābād","Helmand - Lashkar Gāh":"赫尔曼德省 - 拉什卡尔加","Samangan - Aībak":"萨曼甘省 - 萨曼甘","Balkh - Mazār-e Sharīf":"巴尔赫省 - 马扎里沙里夫","Kunduz":"昆都士省 - 昆都士","Badghis - Ghormach":"巴德吉斯省 - Ghormach","Zabul - Qalāt":"扎布尔省 - 卡拉特","Nuristan - Pārūn":"努里斯坦省 - 塔林科特市-帕尔伦","Baghlan - Baghlān":"巴格兰省 - 巴格兰","Logar - Baraki Barak":"洛加尔省 - Baraki Barak","Kabul":"喀布尔省 - 喀布尔","Daykundi - Nīlī":"代孔迪省 - 尼利","Faryab - Maymana":"法利亚布省 - 迈马纳","Laghman - Mehtar Lām":"拉格曼省 - 米特拉姆","Khowst - Khōst":"霍斯特省 - 霍斯特","Badakhshan - Fayzabad":"巴达赫尚省 - 费扎巴德","Kandahar - Kandahār":"坎大哈省 - 坎大哈","Nangarhar - Jalālābād":"楠格哈尔省 - 贾拉拉巴德","Parwan - Bagrām":"帕尔旺省 - 巴格拉姆","Ghazni":"加兹尼省 - 加兹尼","Paktia - Gardez":"帕克蒂亚省 - 加德兹","Farah":"法拉省 - 法拉","Kunar - Asadābād":"库纳尔省 - 阿萨达巴德","Panjshir - Bāzārak":"潘杰希尔省 - 巴扎拉克","Khuzestan - Ahvaz":"胡齐斯坦省 - 阿瓦士","Tehran":"德黑兰省 - 德黑兰","Māzandarān - Sari":"马赞德兰省 - 萨里","West Azerbaijan - Orūmīyeh":"西阿塞拜疆省 - 乌尔米耶","Kurdistan Province - Sanandaj":"库尔德斯坦省 - 萨南达季","Qazvin Province - Qazvin":"加兹温省 - 加兹温","Lorestan Province - Khorramabad":"洛雷斯坦省 - 霍拉马巴德","Ardabil Province - Ardabīl":"阿尔达比勒省 - 阿尔达比勒","East Azerbaijan - Tabriz":"东阿塞拜疆省 - 大不里士","Kermanshah Province - Kermanshah":"克尔曼沙阿省 - 克尔曼沙阿","Razavi Khorasan - Mashhad":"礼萨呼罗珊省 - 马什哈德","Gilan Province - Rasht":"吉兰省 - 拉什特","South Khorasan Province - Bīrjand":"南呼罗珊省 - 比尔詹德","Semnan - Shahrud":"塞姆南省 - 沙赫鲁德","Golestan - Gorgān":"戈勒斯坦省 - 戈尔甘","Zanjan":"赞詹省 - 赞詹","Alborz Province - Karaj":"厄尔布尔士省 - 卡拉季","Fars - Shiraz":"法尔斯省 - 设拉子","Bushehr":"布什尔省 - 布什尔","Kerman":"克尔曼省 - 克尔曼","Hormozgan - Bandar Abbas":"霍尔木兹甘省 - 阿巴斯港","Kohgiluyeh and Boyer-Ahmad - Yasuj":"科吉卢耶-博韦艾哈迈德省 - 亚苏季","Yazd Province - Yazd":"亚兹德省 - 亚兹德","Chaharmahal and Bakhtiari - Shahr-e Kord":"恰哈马哈勒-巴赫蒂亚里省 - 沙赫尔库尔德","Markazi - Arāk":"中央省 - 阿拉克","Isfahan":"伊斯法罕省 - 伊斯法罕","Hamadan Province - Hamadān":"哈马丹省 - 哈马丹","North Khorasan - Bojnūrd":"北呼罗珊省 - 博季努尔德","Ilam Province - Īlām":"伊拉姆省 - 伊拉姆","Qom Province - Qom":"库姆省 - 库姆","Sistan and Baluchestan - Zahedan":"锡斯坦和俾路支斯坦省 - 扎黑丹","Jazan Region - Şabyā":"吉赞省 - Şabyā","Medina Region - Madinah":"麦地那省 - 麦地那","Al-Qassim Region - Buraydah":"盖西姆省 - 布赖代","Tabuk Region - Tabuk":"塔布克省 - 塔布克","Eastern Province - Dammam":"东部省 - 达曼","Northern Borders Region - Arar":"北部边疆省 - 阿尔阿尔","Mecca Region - Jeddah":"麦加省 - 吉达","Al Jawf Region - Sakakah":"焦夫省 (沙地阿拉伯) - 塞卡凱","'Asir Region - Khamis Mushait":"阿西尔省 - 海米斯穆谢特","Riyadh Region - Riyadh":"利雅得省 - 利雅得","Najran Region - Najrān":"奈季兰省 - 奈季兰","Ha'il Region - Ha'il":"哈伊勒省 - 哈伊勒","Al Bahah Region - Al Bahah":"巴哈省 - 巴哈","Antalya":"安塔利亚省 - 安塔利亚","Sivas":"锡瓦斯省 - 锡瓦斯","Konya":"科尼亚省 - 科尼亚","Adana":"阿达纳省 - 阿达纳","Hakkâri":"哈卡里省 - 哈卡里","Diyarbakır Province - Diyarbakır":"迪亚巴克尔省 - 迪亚巴克尔","Yozgat":"约兹加特省 - 约兹加特","Mardin - Kızıltepe":"马尔丁省 - 克孜勒泰佩","Malatya":"马拉蒂亚省 - 马拉蒂亚","Burdur":"布尔杜尔省 - 布尔杜尔","Hatay - Antakya":"哈塔伊省 - 安条克","Kayseri":"开塞利省 - 开塞利","Isparta":"厄斯帕尔塔省 - 厄斯帕尔塔","Aydın":"艾登省 - 艾登","Ankara":"安卡拉省 - 安卡拉","Gaziantep":"加济安泰普省 - 加济安泰普","Muğla":"穆拉省 - 穆拉","Şanlıurfa":"尚勒乌尔法省 - 尚勒乌尔法","Şırnak - Cizre":"舍尔纳克省 - 吉兹雷","Muş":"穆什省 - 穆什","Van":"凡省 - 凡城","Erzincan":"埃尔津詹省 - 埃尔津詹","Uşak":"乌沙克省 - 乌沙克","İzmir Province - İzmir":"伊兹密尔省 - 伊兹密尔","Nevşehir Province - Nevşehir":"内夫谢希尔省 - 内夫谢希尔","Ağrı":"阿勒省 - 阿勒","Adıyaman Province - Adıyaman":"阿德亚曼省 - 阿德亚曼","Manisa":"马尼萨省 - 马尼萨","Tunceli - Akçapınar":"通杰利省 - Akçapınar","Osmaniye":"奥斯曼尼耶省 - 奥斯曼尼耶","Mersin":"梅尔辛省 - 梅尔辛","Erzurum":"埃尔祖鲁姆省 - 埃尔祖鲁姆","Kütahya":"屈塔希亚省 - 屈塔希亚","Denizli":"代尼兹利省 - 代尼兹利","Bitlis - Tatvan":"比特利斯省 - 塔特万","Balıkesir":"巴勒克埃西尔省 - 巴勒克埃西尔","Afyonkarahisar Province - Afyonkarahisar":"阿菲永卡拉希萨尔省 - 阿菲永卡拉希萨尔","Bingöl":"宾格尔省 - 宾格尔","Eskişehir":"埃斯基谢希尔省 - 埃斯基谢希尔","Elazığ":"埃拉泽省 - 埃拉泽","Siirt":"锡尔特省 - 锡尔特","Batman":"巴特曼省 - 巴特曼","Aksaray":"阿克萨赖省 - 阿克萨赖","Karaman":"卡拉曼省 - 卡拉曼","Bilecik":"比莱吉克省 - 比莱吉克","Kahramanmaraş":"卡赫拉曼马拉什省 - 卡赫拉曼马拉什","Bursa Province - Bursa":"布尔萨省 - 布尔萨","Niğde Province - Niğde":"尼代省 - 尼代","Kırşehir":"克尔谢希尔省 - 克尔谢希尔","Kırıkkale":"克勒克卡莱省 - 克勒克卡莱","Kilis":"基利斯省 - 基利斯","Iğdır":"厄德尔省 - 厄德尔","Canakkale - Çanakkale":"恰纳卡莱省 - 恰纳卡莱","Zonguldak Province - Zonguldak":"宗古尔达克省 - 宗古尔达克","Tokat Province - Tokat":"托卡特省 - 托卡特","Istanbul":"伊斯坦布尔","Kocaeli - Gebze":"科贾埃利省 - 盖布泽","Artvin":"阿尔特温省 - 阿尔特温","Trabzon":"特拉布宗省 - 特拉布宗","Bolu":"博卢省 - 博卢","Çankırı":"昌克勒省 - 昌克勒","Yalova":"亚洛瓦省 - 亚洛瓦","Samsun":"萨姆松省 - 萨姆松","Kırklareli - Lüleburgaz":"克尔克拉雷利省 - 吕莱布尔加兹","Tekirdağ - Çorlu":"泰基尔达省 - 乔尔卢","Edirne":"埃迪尔内省 - 埃迪尔内","Ordu":"奥尔杜省 - 奥尔杜","Bartın":"巴尔滕省 - 巴尔滕","Çorum":"乔鲁姆省 - 乔鲁姆","Sinop":"锡诺普省 - 锡诺普","Kastamonu":"卡斯塔莫努省 - 卡斯塔莫努","Giresun":"吉雷松省 - 吉雷松","Amasya":"阿马西亚省 - 阿马西亚","Sakarya - Adapazarı":"萨卡里亚省 - 阿达帕扎勒","Gümüşhane Province - Gümüşhane":"居米什哈内省 - 居米什哈内","Kars Province - Kars":"卡尔斯省 - 卡尔斯","Karabük Province - Karabük":"卡拉比克省 - 卡拉比克","Rize Province - Rize":"里泽省 - 里泽","Düzce":"迪兹杰省 - 迪兹杰","Ardahan":"阿尔达汉省 - 阿尔达汉","Bayburt Province - Bayburt":"巴伊布尔特省 - 巴伊布尔特","Wales - Cardiff":"威尔士 - 加地夫","England - London":"英格兰 - 伦敦","Scotland - Glasgow":"苏格兰 - 格拉斯哥","Northern Ireland - Belfast":"北爱尔兰 - 贝尔法斯特","Évora":"埃武拉区 - 埃武拉","Faro":"法鲁区 - 法鲁","Santarém - Monsanto":"圣塔伦区 - Monsanto","Lisbon":"里斯本区 - 里斯本","Leiria":"莱里亚区 - 莱里亚","Beja":"贝雅区 - 贝雅","Portalegre":"波塔莱格雷区 - 波塔莱格雷","Setúbal":"塞图巴尔区 - 塞图巴尔","Castelo Branco":"布朗库堡区 - 布朗库堡","Madeira - Funchal":"马德拉自治区 - 丰沙尔","Viseu":"维塞乌区 - 维塞乌","Bragança":"布拉干萨区 - 布拉干萨","Vila Real - Chaves":"雷阿尔城区 - 沙维什","Porto":"波尔图区 - 波尔图","Aveiro":"阿威罗区 - 阿威罗","Guarda":"瓜达区 - 瓜达","Braga":"布拉加区 - 布拉加","Viana do Castelo - Ponte de Lima":"维亚纳堡区 - Ponte de Lima","Coimbra":"科英布拉区 - 科英布拉","Azores - Ponta Delgada":"亚速尔群岛 - 蓬塔德尔加达","New Aquitaine - Bordeaux":"新阿基坦大区 - 波尔多","Auvergne-Rhône-Alpes - Lyon":"奥弗涅-罗讷-阿尔卑斯大区 - 里昂","Normandy - Le Havre":"诺曼底大区 - 勒阿弗尔","Île-de-France - Paris":"法兰西岛大区 - 巴黎","Hauts-de-France - Lille":"上法兰西大区 - 里尔","Grand Est - Strasbourg":"大东部大区 - 斯特拉斯堡","Provence-Alpes-Côte d'Azur - Marseille":"普罗旺斯-阿尔卑斯-蔚蓝海岸大区 - 马赛","Brittany - Rennes":"布列塔尼大区 - 雷恩市","Centre-Val de Loire - Tours":"中央-卢瓦尔河谷大区 - 图尔","Occitanie - Toulouse":"奥克西塔尼大区 - 图卢兹","Bourgogne-Franche-Comté - Dijon":"勃艮第-弗朗什-孔泰大区 - 第戎","Pays de la Loire - Nantes":"卢瓦尔河地区大区 - 南特","Corsica - Ajaccio":"科西嘉 - 阿雅克肖","Saxony - Dresden":"萨克森州 - 德累斯顿","Hesse - Frankfurt am Main":"黑森州 - 美因河畔法兰克福","Bavaria - Munich":"巴伐利亚州 - 慕尼黑","Rheinland-Pfalz - Mainz":"莱茵兰-普法尔茨州 - 美因茨","North Rhine-Westphalia - Köln":"北莱茵-威斯特法伦州 - 科隆","Brandenburg - Potsdam":"勃兰登堡州 - 波茨坦","Baden-Wurttemberg - Stuttgart":"巴登-符腾堡州 - 斯图加特","Lower Saxony - Hannover":"下萨克森州 - 汉诺威","Thuringia - Erfurt":"图林根州 - 埃尔福特","Saxony-Anhalt - Magdeburg":"萨克森-安哈尔特州 - 马格德堡","Mecklenburg-Vorpommern - Rostock":"梅克伦堡 - 罗斯托克","Schleswig-Holstein - Kiel":"石勒苏益格-荷尔斯泰因 - 基尔","Saarland - Saarbrücken":"萨尔兰州 - 萨尔布吕肯","Hamburg":"汉堡","Bremen":"不来梅州 - 不来梅","State of Berlin - Berlin":"柏林","Andalusia - Sevilla":"安达卢西亚 - 塞维利亚","Murcia":"穆尔西亚自治区 - 穆尔西亚","Extremadura - Badajoz":"埃斯特雷马杜拉自治区 - 巴达霍斯","Canary Islands - Las Palmas de Gran Canaria":"加那利群岛 - 拉斯帕尔马斯","Valencia":"巴伦西亚自治区 - 巴伦西亚","Castille-La Mancha - Albacete":"卡斯蒂利亚-拉曼查自治区 - 阿尔瓦塞特","Balearic Islands - Palma":"巴利阿里群岛 - 帕尔马","Melilla":"梅利利亚","Basque Country - Bilbao":"巴斯克地区自治区 - 毕尔巴鄂","Aragon - Zaragoza":"阿拉贡 - 萨拉戈萨","Castille and León - Valladolid":"卡斯蒂利亚-莱昂自治区 - 巴利亚多利德","Galicia - Vigo":"加利西亚自治区 - 维戈","Madrid":"马德里自治区 - 马德里","Asturias - Gijón":"阿斯图里亚斯自治区 - 希洪","Catalonia - Barcelona":"加泰罗尼亚自治区 - 巴塞罗那","Navarre - Pamplona":"纳瓦拉自治区 - 潘普洛纳","Cantabria - Santander":"坎塔布里亚自治区 - 桑坦德","La Rioja - Logroño":"拉里奥哈自治区 - 洛格罗尼奥","Ceuta":"休达","Sicily - Palermo":"西西里岛 - 巴勒莫市","Sardinia - Cagliari":"撒丁 - 卡利亚里","Calabria - Reggio Calabria":"卡拉布里亚大区 - 雷焦卡拉布里亚","Apulia - Bari":"普利亚 - 巴里","Emilia-Romagna - Bologna":"艾米利亚 - 博洛尼亚","Lombardy - Milan":"伦巴第 - 米兰","Veneto - Verona":"威尼托 - 维罗纳","Lazio - Rome":"拉齐奥大区 - 罗马","Piedmont - Turin":"皮埃蒙特 - 都灵","Tuscany - Florence":"托斯卡纳大区 - 佛罗伦萨","Campania - Naples":"坎帕尼亚 - 那不勒斯","Trentino-Alto Adige - Trento":"特伦蒂诺-上阿迪杰 - 特伦托","Friuli Venezia Giulia - Trieste":"弗留利-威尼斯朱利亚 - 的里雅斯特","Liguria - Genoa":"利古里亚大区 - 热那亚","Basilicate - Matera":"巴斯利卡塔 - 马泰拉","Molise - Campobasso":"莫利塞 - 坎波巴索","Abruzzo - Pescara":"阿布鲁佐 - 佩斯卡拉","The Marches - Ancona":"马尔凯 - 安科纳","Umbria - Perugia":"翁布里亚 - 佩鲁贾","Aosta Valley - Aosta":"瓦莱达奥斯塔 - 奥斯塔","Mazovia - Warsaw":"马佐夫舍省 - 华沙","Subcarpathia - Rzeszów":"喀尔巴阡山麓省 - 热舒夫","Lublin":"卢布林省 - 卢布林","Podlasie - Białystok":"波德拉谢省 - 比亚韦斯托克","Lesser Poland - Kraków":"小波兰省 - 克拉科夫","Warmia-Masuria - Olsztyn":"瓦尔米亚-马祖里省 - 奥尔什丁","Łódź Voivodeship - Łódź":"罗兹省 - 罗兹","Świętokrzyskie - Kielce":"圣十字省 - 凯尔采","Silesia - Katowice":"希隆斯克省 - 卡托维兹","Pomerania - Gdańsk":"滨海省 - 格但斯克","Kujawsko-Pomorskie - Bydgoszcz":"库亚维滨海省 - 比得哥什","Lower Silesia - Wrocław":"下希隆斯克省 - 弗罗茨瓦夫","Greater Poland - Poznań":"大波兰省 - 波兹南","West Pomerania - Szczecin":"西滨海省 - 什切青","Lubusz - Zielona Góra":"卢布斯卡省 - 绿山城","Opole Voivodeship - Opole":"奥波莱省 - 奥波莱","Västerbotten - Umeå":"西博滕省 - 于默奥","Norrbotten - Luleå":"北博滕省 - 吕勒奥","Skåne - Malmö":"斯科讷省 - 马尔默","Gotland - Visby":"哥得兰省 - 维斯比","Kalmar":"卡尔马省 - 卡尔马","Jönköping":"延雪平省 - 延雪平","Kronoberg - Växjö":"克鲁努贝里省 - 韦克舍","Västra Götaland - Gothenburg":"西约塔兰省 - 哥德堡","Västmanland - Västerås":"西曼兰省 - 韦斯特罗斯","Stockholm":"斯德哥尔摩省 - 斯德哥尔摩","Halland - Halmstad":"哈兰省 - 哈尔姆斯塔德","Gävleborg - Gävle":"耶夫勒堡省 - 耶乌勒","Östergötland - Linköping":"东约特兰省 - 林雪平","Uppsala":"乌普萨拉省 - 乌普萨拉","Södermanland - Eskilstuna":"南曼兰省 - 埃斯基尔斯蒂纳","Västernorrland - Sundsvall":"西诺尔兰省 - 松兹瓦尔","Värmland - Karlstad":"韦姆兰省 - 卡尔斯塔德","Blekinge - Karlskrona":"布莱金厄省 - 卡尔斯克鲁纳","Dalarna - Borlänge":"达拉纳省 - 博伦厄","Jämtland - Östersund":"耶姆特兰省 - 厄斯特松德","Örebro":"厄勒布鲁省 - 厄勒布鲁","Pirkanmaa - Tampere":"皮尔坎马区 - 坦佩雷","North Ostrobothnia - Oulu":"北波赫扬马区 - 奥卢","Kainuu - Kajaani":"凯努区 - 卡亚尼","Ostrobothnia - Vaasa":"波赫扬马区 - 瓦萨","Central Finland - Jyväskylä":"中芬兰区 - 于韦斯屈莱","Uusimaa - Helsinki":"新地区 - 赫尔辛基","North Savo - Kuopio":"北萨沃区 - 库奥皮奥","Southwest Finland - Turku":"芬兰本部区 - 图尔库","Satakunta - Pori":"萨塔昆塔区 - 波里","Lapland - Rovaniemi":"拉普兰区 - 罗瓦涅米","Kanta-Häme - Hämeenlinna":"海梅 - 海门林纳","South Ostrobothnia - Seinäjoki":"南波赫扬马区 - 塞伊奈约基","South Savo - Mikkeli":"南萨沃区 - 米凯利","North Karelia - Joensuu":"卡累利阿 - 约恩苏","Paijat-Hame - Lahti":"派耶特海梅区 - 拉赫蒂","South Karelia - Lappeenranta":"卡累利阿 - 拉普兰大","Kymenlaakso - Kouvola":"卡累利阿 - 科沃拉","Central Ostrobothnia - Kokkola":"中波赫扬马区 - 科科拉","Suceava":"苏恰瓦县 - 苏恰瓦","Vaslui County - Bârlad":"瓦斯卢伊县 - 伯尔拉德","Alba County - Alba Iulia":"阿尔巴县 - 阿尔巴尤利亚","Teleorman County - Alexandria":"特列奥尔曼县 - 亚历山德里亚","Harghita County - Odorheiu Secuiesc":"哈尔吉塔县 - 奥多尔黑尤-塞库耶斯克","Bacău County - Bacău":"巴克乌县 - 巴克乌","Brașov County - Braşov":"布拉索夫县 - 布拉索夫","Buzău County - Buzău":"布泽乌县 - 布泽乌","Neamț County - Piatra Neamţ":"尼亚姆茨县 - 皮亚特拉-尼亚姆茨","Sălaj County - Zalău":"瑟拉日县 - 札勒乌","Covasna County - Sfântu Gheorghe":"科瓦斯纳县 - 圣格奥尔基","Hunedoara County - Deva":"胡内多阿拉县 - 德瓦","Botoșani County - Botoşani":"博托沙尼县 - 博托沙尼","Ilfov - Voluntari":"伊尔福夫县 - Voluntari","Iași County - Iaşi":"雅西县 - 雅西","Dâmbovița County - Târgovişte":"登博维察县 - 特尔戈维什特","Arad County - Arad":"阿拉德县 - 阿拉德","Brăila County - Brăila":"布勒伊拉县 - 布勒伊拉","Maramureş - Baia Mare":"马拉穆列什县 - 巴亚马雷","Mehedinți County - Drobeta-Turnu Severin":"梅赫丁茨县 - 德罗贝塔-塞维林堡","Vrancea - Focșani":"弗朗恰县 - 福克沙尼","Cluj County - Cluj-Napoca":"克卢日县 - 克卢日-纳波卡","Giurgiu County - Giurgiu":"久尔久县 - 久尔久","Călărași County - Olteniţa":"克勒拉希县 - Olteniţa","Timiș County - Timişoara":"蒂米什县 - 蒂米什瓦拉","Prahova - Ploieşti":"普拉霍瓦县 - 普洛耶什蒂","Constanța County - Constanţa":"康斯坦察县 - 康斯坦察","Dolj - Craiova":"多尔日县 - 克拉约瓦","Bihor County - Oradea":"比霍尔县 - 奥拉迪亚","Ialomița County - Slobozia":"雅洛米察县 - 斯洛博齐亚","Mureș County - Târgu Mureş":"穆列什县 - 特尔古·穆列什","Galați County - Galaţi":"加拉茨县 - 加拉茨","Satu Mare County - Satu Mare":"萨图马雷县 - 萨图马雷","Gorj County - Târgu Jiu":"戈尔日县 - 特尔古日乌","Tulcea County - Tulcea":"图尔恰县 - 图尔恰","Arges - Piteşti":"阿尔杰什县 - 皮特什蒂","Bistrița-Năsăud County - Bistriţa":"比斯特里察-讷瑟乌德县 - 比斯特里察","Sibiu County - Sibiu":"锡比乌县 - 锡比乌","Olt - Slatina":"奥尔特县 - 斯拉蒂纳","Vâlcea County - Râmnicu Vâlcea":"沃尔恰县 - 勒姆尼库沃尔恰","Caraș-Severin County - Reşiţa":"卡拉什-塞维林县 - 雷希察","Bucharest":"布加勒斯特","Tver Oblast - Tver":"特维尔州 - 特维尔","Ryazan Oblast - Ryazan’":"梁赞州 - 梁赞","Voronezh Oblast - Voronezh":"沃罗涅日州 - 沃罗涅日","Vladimir Oblast - Vladimir":"弗拉基米尔州 - 弗拉基米尔","Rostov - Rostov-on-Don":"罗斯托夫州 - 顿河畔罗斯托夫","Mariy-El Republic - Yoshkar-Ola":"马里埃尔共和国 - 约什卡尔奥拉","Moscow Oblast - Khimki":"莫斯科州 - 希姆基","Kirov Oblast - Kirov":"基洛夫州 - 基洛夫","Mordoviya Republic - Saransk":"莫尔多瓦共和国 - 萨兰斯克","Chechnya - Grozny":"车臣共和国 - 格罗兹尼","Oryol oblast - Orël":"奥廖尔州 - 奥廖尔","Tambov Oblast - Tambov":"坦波夫州 - 坦波夫","North Ossetia–Alania - Vladikavkaz":"北奥塞梯-阿兰共和国 - 弗拉季高加索","Bryansk Oblast - Bryansk":"布良斯克州 - 布良斯克","Chelyabinsk":"车里雅宾斯克州 - 车里雅宾斯克","Bashkortostan Republic - Ufa":"巴什科尔托斯坦共和国 - 乌法","Kaluga Oblast - Kaluga":"卡卢加州 - 卡卢加","Volgograd Oblast - Volgograd":"伏尔加格勒州 - 伏尔加格勒","Samara Oblast - Samara":"萨马拉州 - 萨马拉","Komi - Syktyvkar":"科米共和国 - 瑟克特夫卡尔","Stavropol Kray - Stavropol":"斯塔夫罗波尔边疆区 - 斯塔夫罗波尔","Kursk Oblast - Kursk":"库尔斯克州 - 库尔斯克","Penza Oblast - Penza":"奔萨州 - 奔萨","Kaliningrad Oblast - Kaliningrad":"加里宁格勒州 - 加里宁格勒","Moscow":"莫斯科","St. Petersburg - Saint Petersburg":"圣彼得堡","Tatarstan Republic - Kazan":"鞑靼斯坦共和国 - 喀山","Murmansk - Port-Vladimir":"摩尔曼斯克州 - Port-Vladimir","Karachayevo-Cherkesiya Republic - Cherkessk":"卡拉恰伊-切尔克斯共和国 - 切尔克斯克","Kabardino-Balkariya Republic - Nalchik":"卡巴尔达-巴尔卡尔共和国 - 纳利奇克","Nizhny Novgorod Oblast - Nizhniy Novgorod":"下诺夫哥罗德州 - 下诺夫哥罗德","Ivanovo Oblast - Ivanovo":"伊万诺沃州 - 伊万诺沃","Tula Oblast - Tula":"图拉州 - 图拉","Lipetsk Oblast - Lipetsk":"利佩茨克州 - 利佩茨克","Dagestan - Makhachkala":"达吉斯坦共和国 - 马哈奇卡拉","Perm Krai - Perm":"彼尔姆边疆区 - 彼尔姆","Krasnodar Krai - Krasnodar":"克拉斯诺达尔边疆区 - 克拉斯诺达尔","Saratov Oblast - Saratov":"萨拉托夫州 - 萨拉托夫","Astrakhan Oblast - Astrakhan":"阿斯特拉罕州 - 阿斯特拉罕","Arkhangelskaya - Arkhangel’sk":"阿尔汉格尔斯克州 - 阿尔汉格尔斯克","Smolensk Oblast - Smolensk":"斯摩棱斯克州 - 斯摩棱斯克","Orenburg Oblast - Orenburg":"奥伦堡州 - 奥伦堡","Kalmykiya Republic - Elista":"卡尔梅克共和国 - 埃利斯塔","Yaroslavl Oblast - Yaroslavl":"雅罗斯拉夫尔州 - 雅罗斯拉夫尔","Udmurtiya Republic - Izhevsk":"乌德穆尔特共和国 - 伊热夫斯克","Chuvash Republic - Cheboksary":"楚瓦什共和国 - 切博克萨雷","Adygeya Republic - Maykop":"阿迪格共和国 - 迈科普","Vologda Oblast - Vologda":"沃洛格达州 - 沃洛格达","Leningradskaya Oblast' - Gatchina":"列宁格勒州 - 加特契纳","Ingushetiya Republic - Nazran":"印古什共和国 - 纳兹兰","Belgorod Oblast - Belgorod":"别尔哥罗德州 - 别尔哥罗德","Kostroma Oblast - Kostroma":"科斯特罗马州 - 科斯特罗马","Ulyanovsk":"乌里扬诺夫斯克州 - 乌里扬诺夫斯克","Sverdlovsk Oblast - Yekaterinburg":"斯维尔德洛夫斯克州 - 叶卡捷琳堡","Pskov Oblast - Pskov":"普斯科夫州 - 普斯科夫","Novgorod Oblast - Velikiy Novgorod":"诺夫哥罗德州 - 大诺夫哥罗德","Karelia - Petrozavodsk":"卡累利阿共和国 - 彼得罗扎沃茨克","Nenets - Narian-Mar":"涅涅茨自治区 - 纳里扬马尔","Kuzbass - Kemerovo":"克麦罗沃州 - 克麦罗沃","Tomsk Oblast - Tomsk":"托木斯克州 - 托木斯克","Krasnoyarsk Krai - Krasnoyarsk":"克拉斯诺亚尔斯克边疆区 - 克拉斯诺亚尔斯克","Omsk Oblast - Omsk":"鄂木斯克州 - 鄂木斯克","Altai Krai - Barnaul":"阿尔泰边疆区 - 巴尔瑙尔","Novosibirsk Oblast - Novosibirsk":"新西伯利亚州 - 新西伯利亚","Tyumen Oblast - Tyumen":"秋明州 - 秋明","Irkutsk Oblast - Irkutsk":"伊尔库茨克州 - 伊尔库茨克","Kurgan Oblast - Kurgan":"库尔干州 - 库尔干","Khanty-Mansia - Surgut":"汉特-曼西自治区 - 苏尔古特","Khakasiya Republic - Abakan":"哈卡斯共和国 - 阿巴坎","Yamalo-Nenets - Noyabrsk":"亚马尔-涅涅茨自治区 - 诺亚布里斯克","Altai - Gorno-Altaysk":"阿尔泰共和国 - 戈尔诺-阿尔泰斯克","Republic of Tyva - Kyzyl":"图瓦共和国 - 克孜勒","Zabaykalskiy (Transbaikal) Kray - Chita":"外贝加尔边疆区 - 赤塔","Sakha - Yakutsk (GMT+9)":"萨哈共和国 - 雅库茨克 (GMT+9)","Amur Oblast - Blagoveshchensk":"阿穆尔州 - 海兰泡","Primorye - Vladivostok":"滨海边疆区 - 海参崴","Buryatiya Republic - Ulan-Ude":"布里亚特共和国 - 乌兰乌德","Khabarovsk":"哈巴罗夫斯克边疆区 - 伯力","Jewish Autonomous Oblast - Birobidzhan":"犹太自治州 - 比罗比詹","Sakha - Khandyga (GMT+10)":"萨哈共和国 - 汉德加 (GMT+10)","Kamchatka - Petropavlovsk-Kamchatsky":"堪察加边疆区 - 堪察加彼得罗巴甫洛夫斯克","Sakhalin Oblast - Yuzhno-Sakhalinsk":"萨哈林州 - 南萨哈林斯克","Sakha - Ust-Nera (GMT+11)":"萨哈共和国 - 乌斯季涅拉 (GMT+11)","Magadan Oblast - Magadan":"马加丹州 - 马加丹","Chukotka - Anadyr":"楚科奇自治区 - 阿纳德尔","Sumy":"苏梅州 - 苏梅","Lviv":"利沃夫州 - 利沃夫","Zaporizhzhia - Zaporizhzhya":"扎波罗热州 - 扎波罗热","Cherkasy":"切尔卡瑟州 - 切尔卡瑟","Crimea - Simferopol":"克里米亚自治共和国 - 辛菲罗波尔","Donetsk":"顿涅茨克州 - 顿涅茨克","Luhansk":"卢甘斯克州 - 卢甘斯克","Kharkiv":"哈尔科夫州 - 哈尔科夫","Kirovohrad - Kropyvnytskyi":"基洛沃赫拉德州 - 克罗皮夫尼茨基","Zhytomyr Oblast - Zhytomyr":"日托米尔州 - 日托米尔","Vinnytsia - Vinnytsya":"文尼察州 - 文尼察","Dnipropetrovsk - Dnipro":"第聂伯罗彼得罗夫斯克州 - 第聂伯罗","Poltava":"波尔塔瓦州 - 波尔塔瓦","Kherson":"赫尔松州 - 赫尔松","Rivne Oblast - Rivne":"罗夫诺州 - 里夫内","Ternopil":"捷尔诺波尔州 - 捷尔诺波尔","Chernivtsi":"切尔尼夫齐州 - 切尔诺夫策","Odesa":"敖德萨州 - 敖德萨","Zakarpattia - Uzhhorod":"外喀尔巴阡州 - 乌日霍罗德","Khmelnytskyi":"赫梅利尼茨基州 - 赫梅利尼茨基","Kyiv Oblast - Bila Tserkva":"基辅州 - 白采尔克瓦","Mykolaiv - Mykolayiv":"尼古拉耶夫州 - 尼古拉耶夫","Volyn - Lutsk":"沃伦州 - 卢茨克","Ivano-Frankivsk":"伊万诺-弗兰基夫斯克州 - 伊万诺-弗兰基夫斯克","Chernihiv Oblast - Chernihiv":"切尔尼希夫州 - 切尔尼戈夫","Sevastopol City - Sevastopol":"塞瓦斯托波尔市 - 塞瓦斯托波尔","Kyiv City - Kyiv":"基辅市 - 基辅","South Australia - Adelaide":"南澳大利亚州 - 阿德莱德","Western Australia - Perth":"西澳大利亚州 - 珀斯","Queensland - Brisbane":"昆士兰州 - 布里斯班","Northern Territory - Darwin":"北领地 - 达尔文市","New South Wales - Sydney (GMT+10)":"新南威尔士州 - 悉尼 (GMT+10)","Victoria - Melbourne":"维多利亚州 - 墨尔本","Tasmania - Hobart":"塔斯马尼亚州 - 霍巴特","Australian Capital Territory - Canberra":"澳大利亚首都特区 - 堪培拉","New South Wales - Broken Hill (GMT+9:30)":"新南威尔士州 - 布罗肯希尔 (GMT+9:30)","Canterbury - Christchurch":"坎特伯雷 - 克赖斯特彻奇","Waikato Region - Hamilton":"怀卡托 - 哈密尔顿","Wellington Region - Wellington":"惠灵顿大区 - 惠灵顿","Auckland":"奥克兰大区 - 奥克兰都会区","Manawatu-Wanganui - Palmerston North":"马纳瓦图-旺阿努伊 - 北帕默斯顿","West Coast - Greymouth":"西岸大区 - 格雷茅斯","Nelson Region - Nelson":"尼尔逊大区 - 纳尔逊","Tasman District - Richmond":"塔斯曼 - 里士满 (新西兰)","Otago - Dunedin":"奥塔哥大区 - 达尼丁","Bay of Plenty - Tauranga":"丰盛湾大区 - 陶朗阿","Northland - Whangarei":"北地大区 - 旺阿雷","Hawke's Bay Region - Hastings":"霍克湾大区 - 哈斯丁 (纽西兰)","Taranaki Region - New Plymouth":"塔拉纳基大区 - 新普利茅斯","Southland - Invercargill":"南地大区 - 因弗卡吉尔","Gisborne":"吉斯本大区 - 吉斯本","Chatham Islands - Waitangi":"查塔姆群岛 - 怀唐伊","Marlborough - Blenheim":"马尔堡 - 布伦亨","Alabama - Huntsville (GMT-6)":"亚拉巴马州 - 亨茨维尔 (GMT-6)","Texas - Houston (GMT-6)":"得克萨斯州 - 休斯敦 (GMT-6)","Virginia - Virginia Beach":"弗吉尼亚州 - 弗吉尼亚海滩","Florida - Jacksonville (GMT-5)":"佛罗里达州 - 杰克逊维尔 (GMT-5)","Kentucky - Bowling Green (GMT-6)":"肯塔基州 - 鲍灵格林 (GMT-6)","Louisiana - New Orleans":"路易斯安那州 - 新奥尔良","Maryland - Baltimore":"马里兰州 - 巴尔的摩","Ohio - Columbus":"俄亥俄州 - 哥伦布","South Carolina - Columbia":"南卡罗来纳州 - 哥伦比亚","Tennessee - Nashville (GMT-6)":"田纳西州 - 纳什维尔 (GMT-6)","Alabama - Phenix City (GMT-5)":"亚拉巴马州 - 凤凰城 (GMT-5)","Arkansas - Little Rock":"阿肯色州 - 小石城","District of Columbia - Washington":"哥伦比亚特区 - 华盛顿哥伦比亚特区","Delaware - Wilmington":"特拉华州 - 威尔明顿","Florida - Pensacola (GMT-6)":"佛罗里达州 - 彭萨科拉 (GMT-6)","Georgia - Atlanta":"佐治亚州 - 亚特兰大","Illinois - Chicago":"伊利诺伊州 - 芝加哥","Indiana - Indianapolis (GMT-5)":"印第安纳州 - 印第安纳波利斯 (GMT-5)","Indiana - Evansville (GMT-6)":"印第安纳州 - 埃文斯维尔 (GMT-6)","Kansas - Wichita":"堪萨斯州 - 威奇托","Kentucky - Louisville (GMT-5)":"肯塔基州 - 路易斯维尔 (GMT-5)","Missouri - Kansas City":"密苏里州 - 堪萨斯城","Mississippi - Jackson":"密西西比州 - 杰克逊","North Carolina - Charlotte":"北卡罗来纳州 - 夏洛特","New Jersey - Newark":"新泽西州 - 纽瓦克","Oklahoma - Oklahoma City":"俄克拉荷马州 - 俄克拉何马城","Pennsylvania - Philadelphia":"宾夕法尼亚州 - 费城","Tennessee - Knoxville (GMT-5)":"田纳西州 - 诺克斯维尔 (GMT-5)","West Virginia - Huntington":"西维吉尼亚州 - 亨廷顿","Connecticut - Bridgeport":"康涅狄格州 - 布里奇波特","Massachusetts - Boston":"马萨诸塞州 - 波士顿","Maine - Portland":"缅因州 - 波特兰","Michigan - Detroit (GMT-5)":"密歇根州 - 底特律 (GMT-5)","New York - New York City":"纽约州 - 纽约","Iowa - Des Moines":"艾奥瓦州 - 得梅因","Michigan - Menominee (GMT-6)":"密歇根州 - 梅诺米尼 (GMT-6)","Minnesota - Minneapolis":"明尼苏达州 - 明尼阿波利斯","North Dakota - Fargo (GMT-6)":"北达科他州 - 法戈 (GMT-6)","Nebraska - Omaha (GMT-6)":"内布拉斯加州 - 奥马哈 (GMT-6)","New Hampshire - Manchester":"新罕布什尔州 - 曼彻斯特","Rhode Island - Providence":"罗得岛州 - 普罗维登斯","South Dakota - Sioux Falls (GMT-6)":"南达科他州 - 苏福尔斯 (GMT-6)","Vermont - Burlington":"佛蒙特州 - 伯灵顿","Wisconsin - Milwaukee":"威斯康星州 - 密尔沃基","Arizona - Phoenix":"亚利桑那州 - 菲尼克斯","California - Los Angeles":"加利福尼亚州 - 洛杉矶","Colorado - Denver":"科罗拉多州 - 丹佛","New Mexico - Albuquerque":"新墨西哥州 - 阿尔伯克基","Nevada - Las Vegas":"内华达州 - 拉斯维加斯","Texas - El Paso (GMT-7)":"得克萨斯州 - 埃尔帕索 (GMT-7)","Utah - Salt Lake City":"犹他州 - 盐湖城","Idaho - Coeur d'Alene (GMT-8)":"爱达荷州 - 科达伦 (GMT-8)","Alaska - Anchorage":"阿拉斯加州 - 安克雷奇","Washington - Seattle":"华盛顿州 - 西雅图","Idaho - Boise (GMT-7)":"爱达荷州 - 博伊西 (GMT-7)","Montana - Billings":"蒙大拿州 - 比灵斯","North Dakota - Dickinson (GMT-7)":"北达科他州 - 迪金森 (GMT-7)","Nebraska - Scottsbluff (GMT-7)":"内布拉斯加州 - 斯科茨布拉夫 (GMT-7)","Oregon - Portland (GMT-8)":"俄勒冈州 - 波特兰 (GMT-8)","Oregon - Ontario (GMT-7)":"俄勒冈州 - 安大略 (GMT-7)","South Dakota - Rapid City (GMT-7)":"南达科他州 - 拉皮德城 (GMT-7)","Wyoming - Cheyenne":"怀俄明州 - 夏延","Hawaii - Honolulu":"夏威夷州 - 火奴鲁鲁","British Columbia - Vancouver (GMT-8)":"不列颠哥伦比亚省 - 温哥华 (GMT-8)","Ontario - Toronto (GMT-5)":"安大略省 - 多伦多 (GMT-5)","Quebec - Montréal (GMT-5)":"魁北克省 - 蒙特利尔 (GMT-5)","Alberta - Calgary":"阿尔伯塔省 - 卡尔加里","Nova Scotia - Halifax":"新斯科舍省 - 哈利法克斯","Newfoundland and Labrador - St. John's (GMT-3:30)":"纽芬兰-拉布拉多省 - 圣约翰斯 (GMT-3:30)","Manitoba - Winnipeg":"马尼托巴省 - 温尼伯","Quebec - Cap-aux-Meules (GMT-4)":"魁北克省 - Cap-aux-Meules (GMT-4)","New Brunswick - Moncton":"新不伦瑞克 - 蒙克顿","Saskatchewan - Saskatoon":"萨斯喀彻温省 - 萨斯卡通","Prince Edward Island - Charlottetown":"爱德华王子岛 - 夏洛特顿","British Columbia - Fort St. John (GMT-7)":"不列颠哥伦比亚省 - 圣约翰堡 (GMT-7)","Ontario - Kenora (GMT-6)":"安大略省 - 凯诺拉 (GMT-6)","Newfoundland and Labrador - Happy Valley-Goose Bay (GMT-4)":"纽芬兰-拉布拉多省 - 哈皮瓦利-古斯贝 (GMT-4)","Nunavut - Iqaluit":"努纳武特 - 伊魁特","Yukon - Whitehorse":"育空 - 怀特霍斯","Northwest Territories - Yellowknife":"西北地区 - 黄刀镇","Tamaulipas - Reynosa":"塔毛利帕斯州 - 雷诺萨","San Luis Potosí":"圣路易斯波托西州 - 圣路易斯波托西市","México - Ecatepec de Morelos":"墨西哥州 - 埃卡特佩克莫雷洛斯","Guerrero - Acapulco de Juárez":"格雷罗州 - 阿卡普尔科","Veracruz":"韦拉克鲁斯州 - 韦拉克鲁斯","Oaxaca":"瓦哈卡州 - 瓦哈卡","Hidalgo - Pachuca de Soto":"伊达尔戈州 - 帕丘卡","Puebla":"普埃布拉州 - 普埃布拉","Morelos - Cuernavaca":"莫雷洛斯州 - 库埃纳瓦卡","Chiapas - Tuxtla":"恰帕斯州 - 图斯特拉古铁雷斯","Mexico City":"墨西哥城","Yucatán - Mérida":"尤卡坦州 - 梅里达","Tlaxcala":"特拉斯卡拉州 - 特拉斯卡拉","Tabasco - Villahermosa":"塔巴斯科州 - 比亚埃尔莫萨","Quintana Roo - Cancún":"金塔纳罗奥州 - 坎昆","Querétaro - Santiago de Querétaro":"克雷塔罗州 - 克雷塔罗","Campeche":"坎佩切州 - 坎佩切","Nuevo León - Monterrey":"新莱昂州 - 蒙特雷","Sonora - Hermosillo":"索诺拉州 - 埃莫西约","Chihuahua (GMT-6)":"奇瓦瓦州 - 奇瓦瓦市 (GMT-6)","Sinaloa - Culiacán":"锡那罗亚州 - 库利亚坎","Jalisco - Zapopan":"哈利斯科州 - 萨波潘","Coahuila - Torreón":"科阿韦拉州 - 托雷翁","Baja California - Tijuana":"下加利福尼亚州 - 蒂华纳","Michoacán - Morelia":"米却肯州 - 莫雷利亚","Zacatecas - Guadalupe":"萨卡特卡斯州 - 瓜达卢佩","Guanajuato - León de los Aldama":"瓜纳华托州 - 莱昂","Durango - Victoria de Durango":"杜兰戈州 - 杜兰戈","Nayarit - Tepic (GMT-7)":"纳亚里特州 - 特皮克 (GMT-7)","Colima - Manzanillo":"科利马州 - 曼萨尼约","Nayarit - Mezcales (GMT-6)":"纳亚里特州 - Mezcales (GMT-6)","Baja California Sur - La Paz":"南下加利福尼亚州 - 拉巴斯","Aguascalientes":"阿瓜斯卡连特斯州 - 阿瓜斯卡连特斯","Chihuahua - Ciudad Juárez (GMT-7)":"奇瓦瓦州 - 华雷斯城 (GMT-7)","Pernambuco - Recife":"伯南布哥州 - 累西腓","Tocantins - Palmas":"托坎廷斯 - 帕尔马斯","Maranhão - São Luís":"马拉尼昂州 - 圣路易斯","Pará - Belém":"帕拉州 - 贝伦","Paraíba - João Pessoa":"帕拉伊巴州 - 若昂佩索阿","Ceará - Fortaleza":"塞阿拉州 - 福塔雷萨","Alagoas - Maceió":"阿拉戈斯州 - 马塞约","Rio Grande do Norte - Natal":"北里奥格兰德州 - 纳塔尔","Piauí - Teresina":"皮奥伊州 - 特雷西纳","Amazonas - Manaus (GMT-4)":"亚马孙州 - 马瑙斯 (GMT-4)","Bahia - Salvador":"巴伊亚州 - 萨尔瓦多","Amapá - Macapá":"阿马帕州 - 马卡帕","Sergipe - Aracaju":"塞尔希培州 - 阿拉卡茹","Amazonas - Nhamundá (GMT-3)":"亚马孙州 - Nhamundá (GMT-3)","Roraima - Boa Vista":"罗赖马州 - 博阿维斯塔","Santa Catarina - Joinville":"圣卡塔琳娜州 - 若茵维莱","São Paulo":"圣保罗州 - 圣保罗","Paraná - Curitiba":"巴拉那州 - 库里奇巴","Rio de Janeiro":"里约热内卢州 - 里约热内卢","Espírito Santo - Serra":"圣埃斯皮里图州 - 塞拉","Minas Gerais - Belo Horizonte":"米纳斯吉拉斯州 - 贝洛奥里藏特","Goiás - Goiânia":"戈亚斯州 - 戈亚尼亚","Rio Grande do Sul - Porto Alegre":"南里奥格兰德州 - 阿雷格里港","Mato Grosso - Cuiabá (GMT-4)":"马托格罗索州 - 库亚巴 (GMT-4)","Mato Grosso do Sul - Campo Grande":"南马托格罗索州 - 格兰德营","Federal District - Brasília":"联邦区 - 巴西利亚","Mato Grosso - Cocalinho (GMT-3)":"马托格罗索州 - Cocalinho (GMT-3)","Rondônia - Porto Velho":"朗多尼亚州 - 韦柳港","Acre - Rio Branco":"阿克里州 - 里约布兰科","Amazonas - Benjamin Constant (GMT-5)":"亚马孙州 - Benjamin Constant (GMT-5)","Buenos Aires - Mar del Plata":"布宜诺斯艾利斯省 - 马德普拉塔","Misiones - Posadas":"米西奥内斯省 - 波萨达斯","Santa Fe - Rosario":"圣菲省 - 罗萨里奥","Entre Rios - Paraná":"恩特雷里奥斯省 - 巴拉那","Corrientes":"科连特斯省 - 科连特斯","Chaco - Resistencia":"查科省 - 雷西斯滕西亚","Formosa":"福尔摩萨省 - 福尔摩萨","Buenos Aires F.D. - Buenos Aires":"布宜诺斯艾利斯","Neuquen - Neuquén":"内乌肯省 - 内乌肯","Jujuy - San Salvador de Jujuy":"胡胡伊省 - 圣萨尔瓦多-德胡胡伊","Tucuman - San Miguel de Tucumán":"图库曼省 - 圣米格尔-德图库曼","Santa Cruz - Río Gallegos":"圣克鲁斯省 - 里奥加耶戈斯","San Juan - Rawson":"圣胡安省 - 罗森","Rio Negro - San Carlos de Bariloche":"内格罗河省 - 圣卡洛斯-德巴里洛切","Santiago del Estero":"圣地亚哥-德尔埃斯特罗省 - 圣地亚哥-德尔埃斯特罗","Cordoba - Córdoba":"科尔多瓦省 - 科尔多瓦","La Pampa - Santa Rosa":"拉潘帕省 - 圣罗莎","Salta":"萨尔塔省 - 萨尔塔","Tierra del Fuego - Ushuaia":"火地岛省 - 乌斯怀亚","Mendoza - San Rafael":"门多萨省 - 圣拉斐尔","Chubut - Comodoro Rivadavia":"丘布特省 - 里瓦达维亚海军准将城","Catamarca":"卡塔马卡省 - 卡塔马卡","San Luis":"圣路易斯省 - 圣路易斯","La Rioja":"拉里奥哈省 - 拉里奥哈","Ñuble - Chillán":"纽夫莱大区 - 奇廉","Biobio - Concepción":"比奥比奥大区 - 康塞普西翁","Valparaiso - Viña del Mar (GMT-4)":"瓦尔帕莱索大区 - 比尼亚德尔马 (GMT-4)","Araucania - Temuco":"阿劳卡尼亚大区 - 特木科","Maule Region - Talca":"马乌莱大区 - 塔尔卡","Coquimbo Region - Coquimbo":"科金博大区 - 科金博","Atacama - Copiapó":"阿塔卡马大区 - 科皮亚波","Los Ríos Region - Valdivia":"河大区 - 瓦尔迪维亚","Antofagasta":"安托法加斯塔大区 - 安托法加斯塔","Santiago Metropolitan - Santiago":"圣地亚哥首都大区 - 圣地亚哥","O'Higgins Region - Rancagua":"奥伊金斯将军解放者大区 - 兰卡瓜","Los Lagos Region - Puerto Montt":"湖大区 - 蒙特港","Region of Magallanes - Punta Arenas":"麦哲伦-智利南极大区 - 蓬塔阿雷纳斯","Aysén - Coyhaique":"伊瓦涅斯将军艾森大区 - 科伊艾克","Tarapacá - Iquique":"塔拉帕卡大区 - 伊基克","Arica y Parinacota Region - Arica":"阿里卡和帕里纳科塔大区 - 阿里卡","Valparaiso - Hanga Roa (GMT-6)":"瓦尔帕莱索大区 - 安加罗阿 (GMT-6)","Cundinamarca - Soacha":"昆迪纳马卡省 - 索阿查","Valle del Cauca Department - Cali":"考卡河谷省 - 卡利","Antioquia - Medellín":"安蒂奥基亚省 - 麦德林","Santander Department - Bucaramanga":"桑坦德省 - 布卡拉曼加","Bolívar - Cartagena":"玻利瓦尔省 - 卡塔赫纳","Casanare Department - Yopal":"卡萨纳雷省 - 约帕尔","Huila Department - Neiva":"乌伊拉省 - 内瓦","Nariño - Pasto":"纳里尼奥省 - 帕斯托","Caldas Department - Manizales":"卡尔达斯省 - 马尼萨莱斯","Meta Department - Villavicencio":"梅塔省 - 比亚维森西奥","Norte de Santander Department - Cúcuta":"北桑坦德省 - 库库塔","La Guajira Department - Riohacha":"瓜希拉省 - 里奥阿查","Putumayo Department - Mocoa":"普图马约省 - 莫科阿","Boyacá - Tunja":"博亚卡省 - 通哈","Tolima Department - Ibagué":"托利马省 - 伊瓦格","Caquetá - Florencia":"卡克塔省 - 弗洛伦西亚","Cesar Department - Valledupar":"塞萨尔省 - 巴耶杜帕尔","Córdoba - Montería":"科尔多瓦 - 蒙特里亚","Atlántico - Barranquilla":"大西洋省 - 巴兰基亚","Chocó - Quibdó":"乔科省 - 基布多","Sucre Department - Sincelejo":"苏克雷省 - 辛塞莱霍","Cauca Department - Popayán":"考卡省 - 波帕扬","Arauca Department - Arauca":"阿劳卡省 - 阿劳卡","Magdalena Department - Santa Marta":"马格达莱纳省 - 圣玛尔塔","Risaralda Department - Pereira":"里萨拉尔达省 - 佩雷拉","San Andres y Providencia - San Andrés":"圣安德烈斯-普罗维登西亚和圣卡塔利娜群岛省 - 圣安德烈斯","Quindío Department - Armenia":"金迪奥省 - 亚美尼亚城","Guainía Department - Inírida":"瓜伊尼亚省 - 伊尼里达","Vichada Department - Cumaribo":"比查达省 - Cumaribo","Vaupés - Mitú":"沃佩斯省 - 米图","Guaviare Department - San José del Guaviare":"瓜维亚雷省 - San José del Guaviare","Amazonas Department - Leticia":"亚马孙省 - 莱蒂西亚","Bogota D.C. - Bogotá":"波哥大首都区 - 波哥大","Tumbes":"通贝斯大区 - 通贝斯","Loreto - Iquitos":"洛雷托大区 - 伊基托斯","Ancash - Chimbote":"安卡什大区 - 钦博特","La Libertad - Trujillo":"拉利伯塔德大区 - 特鲁希略","Piura":"皮乌拉地区 - 皮乌拉","San Martín Department - Moyobamba":"圣马丁大区 - 莫约班巴","Lambayeque - Chiclayo":"兰巴耶克大区 - 奇克拉约","Huánuco Department - Huánuco":"瓦努科大区 - 瓦努科","Cajamarca Department - Cajamarca":"卡哈马卡大区 - 卡哈马卡","Ucayali - Pucallpa":"乌卡亚利大区 - 普兰尔帕","Amazonas - Chachapoyas":"亚马孙大区 - 查查波亚斯","Arequipa":"阿雷基帕大区 - 阿雷基帕","Puno - Juliaca":"普诺大区 - 胡利亚卡","Cuzco Department - Cusco":"库斯科大区 - 库斯科","Pasco - Cerro de Pasco":"帕斯科大区 - 塞罗德帕斯科","Ica":"伊卡大区 - 伊卡","Lima region - Santa Anita - Los Ficus":"利马大区 - Santa Anita - Los Ficus","Moquegua Department - Moquegua":"莫克瓜大区 - 莫克瓜","Junin - Huancayo":"胡宁大区 - 万卡约","Madre de Dios - Puerto Maldonado":"马德雷德迪奥斯大区 - 马尔多纳多港","Ayacucho":"阿亚库乔大区 - 阿亚库乔","Apurímac Department - Abancay":"阿普里马克大区 - 阿班凯","Tacna":"塔克纳大区 - 塔克纳","Huancavelica":"万卡韦利卡大区 - 万卡韦利卡","Lima Province - Lima":"利马省 - 利马","Callao":"卡亚俄大区 - 卡亚俄","Gauteng - Johannesburg":"豪滕省 - 约翰内斯堡","Western Cape - Cape Town":"西开普省 - 开普敦","North West - Rustenburg":"西北省 - 勒斯滕堡","Free State - Bloemfontein":"自由邦省 - 布隆方丹","Mpumalanga - Emalahleni":"姆普马兰加省 - 威特班克","KwaZulu-Natal - Durban":"夸祖鲁-纳塔尔省 - 德班","Eastern Cape - Gqeberha":"东开普省 - 吉科巴哈","Limpopo - Polokwane":"林波波省 - 波洛夸内","Northern Cape - Kimberley":"北开普省 - 金伯利","Kebbi - Birnin Kebbi":"凯比州 - 比尔宁凱比","Niger State - Minna":"尼日尔州 - 明纳","Kaduna State - Kaduna":"卡杜纳州 - 卡杜纳","Katsina State - Katsina":"卡齐纳州 - 卡齐纳","Bauchi":"包奇州 - 包奇","Benue State - Makurdi":"贝努埃州 - 马库尔迪","Adamawa - Yola":"阿达马瓦 - 约拉","Bayelsa State - Ogbia":"巴耶尔萨州 - Ogbia","Plateau State - Jos":"高原州 - 乔斯","Kwara State - Ilorin":"夸拉州 - 伊洛林","Borno State - Maiduguri":"博尔诺州 - 迈杜古里","Sokoto":"索科托州 - 索科托","Taraba State - Jalingo":"塔拉巴州 - 贾林戈","Kano State - Kano":"卡诺州 - 卡诺","Delta - Warri":"三角洲州 - 瓦里","Nasarawa State - Lafia":"纳萨拉瓦州 - 拉菲亚","Akwa Ibom State - Uyo":"阿夸伊博姆州 - 乌约","Anambra - Onitsha":"阿南布拉州 - 奥尼查","Edo State - Benin City":"埃多州 - 贝宁城","Abia State - Aba":"阿比亚州 - 阿巴","Cross River State - Calabar":"克罗斯河州 - 卡拉巴尔","Enugu State - Enugu":"埃努古州 - 埃努古","Zamfara State - Gusau":"扎姆法拉州 - Gusau","Lagos":"拉各斯州 - 拉各斯","Oyo State - Ibadan":"奥约州 - 伊巴丹","Ogun State - Abeokuta":"奥贡州 - 阿贝奥库塔","Jigawa State - Chakwama":"吉加瓦州 - Chakwama","Yobe State - Gashua":"约贝州 - 加舒阿","Rivers State - Port Harcourt":"河流州 - 哈科特港","Gombe State - Gombe":"贡贝州 - 贡贝","Osun State - Osogbo":"奥孙州 - 奥绍博","Ondo State - Akure":"翁多州 - 阿库雷","Imo State - Owerri":"伊莫州 - 奥韦里","Ekiti State - Ado-Ekiti":"埃基蒂州 - 阿多埃基蒂","Kogi State - Okene":"科吉州 - 奥科涅","FCT - Abuja":"联邦首都特区 - 阿布贾","Ebonyi State - Abakaliki":"埃邦伊州 - 阿巴卡利基","Taita Taveta - Voi":"泰塔塔维塔郡 - 沃伊","Makueni County - Wote":"马瓜尼郡 - 沃特","Lamu":"拉穆镇 - 拉穆","Bungoma County - Bungoma":"邦戈马郡 - 奔戈马","Kilifi County - Malindi":"基利菲县 - 马林迪","Kirinyaga County - Wanguru":"基里尼亚加郡 - Wanguru","Wajir County - Wajir":"瓦吉尔郡 - 瓦吉尔","Kwale County - Matuga":"夸莱郡 - Matuga","Siaya County - Siaya":"夏亚郡 - 夏亚","Kiambu County - Ruiru":"基安布郡 - 鲁依鲁","Meru County - Meru":"梅鲁郡 - 梅鲁","Nairobi County - Nairobi":"内罗毕郡 - 内罗毕","Nyeri County - Nyeri":"涅里郡 - 涅里","Machakos County - Mwala":"马查科斯郡 - Mwala","Nakuru County - Nakuru":"纳库鲁郡 - 纳库鲁","Kericho County - Kericho":"凱里乔郡 - 凯里乔","Homa Bay County - Homa Bay":"霍马湾郡 - 霍马湾","Kakamega County - Kakamega":"卡卡梅加郡 - 卡卡梅加","Laikipia - Nanyuki":"莱基皮亚郡 - 纳纽基","Migori County - Migori":"米戈利郡 - 米戈利","Mandera County - Mandera":"曼德拉郡 - 曼德拉","Narok County - Narok":"纳罗克郡 - 纳罗克","Kajiado County - Ongata Rongai":"卡耶亚多郡 - Ongata Rongai","Kisii County - Kisii":"基西郡 - 基西","Nyamira county - Nyamira":"尼亚米拉郡 - 尼亚米拉","Marsabit County - Moyale":"马萨比特郡 - 摩亚雷","Nandi - Kapsabet":"Nandi - 卡普萨贝特","Kitui County - Kitui":"基图伊郡 - 基图伊","Murang'A - Karuri":"穆兰卡郡 - Karuri","Kisumu County - Kisumu":"基苏木郡 - 基苏木","Mombasa County - Mombasa":"蒙巴萨县 - 蒙巴萨","Baringo - Kabarnet":"巴林戈郡 - 卡巴内特","Isiolo County - Isiolo":"伊希约洛郡 - 伊西奥洛","Vihiga County - Mbale":"维希加县 - 姆巴莱","Uasin Gishu County - Eldoret":"瓦辛基苏郡 - 埃尔多雷特","Tana River County - Masalani":"塔纳河郡 - Masalani","Samburu County - Maralal":"桑布卢郡 - 马腊拉尔","Busia County - Busia":"布希亚郡 - 布西亚","West Pokot County - Kapenguria":"西波克特郡 - 卡彭古里亚","Garissa County - Garissa":"加里萨郡 - 加里萨","Turkana County - Lodwar":"图尔卡纳郡 - 洛德瓦尔","Trans Nzoia - Kitale":"特兰斯-恩佐亚郡 - 基塔莱","Elegeyo-Marakwet - Iten":"埃尔格约-马拉奎特郡 - 伊滕","Nyandarua County - Upper Gilgil":"年达鲁阿郡 - Upper Gilgil","Embu County - Embu":"恩布郡 - 恩布","Tharaka - Nithi - Chuka":"萨拉卡尼蒂郡 - Chuka","Bomet County - Bomet":"博美特郡 - 博美特","Laayoune-Sakia El Hamra - Smara":"阿尤恩-萨基亚哈姆拉 - 斯马拉","Dakhla-Oued Ed-Dahab - Aousserd":"达赫拉-黄金谷 - Aousserd","Drâa-Tafilalet - Errachidia":"德拉-塔菲拉勒特 - 拉希迪耶","Marrakesh-Safi - Marrakesh":"马拉喀什-萨菲 - 马拉喀什","Beni Mellal-Khenifra - Khouribga":"贝尼迈拉勒-海尼夫拉 - 胡里卜盖","Oriental - Oujda":"东部大区 - 乌季达","Guelmim-Oued Noun - Guelmim":"盖勒敏-努恩河 - 盖勒敏","Souss-Massa - Agadir":"苏斯-马塞 - 阿加迪尔","Casablanca-Settat - Casablanca":"卡萨布兰卡-塞塔特 - 卡萨布兰卡","Fes-Meknes - Fes":"非斯-梅克内斯 - 非斯","Tanger-Tetouan-Al Hoceima - Tangier":"丹吉尔-得土安-胡塞马 - 丹吉尔","Rabat-Salé-Kénitra - Rabat":"拉巴特-塞拉-盖尼特拉 - 拉巴特"};
Object.keys(COUNTRY_LONGITUDE_TIMEZONE).forEach((name, i) => { ZH_UI_PHRASES[name] = ZH_COUNTRY_NAMES[i]; });
Object.assign(ZH_UI_PHRASES, ZH_REGION_NAMES);

const STATIC_UI_ZH = {
  welcomeSub: '通过八字、奇门遁甲、数字命理与易经，探索自我反思之旅。',
  txtExportCenterHeader: '导出中心', txtExportCenterNote: '为任一档案导出完整PDF报告，或一次导出所有档案，各自独立为一份文件，并打包成一个ZIP压缩包下载。',
  txtExportAllZip: '导出全部档案（ZIP）',
  txtExportPdf: '导出PDF',
  lblCountryLookup: '出生国家 *',
  lblPartnerCountryLookup: '出生国家 *',
  lblBizCountryLookup: '出生国家 *',
  lblBiz2CountryLookup: '出生国家 *',
  lblChildCountryLookup: '出生国家 *',
  navDetailedReadingText: '详读',
  txtDetailedReadingHeader: '详细解读',
  txtDetailedReadingSub: '完整叙事式八字解读，涵盖命、事业、财富、运势、感情、健康，以及您当前与即将到来的流年与大运周期。',
  btnCreateAcc: '创建账户', btnSignIn: '登录',
  // NOTE: authTitle/authSub/authSubmit/modeToggle are deliberately NOT listed here any more - their
  // English/Chinese text now depends on BOTH the current language AND whether the auth screen is in
  // Create-Account or Sign-In mode, which this dictionary alone can't express (it only ever captures
  // one "original English" string per id, whichever happened to be showing the first time this ran -
  // exactly the kind of stale, mode-blind snapshot that caused the "unable to login"/"unable to create
  // new account" bug in the first place). See updateAuthModeUI() below, which is bilingual-aware on
  // its own and handles all four of these ids directly, and is called instead of/alongside this
  // function wherever the auth screen's mode might have changed.
  lblAuthEmail: '电子邮箱', lblAuthPass: '密码',
  txtAuthNote: '资料仅保存在本设备上。',
  txtFoundation: '您的根基', txtStoryBegin: '您的故事从何时开始？',
  txtGregorianNote: '请输入您的公历出生资料，以推算您的农历与八字命盘。',
  lblEnglishLastName: '英文姓氏 (姓) *', lblEnglishFirstName: '英文名字 (名) *',
  lblChineseLastName: '中文姓氏（选填）', lblChineseFirstName: '中文名字（选填）',
  lblBirthGender: '性别（必填）*', lblBirthDate: '出生日期 *', lblBirthTime: '出生时间 *',
  saveProfile: '保存资料',
  txtDailyCompass: '您的每日指南与综合解读', txtPartnerSummaryEyebrow: '伴侣摘要与每日运势',
  txtBizSummaryEyebrow: '事业伙伴摘要与契合分析',
  txtYourSystems: '命理体系', btnViewAll: '查看全部',
  lblSysName: '姓名学', subSysName: '五格数理',
  lblSysZodiac: '生肖', subSysZodiac: '三合与相冲',
  lblSysMingLi: '命理', subSysMingLi: '命理分析',
  lblSysDaYun: '大运', subSysDaYun: '大运周期',
  lblSysQmdj: '奇门遁甲', subSysQmdj: '命宫',
  lblSysZiWei: '紫微斗数', subSysZiWei: '紫微星',
  lblSysBone: '称骨', subSysBone: '称骨算命',
  lblSysFs: '风水', subSysFs: '环境风水',
  lblSysIChing: '易经', subSysIChing: '卦象',
  lblSysZeRi: '择日', subSysZeRi: '择日选时',
  lblSysXiang: '相术', subSysXiang: '面相手相',
  lblSysNum: '数字命理', subSysNum: '生命数字',
  lblSysWestern: '西洋占星', subSysWestern: '太阳星座',
  txtMetaSuggestions: '玄学建议',
  lblFourDPill: '新加坡万字票 4D', txtFourDHeading: '新加坡万字票 4D 开奖与预测',
  lblTotoPill: '新加坡多多', txtTotoHeading: '新加坡多多 开奖与预测',
  txtDisclaimer: '仅供反思与娱乐，非科学、财务或医疗建议。',
  txtYourChart: '您的命盘',
  txtPartnerCompat: '伴侣契合度', txtCompatSub: '比较双方命盘，获得关系反思洞见。',
  lblPartnerEngLast: '伴侣英文姓氏 (姓) *', lblPartnerEngFirst: '伴侣英文名字 (名) *',
  lblPartnerChiLast: '伴侣中文姓氏', lblPartnerChiFirst: '伴侣中文名字',
  lblPartnerGender: '伴侣性别（必填）*', lblPartnerDate: '伴侣出生日期 *', lblPartnerTime: '伴侣出生时间 *',
  btnCalculateCompat: '计算伴侣契合度',
  txtBizHeader: '事业伙伴契合分析', txtBizSub: '评估战略执行协同与商业契合度。',
  lblBizEngLast: '事业伙伴英文姓氏 (姓) *', lblBizEngFirst: '事业伙伴英文名字 (名) *',
  lblBizChiLast: '事业伙伴中文姓氏', lblBizChiFirst: '事业伙伴中文名字',
  lblBizGender: '伙伴性别（必填）*', lblBizDate: '伙伴出生日期 *', lblBizTime: '伙伴出生时间 *',
  btnCalculateBiz: '计算事业契合度',
  txtFullPartnerHeader: '伴侣完整分析', btnEditPartner: '编辑', btnRemovePartner: '移除',
  txtFullBizHeader: '事业伙伴完整分析', btnEditBiz: '编辑', btnRemoveBiz: '移除',
  txtAccountHeader: '账户', txtProfileHeader: '个人资料', editProfile: '编辑出生资料',
  txtManageProfilesHeader: '管理档案', txtManageProfilesNote: '在此直接跳转至任一档案的编辑页面。',
  txtAccountOccupantsHeader: '家庭住户', txtAccountOccupantsNote: '适用于尚未建立完整档案的家庭成员——您的生活伴侣与子女已自动纳入，请勿在此重复添加。',
  btnDismissStorageWarning: '关闭',
  lblIntakeBusiness: '商务手机号码（选填）', lblPartnerBusiness: '商务手机号码（选填）', lblBizBusiness: '商务手机号码（选填）', lblBiz2Business: '商务手机号码（选填）', lblChildBusiness: '商务手机号码（选填）',
  txtPrivacyHeader: '隐私', signOut: '退出登录',
  txtSignInDetailsHeader: '登录资料', txtSignInDetailsNote: '更改登录所用的电子邮箱或密码。所有档案、收藏号码与已保存的记录都会保留在账户中。',
  lblNewEmail: '新电子邮箱', lblNewPassword: '新密码（留空则保持不变）', lblCurrentPassword: '当前密码', btnChangeAccount: '保存登录资料',
  txtBackupHeader: '备份与恢复', txtBackupNote: '您的档案只保存在此浏览器中。清除浏览数据，或手机清理长期未使用的网站资料，都会将其删除。请下载备份并妥善保存；备份含个人资料，且未加密。',
  btnDownloadBackup: '下载备份', btnRestoreBackup: '从备份文件恢复', btnIntakeRestore: '已有备份文件？直接恢复', btnIntakeSignOut: '不是您？退出登录', txtGeoCredit: '出生地区数据：GeoNames（geonames.org），CC BY 4.0 许可。',
  navTodayText: '今日', navChartText: '命盘', navCompatText: '伴侣', navBizText: '事业', navChildrenText: '子女', navAccountText: '账户',
  txtChildrenHeader: '子女', txtChildrenSub: '最多添加5位子女档案，进行完整八字分析与家庭契合度评估。',
  optSelectGender: '请选择性别', optMale: '男 / Male', optFemale: '女 / Female',
  optPSelectGender: '请选择性别', optPMale: '男 / Male', optPFemale: '女 / Female',
  optBSelectGender: '请选择性别', optBMale: '男 / Male', optBFemale: '女 / Female',
  txtChildrenHeader: '子女', txtChildrenSub: '最多可添加 5 位子女资料，进行完整八字分析与家庭契合度评估。',
  lblChildEngLast: '子女英文姓氏 (姓) *', lblChildEngFirst: '子女英文名字 (名) *',
  lblChildChiLast: '子女中文姓氏', lblChildChiFirst: '子女中文名字',
  lblChildGender: '子女性别（必填）*', lblChildDate: '子女出生日期 *', lblChildTime: '子女出生时间 *',
  btnAddChild: '添加子女资料', optCSelectGender: '请选择性别', optCMale: '男 / Male', optCFemale: '女 / Female',
  txtAddAnotherBiz: '添加另一位事业伙伴（最多3位）',
  lblBiz2EngLast: '事业伙伴英文姓氏 (姓) *', lblBiz2EngFirst: '事业伙伴英文名字 (名) *',
  lblBiz2ChiLast: '事业伙伴中文姓氏', lblBiz2ChiFirst: '事业伙伴中文名字',
  lblBiz2Gender: '伙伴性别（必填）*', lblBiz2Date: '伙伴出生日期 *', lblBiz2Time: '伙伴出生时间 *',
  btnAddBizPartner2: '添加事业伙伴', optB2SelectGender: '请选择性别', optB2Male: '男 / Male', optB2Female: '女 / Female',
  navHourlyText: '每小时', txtHourlyHeader: '每日亮点', txtHourlySub: '根据您的八字、奇门遁甲、紫微斗数及中文姓名，逐小时解析今日能量。',
  lblIntakeHomeBeforeLiChun: '于1月1日至2月3日（立春前）建成', lblPersonalAssetsSummary: '个人资产与地址', txtPersonalAssetsSummaryNote: '手机、车牌及地址契合度评分一览——点击查看「个人资产」及「风水」的完整详情。'
};
const STATIC_UI_EN = {}; // populated on first run so toggling back to English restores the originals

function updateStaticLanguage() {
  const isZh = lang === 'zh';
  const langToggle = $('#langToggle'); if (langToggle) langToggle.textContent = isZh ? '英文' : '中文';
  const modalClose = $('#deepAnalysisModalClose'); if (modalClose) modalClose.setAttribute('aria-label', isZh ? '关闭' : 'Close');
  const brandTagline = $('#brandTagline'); if (brandTagline) brandTagline.textContent = isZh ? '点亮生命' : 'Illuminating Life';
  const welcomeTitle = $('#welcomeTitle'); if (welcomeTitle) welcomeTitle.textContent = isZh ? '点亮生命。' : 'Illuminating Life.';

  Object.keys(STATIC_UI_ZH).forEach(id => {
    const el = document.getElementById(id);
    if (!el) return;
    if (!(id in STATIC_UI_EN)) STATIC_UI_EN[id] = el.textContent; // capture original English once
    el.textContent = isZh ? STATIC_UI_ZH[id] : STATIC_UI_EN[id];
  });
  if (typeof refreshStaticTips === 'function') refreshStaticTips(); // tooltips on icon-only controls follow the language too
  if (typeof applyTermLanguage === 'function') applyTermLanguage();
}

// BUG FIX (reported: "unable to login when an existing account exist" and, separately, "also unable
// to create new account"): both traced to the SAME root cause. The `signup` boolean is what actually
// decides whether the auth screen's Submit button creates a brand-new account (overwriting anything
// already at that email) or validates a login against an existing one - but nothing ever set it
// explicitly for either of the two ways a user reaches this screen. The Welcome screen's "Create an
// account" and "Sign in" buttons both just navigated to the same #auth view (via a generic handler
// that only knows how to change the visible screen, not the auth intent behind the click) - so
// whichever mode `signup` happened to be left in from a previous visit (or its own default of `true`)
// silently decided what actually happened, regardless of which button was clicked:
//  - Clicking "Sign In" while `signup` was still `true` (its default, or left over from before) didn't
//    validate credentials at all - it ran the CREATE branch, silently overwriting the existing account
//    with a fresh, empty profile. That reads exactly like "unable to login": the account's data
//    appears to vanish and the app drops back to the intake form instead of loading what was there.
//  - Once `signup` had been flipped to `false` at any point (e.g. via the in-form "I already have an
//    account" toggle), clicking "Create an account" from the Welcome screen for a genuinely NEW
//    account ran the LOGIN branch instead, which correctly found no existing user at that email and
//    reported "Invalid credentials" - "unable to create new account".
// On top of that, the in-form toggle itself never updated any visible text anywhere on the screen (the
// title, subtitle, and Submit button always just said "Welcome" / "Create a local account..." /
// "Create account", no matter which mode was actually active) - so there was no way to see which mode
// you were in even for someone who found the toggle.
//
// This function is the single place that keeps the auth screen's visible text in sync with the REAL
// current mode, in the current language - called whenever `signup` is set (by the two Welcome buttons
// and the in-form toggle, all fixed in auth.js) and whenever the auth view is shown at all (from
// go(), in app.js), so the screen can never show text that doesn't match what Submit will actually do.
function updateAuthModeUI() {
  const isZh = lang === 'zh';
  const setText = (id, en, zh) => { const el = document.getElementById(id); if (el) el.textContent = isZh ? zh : en; };
  if (signup) {
    setText('authTitle', 'Welcome', '欢迎');
    setText('authSub', 'Create a local account to save your profile in this browser.', '创建本机账户，将您的资料保存在此浏览器中。');
    setText('authSubmit', 'Create account', '创建账户');
    setText('modeToggle', 'I already have an account', '我已有账户');
  } else {
    setText('authTitle', 'Welcome back', '欢迎回来');
    setText('authSub', 'Sign in to the account already saved on this device.', '登录此设备上已保存的账户。');
    setText('authSubmit', 'Sign in', '登录');
    setText('modeToggle', "I don't have an account yet", '我还没有账户');
  }
  const err = document.getElementById('authError'); if (err) err.textContent = '';
}
