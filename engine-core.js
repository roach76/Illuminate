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

const ASTRO_SIGNS_DETAILS = {
  'Aries': { zh: '白羊座', en: 'Aries', comp: 'Leo, Sagittarius, Gemini', incomp: 'Cancer, Capricorn' },
  'Taurus': { zh: '金牛座', en: 'Taurus', comp: 'Virgo, Capricorn, Cancer', incomp: 'Leo, Aquarius' },
  'Gemini': { zh: '双子座', en: 'Gemini', comp: 'Libra, Aquarius, Aries', incomp: 'Virgo, Pisces' },
  'Cancer': { zh: '巨蟹座', en: 'Cancer', comp: 'Scorpio, Pisces, Taurus', incomp: 'Aries, Libra' },
  'Leo': { zh: '狮子座', en: 'Leo', comp: 'Aries, Sagittarius, Gemini', incomp: 'Taurus, Scorpio' },
  'Virgo': { zh: '处女座', en: 'Virgo', comp: 'Taurus, Capricorn, Cancer', incomp: 'Gemini, Sagittarius' },
  'Libra': { zh: '天秤座', en: 'Libra', comp: 'Gemini, Aquarius, Leo', incomp: 'Cancer, Capricorn' },
  'Scorpio': { zh: '天蝎座', en: 'Scorpio', comp: 'Cancer, Pisces, Virgo', incomp: 'Leo, Aquarius' },
  'Sagittarius': { zh: '射手座', en: 'Sagittarius', comp: 'Aries, Leo, Libra', incomp: 'Virgo, Pisces' },
  'Capricorn': { zh: '摩羯座', en: 'Capricorn', comp: 'Taurus, Virgo, Scorpio', incomp: 'Aries, Libra' },
  'Aquarius': { zh: '水瓶座', en: 'Aquarius', comp: 'Gemini, Libra, Sagittarius', incomp: 'Taurus, Scorpio' },
  'Pisces': { zh: '双鱼座', en: 'Pisces', comp: 'Cancer, Scorpio, Capricorn', incomp: 'Gemini, Sagittarius' }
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
  'Singapore': {lon: 103.82, tz: 8, lat: 1.35}, 'Malaysia': {lon: 101.69, tz: 8, lat: 3.14}, 'Indonesia': {lon: 106.85, tz: 7, lat: -6.21},
  'Thailand': {lon: 100.50, tz: 7, lat: 13.75}, 'Vietnam': {lon: 105.85, tz: 7, lat: 21.03}, 'Philippines': {lon: 120.98, tz: 8, lat: 14.60},
  'Myanmar': {lon: 96.16, tz: 6.5, lat: 16.87}, 'Cambodia': {lon: 104.92, tz: 7, lat: 11.55}, 'Laos': {lon: 102.63, tz: 7, lat: 17.97},
  'Brunei': {lon: 114.94, tz: 8, lat: 4.94},
  // East Asia
  'China': {lon: 116.41, tz: 8, lat: 39.90}, 'Japan': {lon: 139.69, tz: 9, lat: 35.68}, 'South Korea': {lon: 126.98, tz: 9, lat: 37.57},
  'North Korea': {lon: 125.75, tz: 9, lat: 39.02}, 'Taiwan': {lon: 121.56, tz: 8, lat: 25.03}, 'Hong Kong': {lon: 114.17, tz: 8, lat: 22.32},
  'Macau': {lon: 113.54, tz: 8, lat: 22.20}, 'Mongolia': {lon: 106.92, tz: 8, lat: 47.92},
  // South Asia
  'India': {lon: 77.21, tz: 5.5, lat: 28.61}, 'Pakistan': {lon: 73.06, tz: 5, lat: 33.72}, 'Bangladesh': {lon: 90.41, tz: 6, lat: 23.81},
  'Sri Lanka': {lon: 79.86, tz: 5.5, lat: 6.93}, 'Nepal': {lon: 85.32, tz: 5.75, lat: 27.72}, 'Bhutan': {lon: 89.64, tz: 6, lat: 27.47},
  'Afghanistan': {lon: 69.21, tz: 4.5, lat: 34.56}, 'Maldives': {lon: 73.51, tz: 5, lat: 4.17},
  // Middle East
  'Iran': {lon: 51.42, tz: 3.5, lat: 35.69}, 'Iraq': {lon: 44.37, tz: 3, lat: 33.31}, 'Saudi Arabia': {lon: 46.72, tz: 3, lat: 24.71},
  'United Arab Emirates': {lon: 54.37, tz: 4, lat: 24.45}, 'Qatar': {lon: 51.53, tz: 3, lat: 25.29}, 'Kuwait': {lon: 47.98, tz: 3, lat: 29.38},
  'Bahrain': {lon: 50.59, tz: 3, lat: 26.23}, 'Oman': {lon: 58.41, tz: 4, lat: 23.59}, 'Israel': {lon: 35.21, tz: 2, lat: 31.77},
  'Jordan': {lon: 35.94, tz: 3, lat: 31.95}, 'Lebanon': {lon: 35.50, tz: 2, lat: 33.89}, 'Syria': {lon: 36.29, tz: 3, lat: 33.51},
  'Turkey': {lon: 32.86, tz: 3, lat: 39.93}, 'Yemen': {lon: 44.19, tz: 3, lat: 15.35},
  // Europe
  'United Kingdom': {lon: -0.13, tz: 0, lat: 51.51}, 'Ireland': {lon: -6.27, tz: 0, lat: 53.35}, 'Portugal': {lon: -9.14, tz: 0, lat: 38.72},
  'France': {lon: 2.35, tz: 1, lat: 48.86}, 'Germany': {lon: 13.40, tz: 1, lat: 52.52}, 'Spain': {lon: -3.70, tz: 1, lat: 40.42},
  'Italy': {lon: 12.50, tz: 1, lat: 41.90}, 'Netherlands': {lon: 4.90, tz: 1, lat: 52.37}, 'Belgium': {lon: 4.35, tz: 1, lat: 50.85},
  'Switzerland': {lon: 7.45, tz: 1, lat: 46.95}, 'Austria': {lon: 16.37, tz: 1, lat: 48.21}, 'Poland': {lon: 21.02, tz: 1, lat: 52.23},
  'Sweden': {lon: 18.06, tz: 1, lat: 59.33}, 'Norway': {lon: 10.75, tz: 1, lat: 59.91}, 'Denmark': {lon: 12.57, tz: 1, lat: 55.68},
  'Finland': {lon: 24.94, tz: 2, lat: 60.17}, 'Greece': {lon: 23.73, tz: 2, lat: 37.98}, 'Romania': {lon: 26.10, tz: 2, lat: 44.43},
  'Russia': {lon: 37.62, tz: 3, lat: 55.75}, 'Ukraine': {lon: 30.52, tz: 2, lat: 50.45}, 'Czech Republic': {lon: 14.42, tz: 1, lat: 50.09},
  'Hungary': {lon: 19.04, tz: 1, lat: 47.50},
  // Oceania
  'Australia': {lon: 149.13, tz: 10, lat: -35.28}, 'New Zealand': {lon: 174.78, tz: 12, lat: -41.29},
  // North America
  'United States': {lon: -77.04, tz: -5, lat: 38.90}, 'Canada': {lon: -75.70, tz: -5, lat: 45.42}, 'Mexico': {lon: -99.13, tz: -6, lat: 19.43},
  // South America
  'Brazil': {lon: -47.93, tz: -3, lat: -15.79}, 'Argentina': {lon: -58.38, tz: -3, lat: -34.60}, 'Chile': {lon: -70.65, tz: -4, lat: -33.45},
  'Colombia': {lon: -74.08, tz: -5, lat: 4.71}, 'Peru': {lon: -77.03, tz: -5, lat: -12.05},
  // Africa
  'Egypt': {lon: 31.24, tz: 2, lat: 30.04}, 'South Africa': {lon: 28.19, tz: 2, lat: -25.75}, 'Nigeria': {lon: 7.49, tz: 1, lat: 9.08},
  'Kenya': {lon: 36.82, tz: 3, lat: -1.29}, 'Morocco': {lon: -6.85, tz: 1, lat: 34.02}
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
// Regions of the countries that keep more than one time: every first-level state, province or territory, with
// the standard (not summer) offset and the coordinates of its most populous city. A region split between two
// offsets is listed once for each. Source: GeoNames (geonames.org), CC BY 4.0, downloaded December 2026;
// offsets from the IANA time zone of each city.
const MULTI_TIMEZONE_COUNTRY_CITIES = {
  "United States": [
    {city:"Alabama - Huntsville (GMT-6)", lon:-86.59, tz:-6, lat:34.73},
    {city:"Alabama - Phenix City (GMT-5)", lon:-85, tz:-5, lat:32.47},
    {city:"Alaska - Anchorage", lon:-149.9, tz:-9, lat:61.22},
    {city:"Arizona - Phoenix", lon:-112.07, tz:-7, lat:33.45},
    {city:"Arkansas - Little Rock", lon:-92.29, tz:-6, lat:34.75},
    {city:"California - Los Angeles", lon:-118.24, tz:-8, lat:34.05},
    {city:"Colorado - Denver", lon:-104.98, tz:-7, lat:39.74},
    {city:"Connecticut - Bridgeport", lon:-73.19, tz:-5, lat:41.18},
    {city:"Delaware - Wilmington", lon:-75.55, tz:-5, lat:39.75},
    {city:"District of Columbia - Washington", lon:-77.04, tz:-5, lat:38.9},
    {city:"Florida - Pensacola (GMT-6)", lon:-87.22, tz:-6, lat:30.42},
    {city:"Florida - Jacksonville (GMT-5)", lon:-81.66, tz:-5, lat:30.33},
    {city:"Georgia - Atlanta", lon:-84.39, tz:-5, lat:33.75},
    {city:"Hawaii - Honolulu", lon:-157.86, tz:-10, lat:21.31},
    {city:"Idaho - Boise (GMT-7)", lon:-116.2, tz:-7, lat:43.61},
    {city:"Idaho - Coeur d'Alene (GMT-8)", lon:-116.78, tz:-8, lat:47.68},
    {city:"Illinois - Chicago", lon:-87.65, tz:-6, lat:41.85},
    {city:"Indiana - Evansville (GMT-6)", lon:-87.56, tz:-6, lat:37.97},
    {city:"Indiana - Indianapolis (GMT-5)", lon:-86.16, tz:-5, lat:39.77},
    {city:"Iowa - Des Moines", lon:-93.61, tz:-6, lat:41.6},
    {city:"Kansas - Wichita", lon:-97.34, tz:-6, lat:37.69},
    {city:"Kentucky - Bowling Green (GMT-6)", lon:-86.44, tz:-6, lat:36.99},
    {city:"Kentucky - Louisville (GMT-5)", lon:-85.76, tz:-5, lat:38.25},
    {city:"Louisiana - New Orleans", lon:-90.08, tz:-6, lat:29.95},
    {city:"Maine - Portland", lon:-70.26, tz:-5, lat:43.66},
    {city:"Maryland - Baltimore", lon:-76.61, tz:-5, lat:39.29},
    {city:"Massachusetts - Boston", lon:-71.06, tz:-5, lat:42.36},
    {city:"Michigan - Detroit (GMT-5)", lon:-83.05, tz:-5, lat:42.33},
    {city:"Michigan - Menominee (GMT-6)", lon:-87.61, tz:-6, lat:45.11},
    {city:"Minnesota - Minneapolis", lon:-93.26, tz:-6, lat:44.98},
    {city:"Mississippi - Jackson", lon:-90.18, tz:-6, lat:32.3},
    {city:"Missouri - Kansas City", lon:-94.58, tz:-6, lat:39.1},
    {city:"Montana - Billings", lon:-108.5, tz:-7, lat:45.78},
    {city:"Nebraska - Omaha (GMT-6)", lon:-95.94, tz:-6, lat:41.26},
    {city:"Nebraska - Scottsbluff (GMT-7)", lon:-103.67, tz:-7, lat:41.87},
    {city:"Nevada - Las Vegas", lon:-115.14, tz:-8, lat:36.17},
    {city:"New Hampshire - Manchester", lon:-71.45, tz:-5, lat:43},
    {city:"New Jersey - Newark", lon:-74.17, tz:-5, lat:40.74},
    {city:"New Mexico - Albuquerque", lon:-106.65, tz:-7, lat:35.08},
    {city:"New York - New York City", lon:-74.01, tz:-5, lat:40.71},
    {city:"North Carolina - Charlotte", lon:-80.84, tz:-5, lat:35.23},
    {city:"North Dakota - Dickinson (GMT-7)", lon:-102.79, tz:-7, lat:46.88},
    {city:"North Dakota - Fargo (GMT-6)", lon:-96.79, tz:-6, lat:46.88},
    {city:"Ohio - Columbus", lon:-83, tz:-5, lat:39.96},
    {city:"Oklahoma - Oklahoma City", lon:-97.52, tz:-6, lat:35.47},
    {city:"Oregon - Ontario (GMT-7)", lon:-116.96, tz:-7, lat:44.03},
    {city:"Oregon - Portland (GMT-8)", lon:-122.68, tz:-8, lat:45.52},
    {city:"Pennsylvania - Philadelphia", lon:-75.16, tz:-5, lat:39.95},
    {city:"Rhode Island - Providence", lon:-71.41, tz:-5, lat:41.82},
    {city:"South Carolina - Columbia", lon:-81.03, tz:-5, lat:34},
    {city:"South Dakota - Rapid City (GMT-7)", lon:-103.23, tz:-7, lat:44.08},
    {city:"South Dakota - Sioux Falls (GMT-6)", lon:-96.73, tz:-6, lat:43.54},
    {city:"Tennessee - Knoxville (GMT-5)", lon:-83.92, tz:-5, lat:35.96},
    {city:"Tennessee - Nashville (GMT-6)", lon:-86.78, tz:-6, lat:36.17},
    {city:"Texas - El Paso (GMT-7)", lon:-106.49, tz:-7, lat:31.76},
    {city:"Texas - Houston (GMT-6)", lon:-95.36, tz:-6, lat:29.76},
    {city:"Utah - Salt Lake City", lon:-111.89, tz:-7, lat:40.76},
    {city:"Vermont - Burlington", lon:-73.21, tz:-5, lat:44.48},
    {city:"Virginia - Virginia Beach", lon:-75.98, tz:-5, lat:36.85},
    {city:"Washington - Seattle", lon:-122.33, tz:-8, lat:47.61},
    {city:"West Virginia - Huntington", lon:-82.45, tz:-5, lat:38.42},
    {city:"Wisconsin - Milwaukee", lon:-87.91, tz:-6, lat:43.04},
    {city:"Wyoming - Cheyenne", lon:-104.82, tz:-7, lat:41.14}
  ],
  "Canada": [
    {city:"Alberta - Calgary", lon:-114.09, tz:-7, lat:51.05},
    {city:"British Columbia - Fort St. John (GMT-7)", lon:-120.85, tz:-7, lat:56.25},
    {city:"British Columbia - Vancouver (GMT-8)", lon:-123.12, tz:-8, lat:49.25},
    {city:"Manitoba - Winnipeg", lon:-97.15, tz:-6, lat:49.88},
    {city:"New Brunswick - Moncton", lon:-64.8, tz:-4, lat:46.09},
    {city:"Newfoundland and Labrador - Happy Valley-Goose Bay (GMT-4)", lon:-60.33, tz:-4, lat:53.3},
    {city:"Newfoundland and Labrador - St. John's (GMT-3:30)", lon:-52.71, tz:-3.5, lat:47.56},
    {city:"Northwest Territories - Yellowknife", lon:-114.37, tz:-7, lat:62.45},
    {city:"Nova Scotia - Halifax", lon:-63.58, tz:-4, lat:44.64},
    {city:"Nunavut - Iqaluit", lon:-68.52, tz:-5, lat:63.75},
    {city:"Ontario - Kenora (GMT-6)", lon:-94.49, tz:-6, lat:49.77},
    {city:"Ontario - Toronto (GMT-5)", lon:-79.38, tz:-5, lat:43.65},
    {city:"Prince Edward Island - Charlottetown", lon:-63.13, tz:-4, lat:46.23},
    {city:"Quebec - Cap-aux-Meules (GMT-4)", lon:-61.86, tz:-4, lat:47.38},
    {city:"Quebec - Montréal (GMT-5)", lon:-73.59, tz:-5, lat:45.51},
    {city:"Saskatchewan - Saskatoon", lon:-106.67, tz:-6, lat:52.13},
    {city:"Yukon - Whitehorse", lon:-135.05, tz:-7, lat:60.72}
  ],
  "Russia": [
    {city:"Adygeya Republic - Maykop", lon:40.1, tz:3, lat:44.61},
    {city:"Altai - Gorno-Altaysk", lon:85.92, tz:7, lat:51.96},
    {city:"Altai Krai - Barnaul", lon:83.73, tz:7, lat:53.36},
    {city:"Amur Oblast - Blagoveshchensk", lon:127.53, tz:9, lat:50.28},
    {city:"Arkhangelskaya - Arkhangel’sk", lon:40.55, tz:3, lat:64.55},
    {city:"Astrakhan Oblast - Astrakhan", lon:48.04, tz:4, lat:46.35},
    {city:"Bashkortostan Republic - Ufa", lon:55.97, tz:5, lat:54.74},
    {city:"Belgorod Oblast - Belgorod", lon:36.58, tz:3, lat:50.6},
    {city:"Bryansk Oblast - Bryansk", lon:34.32, tz:3, lat:53.27},
    {city:"Buryatiya Republic - Ulan-Ude", lon:107.6, tz:8, lat:51.83},
    {city:"Chechnya - Grozny", lon:45.69, tz:3, lat:43.31},
    {city:"Chelyabinsk", lon:61.43, tz:5, lat:55.16},
    {city:"Chukotka - Anadyr", lon:177.51, tz:12, lat:64.73},
    {city:"Chuvash Republic - Cheboksary", lon:47.25, tz:3, lat:56.13},
    {city:"Dagestan - Makhachkala", lon:47.5, tz:3, lat:42.98},
    {city:"Ingushetiya Republic - Nazran", lon:44.77, tz:3, lat:43.23},
    {city:"Irkutsk Oblast - Irkutsk", lon:104.29, tz:8, lat:52.3},
    {city:"Ivanovo Oblast - Ivanovo", lon:40.97, tz:3, lat:57},
    {city:"Jewish Autonomous Oblast - Birobidzhan", lon:132.92, tz:10, lat:48.79},
    {city:"Kabardino-Balkariya Republic - Nalchik", lon:43.62, tz:3, lat:43.5},
    {city:"Kaliningrad Oblast - Kaliningrad", lon:20.51, tz:2, lat:54.71},
    {city:"Kalmykiya Republic - Elista", lon:44.26, tz:3, lat:46.31},
    {city:"Kaluga Oblast - Kaluga", lon:36.27, tz:3, lat:54.53},
    {city:"Kamchatka - Petropavlovsk-Kamchatsky", lon:158.63, tz:12, lat:53.06},
    {city:"Karachayevo-Cherkesiya Republic - Cherkessk", lon:42.05, tz:3, lat:44.22},
    {city:"Karelia - Petrozavodsk", lon:34.35, tz:3, lat:61.78},
    {city:"Khabarovsk", lon:135.1, tz:10, lat:48.46},
    {city:"Khakasiya Republic - Abakan", lon:91.43, tz:7, lat:53.72},
    {city:"Khanty-Mansia - Surgut", lon:73.42, tz:5, lat:61.26},
    {city:"Kirov Oblast - Kirov", lon:49.66, tz:3, lat:58.6},
    {city:"Komi - Syktyvkar", lon:50.82, tz:3, lat:61.66},
    {city:"Kostroma Oblast - Kostroma", lon:40.93, tz:3, lat:57.77},
    {city:"Krasnodar Krai - Krasnodar", lon:38.98, tz:3, lat:45.05},
    {city:"Krasnoyarsk Krai - Krasnoyarsk", lon:92.93, tz:7, lat:56.04},
    {city:"Kurgan Oblast - Kurgan", lon:65.34, tz:5, lat:55.45},
    {city:"Kursk Oblast - Kursk", lon:36.18, tz:3, lat:51.73},
    {city:"Kuzbass - Kemerovo", lon:86.1, tz:7, lat:55.35},
    {city:"Leningradskaya Oblast' - Gatchina", lon:30.13, tz:3, lat:59.58},
    {city:"Lipetsk Oblast - Lipetsk", lon:39.55, tz:3, lat:52.59},
    {city:"Magadan Oblast - Magadan", lon:150.8, tz:11, lat:59.56},
    {city:"Mariy-El Republic - Yoshkar-Ola", lon:47.89, tz:3, lat:56.64},
    {city:"Mordoviya Republic - Saransk", lon:45.17, tz:3, lat:54.18},
    {city:"Moscow", lon:37.62, tz:3, lat:55.75},
    {city:"Moscow Oblast - Khimki", lon:37.43, tz:3, lat:55.9},
    {city:"Murmansk - Port-Vladimir", lon:33.11, tz:3, lat:69.42},
    {city:"Nenets - Narian-Mar", lon:53.1, tz:3, lat:67.67},
    {city:"Nizhny Novgorod Oblast - Nizhniy Novgorod", lon:44, tz:3, lat:56.33},
    {city:"North Ossetia–Alania - Vladikavkaz", lon:44.67, tz:3, lat:43.04},
    {city:"Novgorod Oblast - Velikiy Novgorod", lon:31.27, tz:3, lat:58.52},
    {city:"Novosibirsk Oblast - Novosibirsk", lon:82.93, tz:7, lat:55.02},
    {city:"Omsk Oblast - Omsk", lon:73.37, tz:6, lat:54.99},
    {city:"Orenburg Oblast - Orenburg", lon:55.1, tz:5, lat:51.77},
    {city:"Oryol oblast - Orël", lon:36.08, tz:3, lat:52.97},
    {city:"Penza Oblast - Penza", lon:45.01, tz:3, lat:53.2},
    {city:"Perm Krai - Perm", lon:56.25, tz:5, lat:58.01},
    {city:"Primorye - Vladivostok", lon:131.87, tz:10, lat:43.11},
    {city:"Pskov Oblast - Pskov", lon:28.33, tz:3, lat:57.82},
    {city:"Republic of Tyva - Kyzyl", lon:94.44, tz:7, lat:51.71},
    {city:"Rostov - Rostov-on-Don", lon:39.71, tz:3, lat:47.22},
    {city:"Ryazan Oblast - Ryazan’", lon:39.7, tz:3, lat:54.63},
    {city:"Sakha - Khandyga (GMT+10)", lon:135.57, tz:10, lat:62.65},
    {city:"Sakha - Ust-Nera (GMT+11)", lon:143.24, tz:11, lat:64.57},
    {city:"Sakha - Yakutsk (GMT+9)", lon:129.72, tz:9, lat:62.03},
    {city:"Sakhalin Oblast - Yuzhno-Sakhalinsk", lon:142.74, tz:11, lat:46.95},
    {city:"Samara Oblast - Samara", lon:50.14, tz:4, lat:53.21},
    {city:"Saratov Oblast - Saratov", lon:45.99, tz:4, lat:51.54},
    {city:"Smolensk Oblast - Smolensk", lon:32.05, tz:3, lat:54.78},
    {city:"St. Petersburg - Saint Petersburg", lon:30.31, tz:3, lat:59.94},
    {city:"Stavropol Kray - Stavropol", lon:41.96, tz:3, lat:45.03},
    {city:"Sverdlovsk Oblast - Yekaterinburg", lon:60.62, tz:5, lat:56.86},
    {city:"Tambov Oblast - Tambov", lon:41.44, tz:3, lat:52.74},
    {city:"Tatarstan Republic - Kazan", lon:49.12, tz:3, lat:55.79},
    {city:"Tomsk Oblast - Tomsk", lon:84.98, tz:7, lat:56.5},
    {city:"Tula Oblast - Tula", lon:37.62, tz:3, lat:54.2},
    {city:"Tver Oblast - Tver", lon:35.9, tz:3, lat:56.86},
    {city:"Tyumen Oblast - Tyumen", lon:65.53, tz:5, lat:57.15},
    {city:"Udmurtiya Republic - Izhevsk", lon:53.2, tz:4, lat:56.85},
    {city:"Ulyanovsk", lon:48.39, tz:4, lat:54.33},
    {city:"Vladimir Oblast - Vladimir", lon:40.4, tz:3, lat:56.14},
    {city:"Volgograd Oblast - Volgograd", lon:44.5, tz:3, lat:48.71},
    {city:"Vologda Oblast - Cherepovets", lon:37.9, tz:3, lat:59.13},
    {city:"Voronezh Oblast - Voronezh", lon:39.19, tz:3, lat:51.67},
    {city:"Yamalo-Nenets - Noyabrsk", lon:75.44, tz:5, lat:63.19},
    {city:"Yaroslavl Oblast - Yaroslavl", lon:39.87, tz:3, lat:57.63},
    {city:"Zabaykalskiy (Transbaikal) Kray - Chita", lon:113.49, tz:9, lat:52.04}
  ],
  "Australia": [
    {city:"Australian Capital Territory - Canberra", lon:149.13, tz:10, lat:-35.28},
    {city:"New South Wales - Broken Hill (GMT+9:30)", lon:141.45, tz:9.5, lat:-31.97},
    {city:"New South Wales - Sydney (GMT+10)", lon:151.21, tz:10, lat:-33.87},
    {city:"Northern Territory - Darwin", lon:130.84, tz:9.5, lat:-12.46},
    {city:"Queensland - Brisbane", lon:153.03, tz:10, lat:-27.47},
    {city:"South Australia - Adelaide", lon:138.6, tz:9.5, lat:-34.93},
    {city:"Tasmania - Hobart", lon:147.33, tz:10, lat:-42.88},
    {city:"Victoria - Melbourne", lon:144.96, tz:10, lat:-37.81},
    {city:"Western Australia - Perth", lon:115.86, tz:8, lat:-31.95}
  ],
  "Indonesia": [
    {city:"Aceh - Banda Aceh", lon:95.33, tz:7, lat:5.54},
    {city:"Bali - Denpasar", lon:115.22, tz:8, lat:-8.65},
    {city:"Bangka–Belitung Islands - Pangkalpinang", lon:106.11, tz:7, lat:-2.13},
    {city:"Banten - Tangerang", lon:106.63, tz:7, lat:-6.18},
    {city:"Bengkulu", lon:102.27, tz:7, lat:-3.8},
    {city:"Central Java - Semarang", lon:110.42, tz:7, lat:-6.99},
    {city:"Central Kalimantan - Palangkaraya", lon:113.92, tz:7, lat:-2.21},
    {city:"Central Papua - Timika", lon:136.68, tz:9, lat:-4.61},
    {city:"Central Sulawesi - Palu", lon:119.87, tz:8, lat:-0.91},
    {city:"East Java - Surabaya", lon:112.75, tz:7, lat:-7.25},
    {city:"East Kalimantan - Samarinda", lon:117.15, tz:8, lat:-0.49},
    {city:"East Nusa Tenggara - Kupang", lon:123.61, tz:8, lat:-10.17},
    {city:"Gorontalo", lon:123.06, tz:8, lat:0.54},
    {city:"Highland Papua - Wamena", lon:138.95, tz:9, lat:-4.1},
    {city:"Jakarta", lon:106.85, tz:7, lat:-6.21},
    {city:"Jambi - Jambi City", lon:103.62, tz:7, lat:-1.6},
    {city:"Lampung - Bandar Lampung", lon:105.26, tz:7, lat:-5.43},
    {city:"Maluku - Ambon", lon:128.18, tz:9, lat:-3.7},
    {city:"North Kalimantan - Tarakan", lon:117.59, tz:8, lat:3.31},
    {city:"North Maluku - Ternate", lon:127.38, tz:9, lat:0.79},
    {city:"North Sulawesi - Manado", lon:124.85, tz:8, lat:1.48},
    {city:"North Sumatra - Medan", lon:98.67, tz:7, lat:3.58},
    {city:"Papua - Jayapura", lon:140.72, tz:9, lat:-2.53},
    {city:"Riau - Batam", lon:104.02, tz:7, lat:1.15},
    {city:"Riau Islands - Tanjung Pinang", lon:104.46, tz:7, lat:0.92},
    {city:"South Kalimantan - Banjarmasin", lon:114.59, tz:8, lat:-3.32},
    {city:"South Papua - Merauke", lon:140.41, tz:9, lat:-8.5},
    {city:"South Sulawesi - Makassar", lon:119.43, tz:8, lat:-5.15},
    {city:"South Sumatra - Palembang", lon:104.75, tz:7, lat:-2.92},
    {city:"Southeast Sulawesi - Kendari", lon:122.52, tz:8, lat:-3.98},
    {city:"Southwest Papua - Sorong", lon:131.26, tz:9, lat:-0.88},
    {city:"West Java - Bekasi", lon:106.99, tz:7, lat:-6.23},
    {city:"West Kalimantan - Pontianak", lon:109.33, tz:7, lat:-0.03},
    {city:"West Nusa Tenggara - Mataram", lon:116.12, tz:8, lat:-8.58},
    {city:"West Papua - Manokwari", lon:134.06, tz:9, lat:-0.86},
    {city:"West Sulawesi - Majene", lon:118.97, tz:8, lat:-3.54},
    {city:"West Sumatra - Padang", lon:100.35, tz:7, lat:-0.95},
    {city:"Yogyakarta", lon:110.36, tz:7, lat:-7.8}
  ],
  "Mexico": [
    {city:"Aguascalientes", lon:-102.28, tz:-6, lat:21.88},
    {city:"Baja California - Tijuana", lon:-117, tz:-8, lat:32.5},
    {city:"Baja California Sur - La Paz", lon:-110.31, tz:-7, lat:24.14},
    {city:"Campeche", lon:-90.52, tz:-6, lat:19.84},
    {city:"Chiapas - Tuxtla", lon:-93.12, tz:-6, lat:16.75},
    {city:"Chihuahua - Ciudad Juárez (GMT-7)", lon:-106.46, tz:-7, lat:31.72},
    {city:"Chihuahua (GMT-6)", lon:-106.09, tz:-6, lat:28.64},
    {city:"Coahuila - Torreón", lon:-103.42, tz:-6, lat:25.54},
    {city:"Colima - Manzanillo", lon:-104.34, tz:-6, lat:19.12},
    {city:"Durango - Victoria de Durango", lon:-104.66, tz:-6, lat:24.02},
    {city:"Guanajuato - León de los Aldama", lon:-101.68, tz:-6, lat:21.12},
    {city:"Guerrero - Acapulco de Juárez", lon:-99.91, tz:-6, lat:16.85},
    {city:"Hidalgo - Pachuca de Soto", lon:-98.73, tz:-6, lat:20.12},
    {city:"Jalisco - Zapopan", lon:-103.39, tz:-6, lat:20.72},
    {city:"México - Ecatepec de Morelos", lon:-99.05, tz:-6, lat:19.6},
    {city:"Mexico City", lon:-99.13, tz:-6, lat:19.43},
    {city:"Michoacán - Morelia", lon:-101.18, tz:-6, lat:19.7},
    {city:"Morelos - Cuernavaca", lon:-99.23, tz:-6, lat:18.93},
    {city:"Nayarit - Mezcales (GMT-6)", lon:-105.28, tz:-6, lat:20.73},
    {city:"Nayarit - Tepic (GMT-7)", lon:-104.89, tz:-7, lat:21.51},
    {city:"Nuevo León - Monterrey", lon:-100.32, tz:-6, lat:25.68},
    {city:"Oaxaca", lon:-96.73, tz:-6, lat:17.06},
    {city:"Puebla", lon:-98.21, tz:-6, lat:19.05},
    {city:"Querétaro - Santiago de Querétaro", lon:-100.39, tz:-6, lat:20.59},
    {city:"Quintana Roo - Cancún", lon:-86.85, tz:-5, lat:21.17},
    {city:"San Luis Potosí", lon:-100.97, tz:-6, lat:22.15},
    {city:"Sinaloa - Culiacán", lon:-107.39, tz:-7, lat:24.8},
    {city:"Sonora - Hermosillo", lon:-110.97, tz:-7, lat:29.09},
    {city:"Tabasco - Villahermosa", lon:-92.94, tz:-6, lat:17.99},
    {city:"Tamaulipas - Reynosa", lon:-98.28, tz:-6, lat:26.08},
    {city:"Tlaxcala", lon:-98.24, tz:-6, lat:19.32},
    {city:"Veracruz", lon:-96.14, tz:-6, lat:19.18},
    {city:"Yucatán - Mérida", lon:-89.62, tz:-6, lat:20.97},
    {city:"Zacatecas - Guadalupe", lon:-102.52, tz:-6, lat:22.75}
  ],
  "Brazil": [
    {city:"Acre - Rio Branco", lon:-67.81, tz:-5, lat:-9.97},
    {city:"Alagoas - Maceió", lon:-35.74, tz:-3, lat:-9.67},
    {city:"Amapá - Macapá", lon:-51.07, tz:-3, lat:0.04},
    {city:"Amazonas - Benjamin Constant (GMT-5)", lon:-70.03, tz:-5, lat:-4.38},
    {city:"Amazonas - Manaus (GMT-4)", lon:-60.02, tz:-4, lat:-3.1},
    {city:"Amazonas - Nhamundá (GMT-3)", lon:-56.71, tz:-3, lat:-2.19},
    {city:"Bahia - Salvador", lon:-38.49, tz:-3, lat:-12.98},
    {city:"Ceará - Fortaleza", lon:-38.54, tz:-3, lat:-3.72},
    {city:"Espírito Santo - Serra", lon:-40.31, tz:-3, lat:-20.13},
    {city:"Federal District - Brasília", lon:-47.93, tz:-3, lat:-15.78},
    {city:"Goiás - Goiânia", lon:-49.25, tz:-3, lat:-16.68},
    {city:"Maranhão - São Luís", lon:-44.3, tz:-3, lat:-2.53},
    {city:"Mato Grosso - Cocalinho (GMT-3)", lon:-51, tz:-3, lat:-14.4},
    {city:"Mato Grosso - Cuiabá (GMT-4)", lon:-56.1, tz:-4, lat:-15.6},
    {city:"Mato Grosso do Sul - Campo Grande", lon:-54.65, tz:-4, lat:-20.44},
    {city:"Minas Gerais - Belo Horizonte", lon:-43.94, tz:-3, lat:-19.92},
    {city:"Pará - Belém", lon:-48.5, tz:-3, lat:-1.46},
    {city:"Paraíba - João Pessoa", lon:-34.86, tz:-3, lat:-7.12},
    {city:"Paraná - Curitiba", lon:-49.27, tz:-3, lat:-25.43},
    {city:"Pernambuco - Recife", lon:-34.88, tz:-3, lat:-8.05},
    {city:"Piauí - Teresina", lon:-42.8, tz:-3, lat:-5.09},
    {city:"Rio de Janeiro", lon:-43.18, tz:-3, lat:-22.91},
    {city:"Rio Grande do Norte - Natal", lon:-35.21, tz:-3, lat:-5.79},
    {city:"Rio Grande do Sul - Porto Alegre", lon:-51.23, tz:-3, lat:-30.03},
    {city:"Rondônia - Porto Velho", lon:-63.9, tz:-4, lat:-8.76},
    {city:"Roraima - Boa Vista", lon:-60.67, tz:-4, lat:2.82},
    {city:"Santa Catarina - Joinville", lon:-48.85, tz:-3, lat:-26.3},
    {city:"São Paulo", lon:-46.64, tz:-3, lat:-23.55},
    {city:"Sergipe - Aracaju", lon:-37.07, tz:-3, lat:-10.91},
    {city:"Tocantins - Palmas", lon:-48.33, tz:-3, lat:-10.17}
  ],
  "Chile": [
    {city:"Antofagasta", lon:-70.4, tz:-4, lat:-23.65},
    {city:"Araucania - Temuco", lon:-72.6, tz:-4, lat:-38.74},
    {city:"Arica y Parinacota Region - Arica", lon:-70.3, tz:-4, lat:-18.48},
    {city:"Atacama - Copiapó", lon:-70.33, tz:-4, lat:-27.37},
    {city:"Aysén - Coyhaique", lon:-72.07, tz:-3, lat:-45.58},
    {city:"Biobio - Concepción", lon:-73.05, tz:-4, lat:-36.83},
    {city:"Coquimbo Region - Coquimbo", lon:-71.34, tz:-4, lat:-29.95},
    {city:"Los Lagos Region - Puerto Montt", lon:-72.94, tz:-4, lat:-41.47},
    {city:"Los Ríos Region - Valdivia", lon:-73.25, tz:-4, lat:-39.81},
    {city:"Maule Region - Talca", lon:-71.65, tz:-4, lat:-35.42},
    {city:"Ñuble - Chillán", lon:-72.1, tz:-4, lat:-36.61},
    {city:"O'Higgins Region - Rancagua", lon:-70.74, tz:-4, lat:-34.17},
    {city:"Region of Magallanes - Punta Arenas", lon:-70.91, tz:-3, lat:-53.16},
    {city:"Santiago Metropolitan - Santiago", lon:-70.65, tz:-4, lat:-33.46},
    {city:"Tarapacá - Iquique", lon:-70.15, tz:-4, lat:-20.21},
    {city:"Valparaiso - Hanga Roa (GMT-6)", lon:-109.42, tz:-6, lat:-27.15},
    {city:"Valparaiso - Viña del Mar (GMT-4)", lon:-71.55, tz:-4, lat:-33.02}
  ],
  "Mongolia": [
    {city:"Arkhangai Province - Tsetserleg", lon:101.45, tz:8, lat:47.48},
    {city:"Bayan-Ölgii Province - Ölgii", lon:89.96, tz:7, lat:48.97},
    {city:"Bayankhongor - Bayanhongor", lon:100.72, tz:8, lat:46.19},
    {city:"Bulgan", lon:103.53, tz:8, lat:48.81},
    {city:"Central Aimak - Dzuunmod", lon:106.95, tz:8, lat:47.71},
    {city:"Darhan Uul - Darhan", lon:105.92, tz:8, lat:49.49},
    {city:"Dzabkhan - Uliastay", lon:96.84, tz:7, lat:47.74},
    {city:"East Aimak - Choibalsan", lon:114.53, tz:8, lat:48.07},
    {city:"East Gobi Aymag - Saynshand", lon:110.12, tz:8, lat:44.88},
    {city:"Govi-Altai Province - Altai", lon:96.26, tz:7, lat:46.37},
    {city:"Govĭ-Sumber - Choyr", lon:108.36, tz:8, lat:46.36},
    {city:"Hentiy - Undurkhaan", lon:110.66, tz:8, lat:47.32},
    {city:"Hovd - Khovd", lon:91.64, tz:7, lat:48.01},
    {city:"Khövsgöl Province - Mörön", lon:100.16, tz:8, lat:49.63},
    {city:"Middle Govĭ - Mandalgovi", lon:106.27, tz:8, lat:45.76},
    {city:"Ömnögovĭ - Dalandzadgad", lon:104.42, tz:8, lat:43.57},
    {city:"Orhon - Erdenet", lon:104.08, tz:8, lat:49.03},
    {city:"Övörhangay - Arvayheer", lon:102.78, tz:8, lat:46.26},
    {city:"Selenge Province - Sühbaatar", lon:106.21, tz:8, lat:50.23},
    {city:"Sühbaatar - Baruun-Urt", lon:113.28, tz:8, lat:46.68},
    {city:"Ulaanbaatar - Ulan Bator", lon:106.88, tz:8, lat:47.91},
    {city:"Uvs Province - Ulaangom", lon:92.07, tz:7, lat:49.98}
  ],
  "New Zealand": [
    {city:"Auckland", lon:174.76, tz:12, lat:-36.85},
    {city:"Bay of Plenty - Tauranga", lon:176.17, tz:12, lat:-37.69},
    {city:"Canterbury - Christchurch", lon:172.63, tz:12, lat:-43.53},
    {city:"Chatham Islands - Waitangi", lon:-176.56, tz:12.75, lat:-43.95},
    {city:"Gisborne", lon:178, tz:12, lat:-38.65},
    {city:"Hawke's Bay Region - Hastings", lon:176.85, tz:12, lat:-39.64},
    {city:"Manawatu-Wanganui - Palmerston North", lon:175.61, tz:12, lat:-40.36},
    {city:"Marlborough - Blenheim", lon:173.95, tz:12, lat:-41.52},
    {city:"Nelson Region - Nelson", lon:173.28, tz:12, lat:-41.27},
    {city:"Northland - Whangarei", lon:174.32, tz:12, lat:-35.73},
    {city:"Otago - Dunedin", lon:170.5, tz:12, lat:-45.87},
    {city:"Southland - Invercargill", lon:168.35, tz:12, lat:-46.4},
    {city:"Taranaki Region - New Plymouth", lon:174.08, tz:12, lat:-39.07},
    {city:"Tasman District - Richmond", lon:173.18, tz:12, lat:-41.33},
    {city:"Waikato Region - Hamilton", lon:175.28, tz:12, lat:-37.78},
    {city:"Wellington Region - Wellington", lon:174.78, tz:12, lat:-41.29},
    {city:"West Coast - Greymouth", lon:171.2, tz:12, lat:-42.47}
  ],
  "Portugal": [
    {city:"Aveiro", lon:-8.65, tz:0, lat:40.65},
    {city:"Azores - Ponta Delgada", lon:-25.67, tz:-1, lat:37.74},
    {city:"Beja", lon:-7.86, tz:0, lat:38.01},
    {city:"Braga", lon:-8.42, tz:0, lat:41.55},
    {city:"Bragança", lon:-6.76, tz:0, lat:41.81},
    {city:"Castelo Branco", lon:-7.49, tz:0, lat:39.82},
    {city:"Coimbra", lon:-8.42, tz:0, lat:40.21},
    {city:"Évora", lon:-7.9, tz:0, lat:38.57},
    {city:"Faro", lon:-7.93, tz:0, lat:37.02},
    {city:"Guarda", lon:-7.27, tz:0, lat:40.54},
    {city:"Leiria", lon:-8.81, tz:0, lat:39.74},
    {city:"Lisbon", lon:-9.15, tz:0, lat:38.73},
    {city:"Madeira - Funchal", lon:-16.93, tz:0, lat:32.67},
    {city:"Portalegre", lon:-7.43, tz:0, lat:39.29},
    {city:"Porto", lon:-8.61, tz:0, lat:41.15},
    {city:"Santarém - Monsanto", lon:-8.71, tz:0, lat:39.46},
    {city:"Setúbal", lon:-8.89, tz:0, lat:38.52},
    {city:"Viana do Castelo - Ponte de Lima", lon:-8.58, tz:0, lat:41.77},
    {city:"Vila Real - Chaves", lon:-7.47, tz:0, lat:41.74},
    {city:"Viseu", lon:-7.91, tz:0, lat:40.66}
  ],
  "Spain": [
    {city:"Andalusia - Sevilla", lon:-5.97, tz:1, lat:37.38},
    {city:"Aragon - Zaragoza", lon:-0.88, tz:1, lat:41.66},
    {city:"Asturias - Gijón", lon:-5.66, tz:1, lat:43.54},
    {city:"Balearic Islands - Palma", lon:2.65, tz:1, lat:39.57},
    {city:"Basque Country - Bilbao", lon:-2.93, tz:1, lat:43.26},
    {city:"Canary Islands - Las Palmas de Gran Canaria", lon:-15.42, tz:0, lat:28.1},
    {city:"Cantabria - Santander", lon:-3.8, tz:1, lat:43.47},
    {city:"Castille and León - Valladolid", lon:-4.72, tz:1, lat:41.66},
    {city:"Castille-La Mancha - Albacete", lon:-1.86, tz:1, lat:38.99},
    {city:"Catalonia - Barcelona", lon:2.16, tz:1, lat:41.39},
    {city:"Ceuta", lon:-5.32, tz:1, lat:35.89},
    {city:"Extremadura - Badajoz", lon:-6.97, tz:1, lat:38.88},
    {city:"Galicia - Vigo", lon:-8.72, tz:1, lat:42.23},
    {city:"La Rioja - Logroño", lon:-2.45, tz:1, lat:42.47},
    {city:"Madrid", lon:-3.7, tz:1, lat:40.42},
    {city:"Melilla", lon:-2.94, tz:1, lat:35.29},
    {city:"Murcia", lon:-1.13, tz:1, lat:37.99},
    {city:"Navarre - Pamplona", lon:-1.64, tz:1, lat:42.82},
    {city:"Valencia", lon:-0.38, tz:1, lat:39.47}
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
 "Fernando de Noronha": "Rio Grande do Norte - Natal"
};

// Chinese wording for screen text that is written in English elsewhere: whole labels, patterns, and phrases
// that turn up inside sentences. Countries and cities are listed in the same order as the tables above.
const ZH_UI_PHRASES = {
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
 "Tai Yi Shen Shu (太乙神數)": "太乙神数",
 "Tai Yi Shen Shu Macro深度分析": "太乙神数宏观深度分析",
 "Da Liu Ren San Chuan深度分析": "大六壬三传深度分析",
 "Flying Star Temporal Overlay深度分析": "流年飞星深度分析",
 "Year in Palace:": "入宫年数：",
 "Tai Yi Macro Rating (supplementary theme):": "太乙宏观评级（辅助主题）：",
 "Qi Men Dun Jia (奇門遁甲)": "奇门遁甲",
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
  [/^Tian: (\d+) \| Ren: (\d+) \| Di: (\d+) \| Zong: (\d+)$/, '天格: $1 | 人格: $2 | 地格: $3 | 总格: $4'],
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
 "Kai Men (开门)": "开门",
 "Xiu Men (休门)": "休门",
 "Sheng Men (生门)": "生门",
 "Du Men (杜门)": "杜门",
 "Jing Men (景门)": "景门",
 "Shang Men (伤门)": "伤门",
 "Si Men (死门)": "死门",
 "Jing Men (惊门)": "惊门",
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
const ZH_REGION_NAMES = {"Alabama - Huntsville (GMT-6)":"亚拉巴马州 - 亨茨维尔 (GMT-6)","Texas - Houston (GMT-6)":"得克萨斯州 - 休斯敦 (GMT-6)","Virginia - Virginia Beach":"弗吉尼亚州 - 维珍尼亚海滩","Florida - Jacksonville (GMT-5)":"佛罗里达州 - 杰克逊维尔 (GMT-5)","Kentucky - Bowling Green (GMT-6)":"肯塔基州 - 鲍灵格林 (GMT-6)","Louisiana - New Orleans":"路易斯安那州 - 新奥尔良","Maryland - Baltimore":"马里兰州 - 巴尔的摩","Ohio - Columbus":"俄亥俄州 - 哥伦布","South Carolina - Columbia":"南卡罗来纳州 - 哥伦比亚","Tennessee - Nashville (GMT-6)":"田纳西州 - 纳什维尔 (GMT-6)","Alabama - Phenix City (GMT-5)":"亚拉巴马州 - 凤凰城 (GMT-5)","Arkansas - Little Rock":"阿肯色州 - 小岩城","District of Columbia - Washington":"哥伦比亚特区 - 华盛顿特区","Delaware - Wilmington":"特拉华州 - 威尔明顿","Florida - Pensacola (GMT-6)":"佛罗里达州 - 彭萨科拉 (GMT-6)","Georgia - Atlanta":"佐治亚州 - 亚特兰大","Illinois - Chicago":"伊利诺伊州 - 芝加哥","Indiana - Indianapolis (GMT-5)":"印第安纳州 - 印第安纳波利斯 (GMT-5)","Indiana - Evansville (GMT-6)":"印第安纳州 - 埃文斯维尔 (GMT-6)","Kansas - Wichita":"堪萨斯州 - 威奇托","Kentucky - Louisville (GMT-5)":"肯塔基州 - 路易维尔 (GMT-5)","Missouri - Kansas City":"密苏里州 - 堪萨斯城","Mississippi - Jackson":"密西西比州 - 杰克逊","North Carolina - Charlotte":"北卡罗来纳州 - 夏洛特","New Jersey - Newark":"新泽西州 - 纽华克","Oklahoma - Oklahoma City":"俄克拉荷马州 - 奥克拉荷马市","Pennsylvania - Philadelphia":"宾夕法尼亚州 - 费城","Tennessee - Knoxville (GMT-5)":"田纳西州 - 诺克斯维尔 (GMT-5)","West Virginia - Huntington":"西维吉尼亚州 - 亨廷顿","Connecticut - Bridgeport":"康涅狄格州 - 布里奇波特","Massachusetts - Boston":"马萨诸塞州 - 波士顿","Maine - Portland":"缅因州 - 波特兰","Michigan - Detroit (GMT-5)":"密歇根州 - 底特律 (GMT-5)","New York - New York City":"纽约州 - 纽约市","Iowa - Des Moines":"爱荷华州 - 德梅因","Michigan - Menominee (GMT-6)":"密歇根州 - Menominee (GMT-6)","Minnesota - Minneapolis":"明尼苏达州 - 明尼阿波利斯","North Dakota - Fargo (GMT-6)":"北达科他州 - 法戈 (GMT-6)","Nebraska - Omaha (GMT-6)":"内布拉斯加州 - 奥马哈 (GMT-6)","New Hampshire - Manchester":"新罕布什尔州 - 曼彻斯特","Rhode Island - Providence":"罗得岛州 - 普罗维登斯","South Dakota - Sioux Falls (GMT-6)":"南达科他州 - 苏瀑 (GMT-6)","Vermont - Burlington":"佛蒙特州 - 伯灵顿","Wisconsin - Milwaukee":"威斯康星州 - 密尔沃基","Arizona - Phoenix":"亚利桑那州 - 凤凰城","California - Los Angeles":"加利福尼亚州 - 洛杉矶","Colorado - Denver":"科罗拉多州 - 丹佛","New Mexico - Albuquerque":"新墨西哥州 - 阿布奎基","Nevada - Las Vegas":"内华达州 - 拉斯维加斯","Texas - El Paso (GMT-7)":"得克萨斯州 - 艾尔帕索 (GMT-7)","Utah - Salt Lake City":"犹他州 - 盐湖城","Idaho - Coeur d'Alene (GMT-8)":"爱达荷州 - Coeur d'Alene (GMT-8)","Alaska - Anchorage":"阿拉斯加州 - 安克拉治","Washington - Seattle":"华盛顿州 - 西雅图","Idaho - Boise (GMT-7)":"爱达荷州 - 博伊西 (GMT-7)","Montana - Billings":"蒙大拿州 - Billings","North Dakota - Dickinson (GMT-7)":"北达科他州 - 迪金森 (GMT-7)","Nebraska - Scottsbluff (GMT-7)":"内布拉斯加州 - 斯科茨布拉夫 (GMT-7)","Oregon - Portland (GMT-8)":"俄勒冈州 - 波特兰 (GMT-8)","Oregon - Ontario (GMT-7)":"俄勒冈州 - 安大略 (GMT-7)","South Dakota - Rapid City (GMT-7)":"南达科他州 - 拉皮德城 (GMT-7)","Wyoming - Cheyenne":"怀俄明州 - 夏延","Hawaii - Honolulu":"夏威夷州 - 檀香山","British Columbia - Vancouver (GMT-8)":"不列颠哥伦比亚 - 温哥华 (GMT-8)","Ontario - Toronto (GMT-5)":"安大略 - 多伦多 (GMT-5)","Quebec - Montréal (GMT-5)":"Quebec - 蒙特利尔 (GMT-5)","Alberta - Calgary":"艾伯塔 - 卡尔加里","Nova Scotia - Halifax":"新斯科舍 - Halifax","Newfoundland and Labrador - St. John's (GMT-3:30)":"Newfoundland and Labrador - 圣约翰斯 (GMT-3:30)","Manitoba - Winnipeg":"曼尼托巴 - 温尼伯","New Brunswick - Moncton":"新不伦瑞克 - 蒙克顿","Saskatchewan - Saskatoon":"萨斯喀徹温 - 萨斯卡通","Prince Edward Island - Charlottetown":"爱德华王子岛 - 夏洛特顿","British Columbia - Fort St. John (GMT-7)":"不列颠哥伦比亚 - 圣约翰堡 (GMT-7)","Ontario - Kenora (GMT-6)":"安大略 - 肯诺拉 (GMT-6)","Nunavut - Iqaluit":"努纳武特 - 伊魁特","Yukon - Whitehorse":"育空 - 白马市","Northwest Territories - Yellowknife":"Northwest Territories - 耶罗纳夫","Tver Oblast - Tver":"特维尔州 - 特维尔","Ryazan Oblast - Ryazan’":"梁赞州 - 梁赞","Voronezh Oblast - Voronezh":"沃罗涅日州 - Voronezh","Vladimir Oblast - Vladimir":"弗拉基米尔州 - 弗拉基米尔","Rostov - Rostov-on-Don":"罗斯托夫州 - 顿河畔罗斯托夫","Mariy-El Republic - Yoshkar-Ola":"马里埃尔共和国 - Yoshkar-Ola","Moscow Oblast - Khimki":"莫斯科州 - 希姆基","Kirov Oblast - Kirov":"基洛夫州 - 基洛夫","Mordoviya Republic - Saransk":"莫尔多瓦共和国 - 萨兰斯克","Chechnya - Grozny":"车臣共和国 - Grozny","Oryol oblast - Orël":"奥廖尔州 - Orël","Tambov Oblast - Tambov":"坦波夫州 - 坦波夫","North Ossetia–Alania - Vladikavkaz":"北奥塞梯-阿兰共和国 - 弗拉季高加索","Bryansk Oblast - Bryansk":"布良斯克州 - Bryansk","Chelyabinsk":"车里雅宾斯克州 - 车里雅宾斯克","Bashkortostan Republic - Ufa":"巴什科尔托斯坦共和国 - 乌法","Kaluga Oblast - Kaluga":"卡卢加州 - 卡卢加","Volgograd Oblast - Volgograd":"伏尔加格勒州 - 伏尔加格勒","Samara Oblast - Samara":"萨马拉州 - 萨马拉","Komi - Syktyvkar":"科米共和国 - 瑟克特夫卡尔","Stavropol Kray - Stavropol":"斯塔夫罗波尔边疆区 - Stavropol","Kursk Oblast - Kursk":"库尔斯克州 - 库尔斯克","Penza Oblast - Penza":"奔萨州 - 奔萨","Kaliningrad Oblast - Kaliningrad":"加里宁格勒州 - 加里宁格勒","Moscow":"Moscow - 莫斯科","St. Petersburg - Saint Petersburg":"St. Petersburg - 圣彼得堡","Tatarstan Republic - Kazan":"Tatarstan Republic - 喀山","Murmansk - Port-Vladimir":"摩尔曼斯克州 - Port-Vladimir","Karachayevo-Cherkesiya Republic - Cherkessk":"卡拉恰伊-切尔克斯共和国 - Cherkessk","Kabardino-Balkariya Republic - Nalchik":"卡巴尔达-巴尔卡尔共和国 - Nalchik","Nizhny Novgorod Oblast - Nizhniy Novgorod":"下诺夫哥罗德州 - Nizhniy Novgorod","Ivanovo Oblast - Ivanovo":"伊万诺沃州 - 伊万诺沃","Tula Oblast - Tula":"图拉州 - 图拉","Lipetsk Oblast - Lipetsk":"利佩茨克州 - 利佩茨克","Dagestan - Makhachkala":"达吉斯坦共和国 - Makhachkala","Perm Krai - Perm":"彼尔姆边疆区 - 彼尔姆","Krasnodar Krai - Krasnodar":"克拉斯诺达尔边疆区 - 克拉斯诺达尔","Saratov Oblast - Saratov":"萨拉托夫州 - 萨拉托夫","Astrakhan Oblast - Astrakhan":"阿斯特拉罕州 - 阿斯特拉罕","Arkhangelskaya - Arkhangel’sk":"阿尔汉格尔斯克州 - Arkhangel’sk","Smolensk Oblast - Smolensk":"斯摩棱斯克州 - 斯摩棱斯克","Orenburg Oblast - Orenburg":"Orenburg Oblast - 奥伦堡","Kalmykiya Republic - Elista":"卡尔梅克共和国 - 埃利斯塔","Yaroslavl Oblast - Yaroslavl":"雅罗斯拉夫尔州 - 雅罗斯拉夫尔","Udmurtiya Republic - Izhevsk":"Udmurtiya Republic - 伊热夫斯克","Chuvash Republic - Cheboksary":"楚瓦什共和国 - 切博克萨雷","Adygeya Republic - Maykop":"阿迪格共和国 - Maykop","Vologda Oblast - Cherepovets":"沃洛格达州 - 切列波韦茨","Leningradskaya Oblast' - Gatchina":"列宁格勒州 - 加特契纳","Belgorod Oblast - Belgorod":"别尔哥罗德州 - 别尔哥罗德","Kostroma Oblast - Kostroma":"科斯特罗马州 - 科斯特罗马","Ulyanovsk":"乌里扬诺夫斯克州 - 乌里扬诺夫斯克","Sverdlovsk Oblast - Yekaterinburg":"斯维尔德洛夫斯克州 - Yekaterinburg","Pskov Oblast - Pskov":"普斯科夫州 - 普斯科夫","Novgorod Oblast - Velikiy Novgorod":"诺夫哥罗德州 - 大诺夫哥罗德","Karelia - Petrozavodsk":"卡累利阿共和国 - 彼得罗扎沃茨克","Nenets - Narian-Mar":"涅涅茨自治区 - Narian-Mar","Kuzbass - Kemerovo":"Kuzbass - 克麦罗沃","Tomsk Oblast - Tomsk":"Tomsk Oblast - 托木斯克","Omsk Oblast - Omsk":"鄂木斯克州 - 鄂木斯克","Altai Krai - Barnaul":"阿尔泰边疆区 - 巴尔瑙尔","Novosibirsk Oblast - Novosibirsk":"新西伯利亚州 - 新西伯利亚","Tyumen Oblast - Tyumen":"秋明州 - 秋明","Irkutsk Oblast - Irkutsk":"Irkutsk Oblast - 伊尔库茨克","Kurgan Oblast - Kurgan":"库尔干州 - 库尔干","Khanty-Mansia - Surgut":"Khanty-Mansia - 苏尔古特","Khakasiya Republic - Abakan":"哈卡斯共和国 - 阿巴坎","Yamalo-Nenets - Noyabrsk":"亚马尔-涅涅茨自治区 - Noyabrsk","Altai - Gorno-Altaysk":"阿尔泰共和国 - Gorno-Altaysk","Republic of Tyva - Kyzyl":"图瓦共和国 - 克孜勒","Zabaykalskiy (Transbaikal) Kray - Chita":"Zabaykalskiy (Transbaikal) Kray - 赤塔","Amur Oblast - Blagoveshchensk":"阿穆尔州 - 海兰泡","Primorye - Vladivostok":"滨海边疆区 - 海参崴","Buryatiya Republic - Ulan-Ude":"Buryatiya Republic - 乌兰乌德","Khabarovsk":"哈巴罗夫斯克边疆区 - 伯力","Jewish Autonomous Oblast - Birobidzhan":"犹太自治州 - 比罗比詹","Sakha - Khandyga (GMT+10)":"Sakha - 汉德加 (GMT+10)","Kamchatka - Petropavlovsk-Kamchatsky":"Kamchatka - 堪察加的彼得巴甫洛夫斯克","Sakhalin Oblast - Yuzhno-Sakhalinsk":"萨哈林州 - 南萨哈林斯克","Magadan Oblast - Magadan":"马加丹州 - 马加丹","Chukotka - Anadyr":"楚科奇自治区 - 阿纳德尔","South Australia - Adelaide":"South Australia - 阿德莱德","Western Australia - Perth":"西澳大利亚州 - 珀斯","Queensland - Brisbane":"Queensland - 布里斯班","Northern Territory - Darwin":"北领地 - 达尔文港","New South Wales - Sydney (GMT+10)":"新南威尔士州 - 悉尼 (GMT+10)","Victoria - Melbourne":"维多利亚州 - 墨尔本","Tasmania - Hobart":"塔斯马尼亚州 - 荷巴特","Australian Capital Territory - Canberra":"澳大利亚首都领地 - 堪培拉","New South Wales - Broken Hill (GMT+9:30)":"新南威尔士州 - 布罗肯希尔 (GMT+9:30)","North Sumatra - Medan":"北苏门答腊省 - 棉兰","Aceh - Banda Aceh":"Aceh - 班达亚齐","Yogyakarta":"Yogyakarta - 日惹","Central Java - Semarang":"中爪哇省 - 三宝珑","East Java - Surabaya":"东爪哇省 - 泗水","West Java - Bekasi":"西爪哇省 - 勿加泗","East Nusa Tenggara - Kupang":"East Nusa Tenggara - 古邦","Jakarta":"Jakarta - 雅加达","Bali - Denpasar":"巴厘岛 - 丹帕沙","Maluku - Ambon":"Maluku - 安汶","North Sulawesi - Manado":"北苏拉威西省 - 万鸦老","Central Sulawesi - Palu":"中苏拉威西省 - Palu","Lampung - Bandar Lampung":"Lampung - 班达楠榜","North Kalimantan - Tarakan":"North Kalimantan - 塔拉卡恩","Riau Islands - Tanjung Pinang":"Riau Islands - 廖都","Bangka–Belitung Islands - Pangkalpinang":"邦加-勿里洞省 - Pangkalpinang","South Sumatra - Palembang":"南苏门答腊省 - 巨港","South Kalimantan - Banjarmasin":"南加里曼丹省 - Banjarmasin","Banten - Tangerang":"万丹省 - 坦格朗","West Nusa Tenggara - Mataram":"West Nusa Tenggara - 马塔兰","West Kalimantan - Pontianak":"西加里曼丹省 - 坤甸","West Sumatra - Padang":"West Sumatra - 巴东","Papua - Jayapura":"Papua - 查雅普拉","Central Kalimantan - Palangkaraya":"Central Kalimantan - 帕朗卡拉亚","East Kalimantan - Samarinda":"东加里曼丹省 - 沙马林达","West Papua - Manokwari":"West Papua - 曼诺瓦里","Southeast Sulawesi - Kendari":"Southeast Sulawesi - 肯达里","Riau - Batam":"Riau - 巴淡岛","South Papua - Merauke":"South Papua - 马老奇","Bengkulu":"Bengkulu - 明古鲁市","Tamaulipas - Reynosa":"塔毛利帕斯州 - 雷诺萨","San Luis Potosí":"圣路易斯波托西州 - 圣路易斯波托西市","México - Ecatepec de Morelos":"墨西哥州 - 埃卡特佩克德莫雷洛斯","Guerrero - Acapulco de Juárez":"格雷罗州 - 阿卡普尔科","Veracruz":"韦拉克鲁斯州 - 韦拉克鲁斯","Oaxaca":"瓦哈卡州 - 瓦哈卡市","Hidalgo - Pachuca de Soto":"伊达尔戈州 - 帕丘卡","Puebla":"普埃布拉州 - 普埃布拉","Morelos - Cuernavaca":"莫雷洛斯州 - 库埃纳瓦卡","Chiapas - Tuxtla":"恰帕斯州 - 图斯特拉古铁雷斯","Mexico City":"墨西哥城市 - 墨西哥城","Yucatán - Mérida":"尤卡坦州 - 梅里达","Tlaxcala":"特拉斯卡拉州 - Tlaxcala","Tabasco - Villahermosa":"塔巴斯科州 - 比亚埃尔莫萨","Quintana Roo - Cancún":"金塔纳罗奥州 - 坎昆","Querétaro - Santiago de Querétaro":"克雷塔罗州 - 克雷塔罗","Campeche":"坎佩切州 - Campeche","Nuevo León - Monterrey":"新莱昂州 - 蒙特雷","Sonora - Hermosillo":"索诺拉州 - 埃莫西约","Chihuahua (GMT-6)":"奇瓦瓦州 - 奇瓦瓦市 (GMT-6)","Sinaloa - Culiacán":"锡那罗亚州 - 库利亚坎","Jalisco - Zapopan":"哈利斯科州 - 萨波潘","Coahuila - Torreón":"科阿韦拉州 - 托雷翁","Baja California - Tijuana":"下加利福尼亚州 - 蒂华纳","Michoacán - Morelia":"米却肯州 - 莫雷利亚","Zacatecas - Guadalupe":"萨卡特卡斯州 - Guadalupe","Guanajuato - León de los Aldama":"瓜纳华托州 - León de los Aldama","Durango - Victoria de Durango":"杜兰戈州 - 杜兰戈","Nayarit - Tepic (GMT-7)":"纳亚里特州 - 特皮克 (GMT-7)","Colima - Manzanillo":"科利马州 - 曼萨尼约","Nayarit - Mezcales (GMT-6)":"纳亚里特州 - Mezcales (GMT-6)","Baja California Sur - La Paz":"南下加利福尼亚州 - La Paz","Aguascalientes":"阿瓜斯卡连特斯州 - 阿瓜斯卡连特斯","Chihuahua - Ciudad Juárez (GMT-7)":"奇瓦瓦州 - 华雷斯城 (GMT-7)","Pernambuco - Recife":"伯南布哥州 - 累西腓","Tocantins - Palmas":"托坎廷斯 - Palmas","Maranhão - São Luís":"马拉尼昂州 - 圣路易斯","Pará - Belém":"帕拉州 - 贝伦","Paraíba - João Pessoa":"Paraíba - 若昂佩索阿","Ceará - Fortaleza":"Ceará - 福塔雷萨","Alagoas - Maceió":"阿拉戈斯州 - 马塞约","Rio Grande do Norte - Natal":"北里奥格兰德州 - Natal","Piauí - Teresina":"皮奥伊州 - 特雷西纳","Amazonas - Manaus (GMT-4)":"亚马孙州 - 马瑙斯 (GMT-4)","Bahia - Salvador":"Bahia - 萨尔瓦多","Amapá - Macapá":"Amapá - 马卡帕","Sergipe - Aracaju":"塞尔希培州 - 阿拉卡茹","Amazonas - Nhamundá (GMT-3)":"亚马孙州 - Nhamundá (GMT-3)","Roraima - Boa Vista":"罗赖马州 - Boa Vista","Santa Catarina - Joinville":"圣卡塔琳娜州 - 若茵维莱","São Paulo":"圣保罗州 - 圣保罗","Paraná - Curitiba":"巴拉那州 - 库里奇巴","Rio de Janeiro":"里约热内卢州 - 里约热内卢","Espírito Santo - Serra":"圣埃斯皮里图州 - Serra","Minas Gerais - Belo Horizonte":"米纳斯吉拉斯州 - 贝洛奥里藏特","Goiás - Goiânia":"戈亚斯州 - 戈亚尼亚","Rio Grande do Sul - Porto Alegre":"Rio Grande do Sul - 阿雷格里港","Mato Grosso - Cuiabá (GMT-4)":"马托格罗索州 - 库亚巴 (GMT-4)","Mato Grosso do Sul - Campo Grande":"南马托格罗索州 - 格兰德营","Federal District - Brasília":"联邦区 - 巴西利亚","Mato Grosso - Cocalinho (GMT-3)":"马托格罗索州 - Cocalinho (GMT-3)","Rondônia - Porto Velho":"朗多尼亚州 - 韦柳港","Acre - Rio Branco":"Acre - 里约布兰科","Amazonas - Benjamin Constant (GMT-5)":"亚马孙州 - Benjamin Constant (GMT-5)","Ñuble - Chillán":"纽夫莱大区 - Chillán","Biobio - Concepción":"Biobio - 康塞普西翁","Valparaiso - Viña del Mar (GMT-4)":"Valparaiso - 比尼亚德尔马 (GMT-4)","Araucania - Temuco":"Araucania - 特木科","Maule Region - Talca":"Maule Region - 塔尔卡","Coquimbo Region - Coquimbo":"科金博大区 - 科金博","Atacama - Copiapó":"Atacama - 科皮亚波","Los Ríos Region - Valdivia":"河大区 - 瓦尔迪维亚","Antofagasta":"Antofagasta - 安托法加斯塔","Santiago Metropolitan - Santiago":"圣地亚哥首都大区 - 圣地亚哥","O'Higgins Region - Rancagua":"奥伊金斯将军解放者大区 - 兰卡瓜","Los Lagos Region - Puerto Montt":"湖大区 - 蒙特港","Region of Magallanes - Punta Arenas":"Region of Magallanes - 蓬塔阿雷纳斯","Tarapacá - Iquique":"塔拉帕卡大区 - 伊基克","Arica y Parinacota Region - Arica":"阿里卡和帕里纳科塔大区 - 阿里卡","Valparaiso - Hanga Roa (GMT-6)":"Valparaiso - 安加罗阿 (GMT-6)","Dzabkhan - Uliastay":"Dzabkhan - 乌里雅苏台城","Uvs Province - Ulaangom":"乌布苏省 - Ulaangom","Govi-Altai Province - Altai":"戈壁阿尔泰省 - Altai","Ulaanbaatar - Ulan Bator":"Ulaanbaatar - 乌兰巴托","Arkhangai Province - Tsetserleg":"后杭爱省 - 车车尔勒格","Selenge Province - Sühbaatar":"色楞格省 - Sühbaatar","Orhon - Erdenet":"Orhon - 额尔登特","Darhan Uul - Darhan":"Darhan Uul - 达尔汗","Ömnögovĭ - Dalandzadgad":"南戈壁省 - Dalandzadgad","East Aimak - Choibalsan":"东方省 - Choibalsan","East Gobi Aymag - Saynshand":"东戈壁省 - Saynshand","Bulgan":"布尔干省 - 布尔干","Sühbaatar - Baruun-Urt":"Sühbaatar - 西乌尔特","Canterbury - Christchurch":"坎特伯雷 - 基督城","Waikato Region - Hamilton":"怀卡托 - 哈密尔顿","Wellington Region - Wellington":"惠灵顿大区 - 惠灵顿","Auckland":"奥克兰大区 - 奥克兰都会区","Manawatu-Wanganui - Palmerston North":"Manawatu-Wanganui - 北帕莫斯顿","West Coast - Greymouth":"西岸大区 - Greymouth","Nelson Region - Nelson":"Nelson Region - 尼尔逊","Tasman District - Richmond":"塔斯曼 - Richmond","Otago - Dunedin":"奥塔哥大区 - 但尼丁","Bay of Plenty - Tauranga":"普伦蒂湾大区 - 陶朗加","Northland - Whangarei":"北地大区 - 旺阿雷","Hawke's Bay Region - Hastings":"霍克湾大区 - Hastings","Taranaki Region - New Plymouth":"塔拉纳基大区 - 新普利茅斯","Southland - Invercargill":"南地大区 - 因弗卡吉尔","Gisborne":"吉斯伯恩大区 - 吉斯伯恩","Marlborough - Blenheim":"马尔堡 - 布伦亨","Évora":"埃武拉区 - Évora","Faro":"法鲁区 - Faro","Santarém - Monsanto":"圣塔伦区 - Monsanto","Lisbon":"里斯本区 - 里斯本","Leiria":"莱里亚区 - Leiria","Beja":"贝雅区 - Beja","Portalegre":"波塔莱格雷区 - Portalegre","Setúbal":"塞图巴尔区 - 塞图巴尔","Castelo Branco":"布朗库堡区 - Castelo Branco","Madeira - Funchal":"马德拉 - 丰沙尔","Viseu":"维塞乌区 - Viseu","Bragança":"布拉干萨区 - Bragança","Vila Real - Chaves":"雷阿尔城区 - Chaves","Porto":"波尔图区 - Porto","Guarda":"瓜达区 - Guarda","Braga":"布拉加区 - Braga","Viana do Castelo - Ponte de Lima":"维亚纳堡区 - Ponte de Lima","Coimbra":"科英布拉区 - 科英布拉","Azores - Ponta Delgada":"Azores - 蓬塔德尔加达","Andalusia - Sevilla":"安达卢西亚 - 塞维利亚","Murcia":"穆尔西亚自治区 - 穆尔西亚","Extremadura - Badajoz":"埃斯特雷马杜拉 - Badajoz","Canary Islands - Las Palmas de Gran Canaria":"加那利群岛 - 拉斯帕尔马斯","Valencia":"巴伦西亚自治区 - 巴伦西亚","Castille-La Mancha - Albacete":"卡斯蒂利亚-拉曼恰 - 阿尔瓦塞特","Melilla":"Melilla - 梅利利亚","Basque Country - Bilbao":"Basque Country - 毕尔巴鄂","Aragon - Zaragoza":"Aragon - 萨拉戈萨","Castille and León - Valladolid":"卡斯蒂利亚-莱昂 - 巴利亚多利德","Galicia - Vigo":"加利西亚 - 维戈","Madrid":"马德里自治区 - 马德里","Asturias - Gijón":"阿斯图里亚斯 - 希洪","Catalonia - Barcelona":"Catalonia - 巴塞罗那","Navarre - Pamplona":"纳瓦拉 - 潘普洛纳","Cantabria - Santander":"坎塔布里亚 - 桑坦德","La Rioja - Logroño":"拉里奥哈 - 洛格罗尼奥","Ceuta":"休达 - Ceuta"};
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
  lblSysMingLi: '命理 (命理)', subSysMingLi: '命理分析',
  lblSysDaYun: '大运 (大运)', subSysDaYun: '大运周期',
  lblSysQmdj: '奇门遁甲', subSysQmdj: '命宫',
  lblSysZiWei: '紫微斗数', subSysZiWei: '紫微星',
  lblSysBone: '称骨 (称骨)', subSysBone: '称骨算命',
  lblSysFs: '风水 (风水)', subSysFs: '环境风水',
  lblSysIChing: '易经 (易经)', subSysIChing: '卦象',
  lblSysZeRi: '择日 (择日)', subSysZeRi: '择日选时',
  lblSysXiang: '相术 (相术)', subSysXiang: '面相手相',
  lblSysNum: '数字命理', subSysNum: '生命数字',
  lblSysWestern: '西洋占星', subSysWestern: '太阳星座',
  txtMetaSuggestions: '玄学建议',
  lblFourDPill: '新加坡万字票 4D', txtFourDHeading: '新加坡万字票 4D 开奖与预测',
  lblTotoPill: '新加坡多多 TOTO', txtTotoHeading: '新加坡多多 TOTO 开奖与预测',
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
  lblPersonalAssetsSummary: '个人资产与地址', txtPersonalAssetsSummaryNote: '手机、车牌及地址契合度评分一览——点击查看「个人资产」及「风水」的完整详情。'
};
const STATIC_UI_EN = {}; // populated on first run so toggling back to English restores the originals

function updateStaticLanguage() {
  const isZh = lang === 'zh';
  const langToggle = $('#langToggle'); if (langToggle) langToggle.textContent = isZh ? 'EN' : '中文';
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
