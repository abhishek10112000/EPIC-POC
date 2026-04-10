/* ═══════════════════════════════════════════════
   EPIC Cars — auth.js  v6
   Cloud-first: Uses Firestore when Firebase is configured.
   Falls back to localStorage when in local mode.
   ═══════════════════════════════════════════════ */

var EPIC_KEY_USERS   = 'epicUsers';
var EPIC_KEY_SESSION = 'epicSession';

var EPIC_PERMS = {
  admin:     { edit:true,  delete:true,  viewAll:true,  manageUsers:true,  pdf:true  },
  staff:     { edit:true,  delete:false, viewAll:false, manageUsers:false, pdf:true  },
  evaluator: { edit:true,  delete:false, viewAll:false, manageUsers:false, pdf:true  },
  sales:     { edit:false, delete:false, viewAll:false, manageUsers:false, pdf:false }
};

function _readUsersLocal() {
  try { var s=localStorage.getItem(EPIC_KEY_USERS); if(!s)return null; var p=JSON.parse(s); return Array.isArray(p)?p:null; } catch(e){return null;}
}
function _writeUsersLocal(arr) {
  try { localStorage.setItem(EPIC_KEY_USERS,JSON.stringify(arr)); return true; } catch(e){return false;}
}
function _getDefaults() {
  return [
    {id:1,name:'Administrator',username:'admin',email:'admin@epiccars.in',password:'admin123',role:'admin'},
    {id:2,name:'Staff User 1',username:'staff1',email:'staff1@epiccars.in',password:'staff123',role:'staff'}
  ];
}

function epicGetUsers() {
  var s=_readUsersLocal(); return s!==null?s:_getDefaults();
}

function epicGetUsersAsync() {
  if(window.FirebaseDB&&window.FirebaseDB.isCloud()){
    return window.FirebaseDB.getUsers().then(function(cu){
      if(cu&&cu.length){_writeUsersLocal(cu);return cu;}
      return _seedDefaultsToCloud().then(function(){return _getDefaults();});
    }).catch(function(e){console.error('[EPIC] Cloud user fetch failed:',e);return epicGetUsers();});
  }
  return Promise.resolve(epicGetUsers());
}

function epicSaveUsers(arr) {
  _writeUsersLocal(arr);
  if(window.FirebaseDB&&window.FirebaseDB.isCloud()){
    window.FirebaseDB.saveAllUsers(arr).catch(function(e){console.error('[EPIC] Cloud user save:',e);});
  }
  return true;
}

function epicBootUsers() {
  if(_readUsersLocal()!==null)return Promise.resolve();
  _writeUsersLocal(_getDefaults());
  if(window.FirebaseDB&&window.FirebaseDB.isCloud())return _seedDefaultsToCloud();
  return Promise.resolve();
}

function _seedDefaultsToCloud() {
  if(!window.FirebaseDB||!window.FirebaseDB.isCloud())return Promise.resolve();
  return window.FirebaseDB.getUsers().then(function(cu){
    if(cu&&cu.length>0)return;
    return window.FirebaseDB.saveAllUsers(_getDefaults()).then(function(){console.log('[EPIC] Defaults seeded to Firestore');});
  }).catch(function(e){console.warn('[EPIC] Seed error:',e);});
}

function epicGetSession() {
  try{var s=sessionStorage.getItem(EPIC_KEY_SESSION);return s?JSON.parse(s):null;}catch(e){return null;}
}
function epicSetSession(user) {
  var s={id:user.id||user._docId,username:user.username,role:user.role,name:user.name,_docId:user._docId};
  sessionStorage.setItem(EPIC_KEY_SESSION,JSON.stringify(s));
  return s;
}
function epicClearSession(){sessionStorage.removeItem(EPIC_KEY_SESSION);}
function currentUser(){return epicGetSession();}
function can(perm){var u=currentUser();if(!u)return false;var p=EPIC_PERMS[u.role];return p?!!p[perm]:false;}

function doLogout() {
  epicClearSession();
  document.getElementById('login-screen').style.display='flex';
  document.getElementById('app-root').style.display='none';
  document.getElementById('login-username').value='';
  document.getElementById('login-password').value='';
  document.getElementById('login-error').textContent='';
}

function showLogin(){
  document.getElementById('login-screen').style.display='flex';
  document.getElementById('app-root').style.display='none';
}

function showApp(user){
  document.getElementById('login-screen').style.display='none';
  document.getElementById('app-root').style.display='flex';
  var el;
  el=document.getElementById('hdr-name');if(el)el.textContent=user.name;
  el=document.getElementById('hdr-role');
  if(el){el.textContent=user.role.toUpperCase();el.className='role-badge role-'+user.role;}
  el=document.getElementById('hdr-avatar');if(el)el.textContent=user.name.charAt(0).toUpperCase();
  applyPerms(user.role);
}

