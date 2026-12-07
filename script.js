
// Add authMode: 'login' to S:
// const S = { tab: 'home', q: '', open: {}, authMode: 'login', chat: [...] };

function renderLogin() {
  const isSignup = S.authMode === 'signup';
  return `
  <div class="login-page">
    <div class="login-card">
      <div class="brand-logo" style="margin:0 auto;width:48px;height:48px;font-size:22px">☀️</div>
      <h1>Summer Kids Junior School</h1>
      <p class="muted">${isSignup ? 'Create a Verified Parent Account' : 'Academic & Administrative Portal'}</p>

      <div class="toolbar" style="margin:14px 0 6px;gap:6px">
        <button class="${isSignup ? 'secondary' : ''}" style="flex:1" onclick="S.authMode='login';$('#le')&&($('#le').textContent='');draw()">Sign In</button>
        <button class="${!isSignup ? 'secondary' : ''}" style="flex:1" onclick="S.authMode='signup';$('#le')&&($('#le').textContent='');draw()">Parent Sign Up</button>
      </div>

      ${isSignup ? `
        <div class="fields">
          <label>Parent Full Name</label>
          <input id="su_name" placeholder="e.g. Mrs Okoro">

          <label>Username (for signing in)</label>
          <input id="su_user" placeholder="e.g. mrs.okoro" autocapitalize="none">

          <label>Child Student ID Number(s)</label>
          <input id="su_ids" placeholder="e.g. SKJ/2026/001 (comma-separated for siblings)" autocapitalize="characters">
          <div class="muted" style="margin-top:3px">Must match the official Student ID issued by the school.</div>

          <label>Create Password (min 8 chars)</label>
          <input id="su_pw" type="password" placeholder="Create strong password">

          <label>Confirm Password</label>
          <input id="su_pw2" type="password" placeholder="Re-enter password" onkeydown="if(event.key==='Enter')doParentSignup()">

          <button onclick="doParentSignup()" style="width:100%;margin-top:14px;padding:11px">Verify & Create Parent Account</button>
          <p id="le" class="muted" style="color:var(--danger);text-align:center;margin-top:8px"></p>
        </div>
      ` : `
        <div class="fields">
          <label>Student ID, Parent Username, or Staff ID</label>
          <input id="lu" placeholder="e.g. mrs.okoro, SKJ/2026/001, or admin" autocapitalize="none">

          <label>Password</label>
          <input id="lp" type="password" placeholder="Enter password" onkeydown="if(event.key==='Enter')doLogin()">

          <button onclick="doLogin()" style="width:100%;margin-top:14px;padding:11px">Sign in to Portal</button>
          <p id="le" class="muted" style="color:var(--danger);text-align:center;margin-top:8px"></p>
        </div>
        ${CLOUD.url ? '<p class="muted">Connected to live school cloud.</p>' : `
          <p class="muted" style="margin-top:14px">Demo Passcode: <b>098765</b> (click a role to autofill)</p>
          <div class="demo-chips">
            ${['admin', 'teacher', 'parent', 'SKJ/2026/001', 'librarian', 'bursar', 'sickbay'].map(u => `<span class="demo-chip" onclick="$('#lu').value='${u}';$('#lp').value='098765'">${u}</span>`).join('')}
          </div>
        `}
      `}
    </div>
  </div>`;
}

async function doParentSignup() {
  const le = $('#le');
  const fullName = $('#su_name').value.trim();
  const username = $('#su_user').value.trim().toLowerCase();
  const rawIds = $('#su_ids').value.split(',').map(x => x.trim().toUpperCase()).filter(Boolean);
  const pw = $('#su_pw').value;
  const pw2 = $('#su_pw2').value;

  if (!fullName || !username || !rawIds.length || !pw) {
    le.textContent = 'Please fill in all fields including your child\'s Student ID.';
    return;
  }
  if (!/^[a-z0-9._-]+$/.test(username)) {
    le.textContent = 'Username can only contain letters, numbers, dots, underscores, or hyphens.';
    return;
  }
  if (pw.length < 8) {
    le.textContent = 'Password must be at least 8 characters long.';
    return;
  }
  if (pw !== pw2) {
    le.textContent = 'Passwords do not match.';
    return;
  }

  const users = DB.get('users', []);
  if (users.some(u => u.u.toLowerCase() === username)) {
    le.textContent = 'That username is already taken. Choose another or sign in.';
    return;
  }

  // Verify every Student ID against school student records
  const students = DB.get('students', []);
  const matchedStudents = [];
  const invalidIds = [];

  for (const code of rawIds) {
    const found = students.find(s => String(s.adm || '').trim().toUpperCase() === code);
    if (found) matchedStudents.push(found);
    else invalidIds.push(code);
  }

  if (invalidIds.length) {
    logAudit('failed parent signup invalid ID: ' + invalidIds.join(', '));
    le.textContent = `Student ID not found in school records: ${invalidIds.join(', ')}. Contact the school office if needed.`;
    return;
  }

  const newParent = {
    u: username,
    name: fullName,
    role: 'parent',
    childIds: matchedStudents.map(s => s.adm),
    h: await hashPw(pw)
  };

  users.push(newParent);
  DB.set('users', users);

  // Link verified children to this parent account name
  const childIdSet = new Set(newParent.childIds);
  const updatedStudents = students.map(s => childIdSet.has(s.adm) ? { ...s, parent: fullName } : s);
  DB.set('students', updatedStudents);

  U = newParent;
  fails = 0;
  lastActive = Date.now();
  S.authMode = 'login';
  S.tab = 'home';
  logAudit(`parent signup verified (${newParent.childIds.join(', ')})`);
  draw();
  toast(`Account verified for ${matchedStudents.map(s => s.name).join(', ')}`);
}

const myKids = () => {
  const students = DB.get('students', []);
  if (Array.isArray(U.childIds) && U.childIds.length) {
    const set = new Set(U.childIds.map(x => String(x).toUpperCase()));
    return students.filter(s => set.has(String(s.adm || '').toUpperCase()) || s.parent === U.name).map(s => s.name);
  }
  return students.filter(s => s.parent === U.name).map(s => s.name);
};
