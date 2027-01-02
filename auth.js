/* ========================================== */
/* AUTHENTICATION & SESSION MANAGEMENT        */
/* ========================================== */

// Changes the email and/or password of the signed-in account. The account's whole record (profiles,
// people, favourites, saved results) is moved to the new email as it is; nothing is rebuilt or copied
// field by field, so a data type added later comes along too. Returns { ok } or { error: [en, zh] }.
function changeAccountDetails(newEmail, newPassword, currentPassword) {
    const oldEmail = state.active;
    const account = state.users[oldEmail];
    if (!account) return { error: ['Please sign in first.', '请先登录。'] };
    if (!checkAccountPassword(account, currentPassword)) return { error: ['The current password is not correct.', '当前密码不正确。'] };
    const email = String(newEmail || '').trim().toLowerCase() || oldEmail;
    if (email !== oldEmail && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return { error: ['Enter a valid email address.', '请输入有效的电子邮箱。'] };
    if (newPassword && newPassword.length < 6) return { error: ['The new password needs at least 6 characters.', '新密码至少需要6个字符。'] };
    if (email === oldEmail && !newPassword) return { error: ['Enter a new email or a new password.', '请输入新的电子邮箱或新密码。'] };
    // Never overwrite another account that holds anything. One created and never filled in may be replaced.
    const taken = email !== oldEmail ? state.users[email] : null;
    if (taken && (taken.profile || taken.partner || taken.businessPartner || taken.children?.length || taken.people?.length)) return { error: ['Another account on this device already uses that email.', '此设备上已有其他账户使用该电子邮箱。'] };

    const before = { email: account.email, name: account.name, passwordHash: account.passwordHash, passwordSalt: account.passwordSalt };
    if (newPassword) setAccountPassword(account, newPassword);
    if (email !== oldEmail) {
        if (account.name === oldEmail.split('@')[0]) account.name = email.split('@')[0];
        account.email = email;
        delete state.users[oldEmail];
        state.users[email] = account;
        state.active = email;
    }
    if (saveState() === false) { // storage full: put everything back rather than leave a half-made change
        Object.assign(account, before);
        if (taken) state.users[email] = taken; else delete state.users[email];
        state.users[oldEmail] = account;
        state.active = oldEmail;
        return { error: ['This device could not save the change. Nothing was altered.', '此设备无法保存更改，账户保持原样。'] };
    }
    return { ok: true };
}

// BACKUP AND RESTORE (reported by review: profiles exist only in this browser). A backup is one JSON file
// holding everything in the signed-in account except the sign-in email and password.
const BACKUP_SIGN_IN_KEYS = ['email', 'password', 'passwordHash', 'passwordSalt'];

function buildBackup() {
    const account = state.users[state.active];
    if (!account) return null;
    const data = {};
    Object.keys(account).forEach(k => { if (!BACKUP_SIGN_IN_KEYS.includes(k)) data[k] = account[k]; });
    return JSON.stringify({ app: 'Illuminate', format: 1, exportedAt: new Date().toISOString(), data });
}

// The calendar date on this device (an ISO string is UTC, which is still yesterday before 8am in Singapore).
function backupDate(when) {
    const d = when ? new Date(when) : new Date();
    if (Number.isNaN(d.getTime())) return '';
    return [d.getFullYear(), d.getMonth() + 1, d.getDate()].map(n => String(n).padStart(2, '0')).join('-');
}

// Checks the file before anything is touched. Returns { data } or { error: [en, zh] }.
function readBackup(text) {
    const bad = { error: ['That file is not an Illuminate backup. Nothing was changed.', '此文件并非 Illuminate 备份，资料未有任何改动。'] };
    let parsed;
    try { parsed = JSON.parse(text); } catch (e) { return bad; }
    const data = parsed && parsed.app === 'Illuminate' && parsed.format === 1 && parsed.data;
    if (!data || typeof data !== 'object' || Array.isArray(data) || !data.profile || typeof data.profile !== 'object') return bad;
    return { data, exportedAt: parsed.exportedAt ? backupDate(parsed.exportedAt) : '' };
}

// Replaces the signed-in account's saved data with the backup's; the sign-in email and password stay.
function applyBackup(data) {
    const account = state.users[state.active];
    if (!account) return { error: ['Please sign in first.', '请先登录。'] };
    const next = {};
    cleanDeep(data); // every value, including the saved results that everyday saving leaves alone
    Object.keys(data).forEach(k => { if (!BACKUP_SIGN_IN_KEYS.includes(k) && k !== '__proto__') next[k] = data[k]; });
    BACKUP_SIGN_IN_KEYS.forEach(k => { if (k in account) next[k] = account[k]; });
    state.users[state.active] = next;
    if (saveState() === false) { // storage full: keep what was there
        state.users[state.active] = account;
        return { error: ['This device could not save the restored data. Nothing was altered.', '此设备无法保存恢复的资料，账户保持原样。'] };
    }
    return { ok: true };
}

// Asks the browser not to clear this site's storage when it runs short of space or goes unused.
function requestPersistentStorage() {
    if (typeof navigator !== 'undefined' && navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(() => {});
}

function downloadBackup() {
    const text = buildBackup();
    if (!text) return;
    requestPersistentStorage();
    const url = URL.createObjectURL(new Blob([text], { type: 'application/json' }));
    const link = document.createElement('a');
    link.href = url;
    link.download = `illuminate-backup-${backupDate()}.json`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
}

async function restoreFromFile(input, message) {
    const file = input.files && input.files[0];
    if (!file) return;
    input.value = ''; // so choosing the same file again still fires
    const show = (pair, ok) => { if (message) { message.style.color = ok ? 'var(--plum)' : ''; message.textContent = bt(pair[0], pair[1]); } };
    let text = '';
    try { text = await file.text(); } catch (e) { /* reported as not a backup below */ }
    const backup = readBackup(text);
    if (backup.error) return show(backup.error);
    const current = state.users[state.active];
    if (current && current.profile && !confirm(bt(`Replace all profiles and saved results on this account with the backup from ${backup.exportedAt}?`, `要用 ${backup.exportedAt} 的备份取代此账户的所有档案与已保存记录吗？`))) return;
    const result = applyBackup(backup.data);
    if (result.error) return show(result.error);
    requestPersistentStorage();
    show(['Restored.', '已恢复。'], true);
    // Reload so no screen keeps anything built from the data that was replaced.
    location.reload();
}

// A new account with no profile has no navigation bar; without this it could never be left.
function leaveIntake() {
    state.active = null;
    saveState();
    if (typeof go === 'function') go('welcome');
}

function initBackupListeners() {
    if ($('#btnIntakeSignOut')) $('#btnIntakeSignOut').addEventListener('click', leaveIntake);
    if ($('#btnDownloadBackup')) $('#btnDownloadBackup').addEventListener('click', downloadBackup);
    [['#btnRestoreBackup', '#restoreFile', '#backupMessage'], ['#btnIntakeRestore', '#intakeRestoreFile', '#intakeRestoreMessage']].forEach(([button, input, message]) => {
        if (!$(button) || !$(input)) return;
        $(button).addEventListener('click', () => $(input).click());
        $(input).addEventListener('change', () => restoreFromFile($(input), $(message)));
    });
}

function renderSignInDetails() {
    const line = $('#currentAccountEmail');
    if (line) line.textContent = state.active ? `${bt('Signed in as', '当前账户')}: ${state.active}` : '';
    ['#newAccountEmail', '#newAccountPassword', '#currentAccountPassword'].forEach(id => { if ($(id)) $(id).value = ''; });
    if ($('#accountChangeMessage')) $('#accountChangeMessage').textContent = '';
}

function initAuthListeners() {
  initBackupListeners();
  if ($('#btnChangeAccount')) $('#btnChangeAccount').addEventListener('click', () => {
      const result = changeAccountDetails($('#newAccountEmail').value, $('#newAccountPassword').value, $('#currentAccountPassword').value);
      if (result.ok) renderSignInDetails();
      const message = $('#accountChangeMessage');
      message.style.color = result.ok ? 'var(--plum)' : '';
      message.textContent = result.ok
          ? bt('Saved. Use the new details the next time you sign in.', '已保存。下次登录请使用新的账户资料。')
          : bt(result.error[0], result.error[1]);
  });

  $('#authSubmit').addEventListener('click', () => {
    const email = $('#email').value.trim().toLowerCase(); 
    if (!email || !$('#password').value) return; 
    
    if (signup && ($('#password').value.length < 6 || !/^[^\s@<>"]+@[^\s@<>"]+$/.test(email))) {
        $('#authError').textContent = bt('Enter a valid email address and a password of at least 6 characters.', '请输入有效的电子邮箱和至少6个字符的密码。');
        return;
    }
    if (signup && state.users[email] && state.users[email].profile) {
        $('#authError').textContent = bt('An account with this email is already saved on this device. Sign in instead.', '此设备上已有使用该电子邮箱的账户，请直接登录。');
        return;
    }
    if (signup) { 
        state.users[email] = { 
            name: email.split('@')[0], 
            email, 
            profile: null, 
            partner: null, 
            businessPartner: null,
            children: []
        }; 
        setAccountPassword(state.users[email], $('#password').value);
    } else if (!state.users[email] || !checkAccountPassword(state.users[email], $('#password').value)) { 
        $('#authError').textContent = typeof bt === 'function' ? bt('Invalid credentials.', '账号或密码不正确。') : 'Invalid credentials.'; 
        return; 
    }
    
    state.active = email; 
    saveState(); 
    requestPersistentStorage();
    
    // go() is available globally via app.js
    if(typeof go === 'function') go(state.users[email].profile ? 'home' : 'intake');
  });

  $('#modeToggle').addEventListener('click', () => {
      signup = !signup;
      if(typeof updateAuthModeUI === 'function') updateAuthModeUI();
      if(typeof updateStaticLanguage === 'function') updateStaticLanguage();
  });

  // BUG FIX (reported: "unable to login when an existing account exist" / "unable to create new
  // account"): these two Welcome-screen buttons previously had no click handler of their own at all -
  // they relied entirely on a generic [data-go] listener (app.js) that only knows how to switch which
  // screen is showing, with no way to express "the user wants to sign IN" vs "the user wants to create
  // an account". `signup` (the flag that actually decides which of those two things Submit does) was
  // left however a previous visit happened to leave it. Each button now explicitly sets `signup` to
  // match its own, unambiguous intent before navigating, so the auth screen always does what the
  // button the user actually clicked promised.
  const btnCreateAcc = $('#btnCreateAcc');
  if (btnCreateAcc) btnCreateAcc.addEventListener('click', () => {
    signup = true;
    if (typeof updateAuthModeUI === 'function') updateAuthModeUI();
    if (typeof go === 'function') go('auth');
  });
  const btnSignIn = $('#btnSignIn');
  if (btnSignIn) btnSignIn.addEventListener('click', () => {
    signup = false;
    if (typeof updateAuthModeUI === 'function') updateAuthModeUI();
    if (typeof go === 'function') go('auth');
  });

  $('#signOut').addEventListener('click', () => { 
      state.active = null; 
      saveState(); 
      if(typeof go === 'function') go('welcome'); 
  });
}