function applyPerms(role){
  var p=EPIC_PERMS[role]||{};
  var nav=document.getElementById('nav-usermgmt');if(nav)nav.style.display='';
  setTimeout(function(){
    document.querySelectorAll('.admin-only-card').forEach(function(el){el.style.display=p.manageUsers?'':'none';});
  },150);
  var cb=document.getElementById('btn-clear-records');if(cb)cb.style.display=p.delete?'':'none';
  document.querySelectorAll('.staff-only-notice').forEach(function(el){el.style.display=p.viewAll?'none':'flex';});
}

function handleLogin() {
  var un=(document.getElementById('login-username').value||'').trim();
  var pw=document.getElementById('login-password').value||'';
  var err=document.getElementById('login-error');
  var btn=document.querySelector('.login-submit-btn');
  err.textContent='';
  if(!un||!pw){err.textContent='Please enter username/email and password.';return;}
  if(btn){btn.textContent='Signing in…';btn.disabled=true;}

  epicGetUsersAsync().then(function(users){
    var found=null;
    var input=un.toLowerCase();
    for(var i=0;i<users.length;i++){
      var u=users[i];
      var matchUN=u.username&&u.username.trim().toLowerCase()===input;
      var matchEmail=u.email&&u.email.trim().toLowerCase()===input;
      if((matchUN||matchEmail)&&u.password===pw){found=u;break;}
    }
    if(btn){btn.innerHTML='Sign In <svg viewBox="0 0 20 20" fill="currentColor" width="18" height="18"><path fill-rule="evenodd" d="M10.293 3.293a1 1 0 011.414 0l6 6a1 1 0 010 1.414l-6 6a1 1 0 01-1.414-1.414L14.586 11H3a1 1 0 110-2h11.586l-4.293-4.293a1 1 0 010-1.414z"/></svg>';btn.disabled=false;}
    if(!found){
      err.textContent='Incorrect username or password.';
      var box=document.getElementById('login-box');
      if(box){box.classList.remove('shake');void box.offsetWidth;box.classList.add('shake');}
      return;
    }
    showApp(epicSetSession(found));
  }).catch(function(){
    if(btn){btn.textContent='Sign In';btn.disabled=false;}
    err.textContent='Login error — please try again.';
  });
}

function togglePw(){var f=document.getElementById('login-password');if(f)f.type=(f.type==='password')?'text':'password';}

function syncPwDisplay(input){
  var d=document.getElementById('nu-pw-display');
  if(d){d.textContent=input.value||'';d.style.color=input.value.length>=4?'#22c55e':'#ef4444';}
}

function renderUserTable(){
  var tbody=document.getElementById('users-tbody');if(!tbody)return;
  epicGetUsersAsync().then(function(users){
    var me=currentUser();
    tbody.innerHTML=users.map(function(u){
      var isSelf=me&&(u.id===me.id||u._docId===me._docId);
      return '<tr>'
        +'<td>'+(u.name||'—')+(isSelf?' <span style="font-size:10px;color:var(--muted);">(you)</span>':'')+'</td>'
        +'<td><code>'+(u.username||'—')+'</code></td>'
        +'<td><span class="role-badge role-'+u.role+'">'+u.role.toUpperCase()+'</span></td>'
        +'<td class="pw-col" style="display:none;"><code>'+(u.password||'—')+'</code></td>'
        +'<td>'+(!isSelf?'<button class="btn btn-ghost" style="padding:3px 10px;font-size:11px;color:#ef4444;border-color:#ef444440;" onclick="deleteUser(\''+(u._docId||u.id)+'\')">🗑</button>':'')+'</td>'
        +'</tr>';
    }).join('');
  });
}

