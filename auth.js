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
    if (currentPassword !== account.password) return { error: ['The current password is not correct.', '当前密码不正确。'] };
    const email = String(newEmail || '').trim().toLowerCase() || oldEmail;
    if (email !== oldEmail && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return { error: ['Enter a valid email address.', '请输入有效的电子邮箱。'] };
    if (newPassword && newPassword.length < 6) return { error: ['The new password needs at least 6 characters.', '新密码至少需要6个字符。'] };
    if (email === oldEmail && !newPassword) return { error: ['Enter a new email or a new password.', '请输入新的电子邮箱或新密码。'] };
    // Never overwrite another account that holds anything. One created and never filled in may be replaced.
    const taken = email !== oldEmail ? state.users[email] : null;
    if (taken && (taken.profile || taken.partner || taken.businessPartner || taken.children?.length || taken.people?.length)) return { error: ['Another account on this device already uses that email.', '此设备上已有其他账户使用该电子邮箱。'] };

    const before = { email: account.email, name: account.name, password: account.password };
    if (newPassword) account.password = newPassword;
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

function renderSignInDetails() {
    const line = $('#currentAccountEmail');
    if (line) line.textContent = state.active ? `${bt('Signed in as', '当前账户')}: ${state.active}` : '';
    ['#newAccountEmail', '#newAccountPassword', '#currentAccountPassword'].forEach(id => { if ($(id)) $(id).value = ''; });
    if ($('#accountChangeMessage')) $('#accountChangeMessage').textContent = '';
}

function initAuthListeners() {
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
    
    if (signup && state.users[email] && state.users[email].profile) {
        $('#authError').textContent = bt('An account with this email is already saved on this device. Sign in instead.', '此设备上已有使用该电子邮箱的账户，请直接登录。');
        return;
    }
    if (signup) { 
        state.users[email] = { 
            name: email.split('@')[0], 
            email, 
            password: $('#password').value, 
            profile: null, 
            partner: null, 
            businessPartner: null,
            children: []
        }; 
    } else if (!state.users[email] || state.users[email].password !== $('#password').value) { 
        $('#authError').textContent = 'Invalid credentials.'; 
        return; 
    }
    
    state.active = email; 
    saveState(); 
    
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