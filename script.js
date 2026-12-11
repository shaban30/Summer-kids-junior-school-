/* Parent sign-up for Summer Kids Junior School.
 * Loaded by index.html after the main app script, so it can use the app's
 * shared helpers: $, S, DB, H (password hash), log (audit), U, last, draw,
 * toast, esc, fld, lnk, bgHtml and pubV.
 *
 * What it adds over the basic sign-up:
 *  - one account can link several children (siblings), comma-separated IDs
 *  - every Student ID is checked against the school's student records
 *  - the parent name must match the name the school has on record for each
 *    child, so knowing a Student ID alone is not enough to see a child's data
 *  - sign in with an email or a simple username, password of 8+ characters
 */

const normName = s => String(s || '').trim().toLowerCase().replace(/\s+/g, ' ');

function parentSignupV() {
  return `<div class="card lg" style="max-width:420px;margin:5vh auto;text-align:left;position:relative;z-index:1">
  <h2 style="text-align:center">Parent sign up</h2>
  <p class=m style="text-align:center">Use your child's student ID so you only see your own child's records.</p>
  ${fld('su_name', 'Your full name (exactly as given to the school)', 'text', 'e.g. Mrs Okoro')}
  ${fld('su_user', 'Email or username (you will sign in with this)', 'text', 'e.g. okoro@mail.com or mrs.okoro')}
  ${fld('su_ids', "Child's student ID (separate siblings with commas)", 'text', 'SKJ/2026/001, SKJ/2026/002')}
  <p class=m style="margin-top:3px">Must match the student ID issued by the school.</p>
  ${fld('su_pw', 'Password (8+ characters)', 'password')}
  <label>Repeat password</label><input id=su_pw2 type=password onkeydown="if(event.key==='Enter')doParentSignup()">
  <p class=m id=se style="color:var(--bad)"></p>
  <button onclick="doParentSignup()" style="width:100%">Verify and create account</button>
  <p style="text-align:center" class=m>Have an account? ${lnk('Sign in', 'signin')}</p>
  <p style="text-align:center">${lnk('‹ Back to welcome page', 'welcome')}</p></div>`;
}

async function doParentSignup() {
  const se = $('#se'), v = id => $('#' + id).value.trim();
  const fullName = v('su_name'), username = v('su_user').toLowerCase(), pw = $('#su_pw').value;
  const ids = [...new Set(v('su_ids').split(',').map(x => x.trim().toUpperCase()).filter(Boolean))];

  if (!fullName || !username || !ids.length || !pw) { se.textContent = "Please fill in all fields, including your child's student ID."; return; }
  const isEmail = username.includes('@');
  if (isEmail ? !/^\S+@\S+\.\S+$/.test(username) : !/^[a-z0-9._-]{3,}$/.test(username)) {
    se.textContent = 'Enter a valid email, or a username of 3+ letters, numbers, dots, dashes or underscores.'; return;
  }
  if (/^skj\//.test(username)) { se.textContent = 'Usernames cannot look like a student ID. Choose another.'; return; }
  if (pw.length < 8) { se.textContent = 'Password must be at least 8 characters.'; return; }
  if (pw !== $('#su_pw2').value) { se.textContent = 'Passwords do not match.'; return; }

  const users = DB.get('users', []);
  if (users.some(u => u.u.toLowerCase() === username)) { se.textContent = 'That email or username already has an account. Sign in instead.'; return; }

  // Verify every Student ID against the school records and the parent name on file
  const students = DB.get('students', []), matched = [], bad = [];
  for (const id of ids) {
    const s = students.find(x => String(x.adm || '').toUpperCase() === id);
    if (s && normName(s.parent) === normName(fullName)) matched.push(s); else bad.push(id);
  }
  if (bad.length) {
    log('failed parent sign-up: ' + bad.join(', '));
    se.textContent = `We could not match ${bad.join(', ')} with that parent name. Use the exact name given at admission, or contact the school office.`;
    return;
  }

  const u = { u: username, name: matched[0].parent, role: 'parent', h: await H(pw), kids: matched.map(s => s.adm) };
  users.push(u);
  DB.set('users', users);
  U = u; last = Date.now(); S.tab = 'home'; S.pg = 'welcome';
  log('parent signed up (' + u.kids.join(', ') + ')');
  draw();
  toast('Account created for ' + matched.map(s => s.name).join(', '));
}

// Children linked to the signed-in parent
const myKids = () => {
  const st = DB.get('students', []);
  return (U && U.kids ? st.filter(s => U.kids.includes(s.adm)) : st.filter(s => U && s.parent === U.name)).map(s => s.name);
};

// Show this form on the "Parent sign up" page instead of the basic one
const _pubSignup = pubV;
pubV = function () {
  if (S.pg === 'signup') return '<div class=wl>' + bgHtml() + parentSignupV() + '</div>';
  return _pubSignup();
};