function addUser(){
  var name=(document.getElementById('nu-name').value||'').trim();
  var username=(document.getElementById('nu-username').value||'').trim().toLowerCase();
  var email=(document.getElementById('nu-email').value||'').trim().toLowerCase();
  var password=document.getElementById('nu-password').value||'';
  var role=document.getElementById('nu-role').value||'staff';
  var errEl=document.getElementById('nu-error');
  errEl.textContent='';
  if(!name){errEl.textContent='Full name required.';return;}
  if(!username){errEl.textContent='Username required.';return;}
  if(password.length<4){errEl.textContent='Password must be ≥4 characters.';return;}
  epicGetUsersAsync().then(function(users){
    if(users.some(function(u){return u.username===username||(email&&u.email===email);})){
      errEl.textContent='Username or email already exists.';return;
    }
    var newUser={id:Date.now(),name:name,username:username,email:email||'',password:password,role:role};
    var updated=users.concat([newUser]);
    epicSaveUsers(updated);
    if(window.FirebaseDB&&window.FirebaseDB.isCloud()){
      window.FirebaseDB.saveUser(newUser).then(function(docId){newUser._docId=docId;_writeUsersLocal(updated);});
    }
    ['nu-name','nu-username','nu-email','nu-password'].forEach(function(id){var el=document.getElementById(id);if(el)el.value='';});
    var d=document.getElementById('nu-pw-display');if(d)d.textContent='';
    renderUserTable();showToast('User '+name+' added!');
  });
}

function deleteUser(docIdOrId){
  if(!confirm('Delete this user?'))return;
  epicGetUsersAsync().then(function(users){
    var updated=users.filter(function(u){return u._docId!==docIdOrId&&String(u.id)!==String(docIdOrId);});
    epicSaveUsers(updated);
    if(window.FirebaseDB&&window.FirebaseDB.isCloud()){window.FirebaseDB.deleteUser(docIdOrId).catch(function(e){console.error(e);});}
    renderUserTable();showToast('User deleted');
  });
}

function togglePasswordCol(btn){
  var cols=document.querySelectorAll('.pw-col');
  var show=btn.textContent.includes('Show');
  cols.forEach(function(c){c.style.display=show?'':'none';});
  btn.textContent=show?'🙈 Hide Passwords':'👁 Show Passwords';
}

function changeMyPassword(){
  var cur=document.getElementById('cp-current').value||'';
  var nw=document.getElementById('cp-new').value||'';
  var con=document.getElementById('cp-confirm').value||'';
  var err=document.getElementById('cp-error');
  var ok=document.getElementById('cp-success');
  err.textContent='';ok.style.display='none';
  var me=currentUser();if(!me)return;
  if(!cur||!nw||!con){err.textContent='All fields required.';return;}
  if(nw!==con){err.textContent='Passwords do not match.';return;}
  if(nw.length<4){err.textContent='Password must be ≥4 characters.';return;}
  epicGetUsersAsync().then(function(users){
    var idx=-1;
    for(var i=0;i<users.length;i++){
      if((users[i].id===me.id||users[i]._docId===me._docId)&&users[i].password===cur){idx=i;break;}
    }
    if(idx<0){err.textContent='Current password incorrect.';return;}
    users[idx].password=nw;
    epicSaveUsers(users);
    if(window.FirebaseDB&&window.FirebaseDB.isCloud()&&users[idx]._docId){window.FirebaseDB.saveUser(users[idx]).catch(console.error);}
    ['cp-current','cp-new','cp-confirm'].forEach(function(id){var el=document.getElementById(id);if(el)el.value='';});
    ok.style.display='block';showToast('Password changed!');
  });
}

function exportUsers(){
  epicGetUsersAsync().then(function(users){
    var data={_epic_export:true,_version:3,_exportedAt:new Date().toISOString(),_exportedBy:(currentUser()||{}).name||'Admin',users:users};
    var blob=new Blob([JSON.stringify(data,null,2)],{type:'application/json'});
    var url=URL.createObjectURL(blob);var a=document.createElement('a');
    a.href=url;a.download='epic_users_'+new Date().toISOString().slice(0,10)+'.json';a.click();URL.revokeObjectURL(url);
    showToast('Users exported!');
  });
}

function importUsers(input){
  var file=input.files[0];if(!file)return;
  var result=document.getElementById('import-result');
  result.textContent='Reading file…';result.style.color='var(--muted)';
  var reader=new FileReader();
  reader.onload=function(e){
    try{
      var data=JSON.parse(e.target.result);
      if(!data._epic_export||!Array.isArray(data.users)){result.textContent='⚠ Invalid file.';result.style.color='var(--accent)';return;}
      epicGetUsersAsync().then(function(existing){
        var added=0,skipped=0;
        data.users.forEach(function(u){
          var ex=existing.some(function(e){return e.username===u.username;});
          if(ex){skipped++;}else{existing.push(u);added++;}
        });
        epicSaveUsers(existing);input.value='';renderUserTable();
        result.style.color='#22c55e';result.textContent='✓ '+added+' added, '+skipped+' skipped.';showToast('Import complete!');
      });
    }catch(err){result.style.color='var(--accent)';result.textContent='⚠ '+err.message;}
  };
  reader.readAsText(file);
}

/* ── SLOTS ── */
var SLOT_DEFAULTS=[
  {slot:1,username:'staff01',defaultPassword:'staff01@epic'},
  {slot:2,username:'staff02',defaultPassword:'staff02@epic'},
  {slot:3,username:'staff03',defaultPassword:'staff03@epic'},
  {slot:4,username:'staff04',defaultPassword:'staff04@epic'},
  {slot:5,username:'staff05',defaultPassword:'staff05@epic'},
  {slot:6,username:'staff06',defaultPassword:'staff06@epic'},
  {slot:7,username:'staff07',defaultPassword:'staff07@epic'},
  {slot:8,username:'staff08',defaultPassword:'staff08@epic'},
  {slot:9,username:'staff09',defaultPassword:'staff09@epic'},
  {slot:10,username:'staff10',defaultPassword:'staff10@epic'}
];
var SLOTS_LOCAL_KEY='epicSlots';

function getSlots(){try{var s=localStorage.getItem(SLOTS_LOCAL_KEY);return s?JSON.parse(s):{}}catch(e){return{};}}
function saveSlots(obj){
  localStorage.setItem(SLOTS_LOCAL_KEY,JSON.stringify(obj));
  if(window.FirebaseDB&&window.FirebaseDB.isCloud()){window.FirebaseDB.saveAllSlots(obj).catch(console.error);}
}
function loadSlotsFromCloud(){
  if(!window.FirebaseDB||!window.FirebaseDB.isCloud())return Promise.resolve(getSlots());
  return window.FirebaseDB.getSlots().then(function(cs){
    if(cs&&Object.keys(cs).length){localStorage.setItem(SLOTS_LOCAL_KEY,JSON.stringify(cs));return cs;}
    return getSlots();
  }).catch(function(){return getSlots();});
}

function ensureSlotUsers(){
  var slots=getSlots();var users=epicGetUsers();var changed=false;
  SLOT_DEFAULTS.forEach(function(sd){
    var slotData=slots[sd.slot]||{};
    var pw=slotData.password||sd.defaultPassword;
    var assignedTo=slotData.assignedTo||('Slot '+sd.slot);
    var existing=users.find(function(u){return u.username===sd.username;});
    if(existing){if(existing.password!==pw||existing.name!==assignedTo){existing.password=pw;existing.name=assignedTo;changed=true;}}
    else{users.push({id:1000+sd.slot,name:assignedTo,username:sd.username,email:'',password:pw,role:'staff'});changed=true;}
  });
  if(changed)epicSaveUsers(users);
}

function assignSlot(n){
  var inp=document.getElementById('slot-name-'+n);if(!inp)return;
  var name=inp.value.trim();var slots=getSlots();
  if(!slots[n])slots[n]={};slots[n].assignedTo=name||'';saveSlots(slots);ensureSlotUsers();renderSlots();
  showToast(name?'Slot '+n+' assigned to '+name:'Slot '+n+' cleared');
}
function clearSlot(n){
  var slots=getSlots();if(slots[n])slots[n].assignedTo='';saveSlots(slots);ensureSlotUsers();renderSlots();showToast('Slot '+n+' cleared');
}
function changeSlotPassword(n){
  var inp=document.getElementById('slot-pw-'+n);if(!inp)return;
  var pw=inp.value.trim();
  if(!pw||pw.length<4){showToast('Password must be ≥4 characters');return;}
  var slots=getSlots();if(!slots[n])slots[n]={};slots[n].password=pw;saveSlots(slots);ensureSlotUsers();inp.value='';renderSlots();showToast('Slot '+n+' password updated');
}
function resetSlotPassword(n){
  if(!confirm('Reset slot '+n+' password back to default?'))return;
  var slots=getSlots();if(slots[n])delete slots[n].password;saveSlots(slots);ensureSlotUsers();renderSlots();showToast('Slot '+n+' reset to default');
}

function renderSlots(){
  var grid=document.getElementById('slots-grid');if(!grid)return;
  loadSlotsFromCloud().then(function(slots){
    ensureSlotUsers();
    grid.innerHTML=SLOT_DEFAULTS.map(function(sd){
      var slotData=slots[sd.slot]||{};
      var assigned=slotData.assignedTo||'';
      var currentPw=slotData.password||sd.defaultPassword;
      var isCustomPw=!!slotData.password;
      var isAssigned=!!assigned;
      return '<div class="slot-card'+(isAssigned?' slot-assigned':'') +'">'
        +'<div class="slot-header"><span class="slot-num">S'+String(sd.slot).padStart(2,'0')+'</span>'
        +'<span class="slot-status">'+(isAssigned?'🟢 '+assigned:'⚪ Free')+'</span></div>'
        +'<div class="slot-creds">'
        +'<div class="slot-cred-row"><span>Username</span><code>'+sd.username+'</code></div>'
        +'<div class="slot-cred-row"><span>Password</span><code style="color:'+(isCustomPw?'#22c55e':'#f59e0b')+'">'+currentPw+'</code>'
        +'<span style="font-size:9px;color:var(--muted);margin-left:4px;">'+(isCustomPw?'(custom)':'(default)')+'</span></div></div>'
        +'<div class="slot-section-label">👤 Assign to person</div>'
        +'<div class="slot-assign-row">'
        +'<input id="slot-name-'+sd.slot+'" type="text" class="slot-name-input" placeholder="Person\'s name" value="'+(assigned||'')+'" autocomplete="off" onkeydown="if(event.key===\'Enter\')assignSlot('+sd.slot+')"\/>'
        +'<button class="btn btn-primary" style="padding:5px 12px;font-size:11px;" onclick="assignSlot('+sd.slot+')">✓</button>'
        +(isAssigned?'<button class="btn btn-ghost" style="padding:5px 10px;font-size:11px;color:#ef4444;border-color:#ef444440;" onclick="clearSlot('+sd.slot+')">✕</button>':'')
        +'</div>'
        +'<div class="slot-section-label" style="margin-top:10px;">🔑 Change Password</div>'
        +'<div class="slot-assign-row">'
        +'<input id="slot-pw-'+sd.slot+'" type="text" class="slot-name-input" placeholder="New password (min 4 chars)" autocomplete="off" style="font-family:\'DM Mono\',monospace;font-size:12px;" onkeydown="if(event.key===\'Enter\')changeSlotPassword('+sd.slot+')"\/>'
        +'<button class="btn btn-secondary" style="padding:5px 12px;font-size:11px;" onclick="changeSlotPassword('+sd.slot+')">Set</button>'
        +(isCustomPw?'<button class="btn btn-ghost" style="padding:5px 10px;font-size:11px;" title="Reset to default" onclick="resetSlotPassword('+sd.slot+')">↺</button>':'')
        +'</div></div>';
    }).join('');
  });
}

function exportSlots(){
  ensureSlotUsers();var slots=getSlots();
  var rows=SLOT_DEFAULTS.map(function(sd){
    var assigned=(slots[sd.slot]&&slots[sd.slot].assignedTo)||'—';
    var pw=(slots[sd.slot]&&slots[sd.slot].password)||sd.defaultPassword;
    return '<tr><td>S'+String(sd.slot).padStart(2,'0')+'</td><td>'+assigned+'</td><td><code>'+sd.username+'</code></td><td><code>'+pw+'</code></td></tr>';
  }).join('');
  var win=window.open('','_blank');
  win.document.write('<html><head><title>EPIC Staff Login Slots</title><style>body{font-family:sans-serif;padding:24px;}table{border-collapse:collapse;width:100%;}th,td{border:1px solid #ccc;padding:10px 14px;text-align:left;}th{background:#f0f0f0;font-size:12px;letter-spacing:1px;}code{background:#f5f5f5;padding:2px 6px;border-radius:3px;font-size:13px;}@media print{button{display:none}}</style></head><body><h2>🚗 EPIC Cars — Staff Login Slots</h2><p>Generated: '+new Date().toLocaleString('en-IN')+'&nbsp;|&nbsp; <strong>Admin use only</strong></p><table><thead><tr><th>SLOT</th><th>ASSIGNED TO</th><th>USERNAME</th><th>PASSWORD</th></tr></thead><tbody>'+rows+'</tbody></table><br/><button onclick="window.print()" style="padding:8px 20px;font-size:14px;cursor:pointer;">🖨 Print</button></body></html>');
  win.document.close();
}

window.addEventListener('DOMContentLoaded',function(){
  epicBootUsers().then(function(){ensureSlotUsers();});
  var unField=document.getElementById('login-username');
  var pwField=document.getElementById('login-password');
  if(unField)unField.addEventListener('keydown',function(e){if(e.key==='Enter'&&pwField)pwField.focus();});
  if(pwField)pwField.addEventListener('keydown',function(e){if(e.key==='Enter')handleLogin();});
  var sess=epicGetSession();
  if(sess){
    epicGetUsersAsync().then(function(users){
      var ok=users.some(function(u){return u.id===sess.id||u._docId===sess._docId;});
      if(ok)showApp(sess);else{epicClearSession();showLogin();}
    }).catch(function(){showApp(sess);});
    return;
  }
  showLogin();
});
