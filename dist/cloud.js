// A random 256-bit account key unlocks a plan. Never send it to the server.
const encode = new TextEncoder()
const toHex = bytes => Array.from(bytes,x=>x.toString(16).padStart(2,'0')).join('')
function newKey(){return toHex(crypto.getRandomValues(new Uint8Array(32)))}
async function identity(secret){
  if(!/^[a-f0-9]{64}$/.test(secret))throw Error('Enter the full 64-character sync key.')
  const digest=await crypto.subtle.digest('SHA-256',encode.encode('Prepfolio/auth/v1/'+secret))
  const key=await crypto.subtle.importKey('raw',Uint8Array.from(secret.match(/../g),c=>parseInt(c,16)),'AES-GCM',false,['encrypt','decrypt'])
  return {key,token:toHex(new Uint8Array(digest)),rev:0}
}
async function seal(key,plain){
  const iv=crypto.getRandomValues(new Uint8Array(12))
  const body=new Uint8Array(await crypto.subtle.encrypt({name:'AES-GCM',iv},key,encode.encode(plain)))
  let bytes=String.fromCharCode(...iv)
  for(let i=0;i<body.length;i+=8192)bytes+=String.fromCharCode(...body.subarray(i,i+8192))
  return btoa(bytes)
}
async function unlock(key,blob){
  const data=Uint8Array.from(atob(blob),c=>c.charCodeAt(0))
  const raw=await crypto.subtle.decrypt({name:'AES-GCM',iv:data.slice(0,12)},key,data.slice(12))
  return JSON.parse(new TextDecoder().decode(raw))
}
async function exchange(user,method,body){
  const res=await fetch('/api/plan',{method,body,cache:'no-store',credentials:'omit',signal:AbortSignal.timeout(15000),
    headers:{'X-Plan-Token':user.token,'X-Plan-Revision':String(user.rev)}})
  if(res.status===409)throw Error('Another device changed this plan. Save a local copy before loading the latest version.')
  if(res.status===404&&method==='GET')throw Object.assign(Error('No plan found. Check your key and the website address.'),{status:404})
  if(res.status===413)throw Error('Plan is too large. Keep a device copy and shorten long notes.')
  if(!res.ok||!res.headers.get('content-type')?.includes('application/json'))throw Error('Sync unavailable. Keep working on this device and try again later.')
  return res.json()
}
let account=null,guest=null,dirty=false,sending=false,delay,lastError='',stamp=''
function syncLabel(){
  return !account?'Sign in':lastError?'Check sync':dirty||sending?'Saving…':'Synced'
}
function showStatus(){
  const label=$('#syncLabel')
  if(label)label.textContent=syncLabel()
  const note=$('#syncNote')
  if(note)note.textContent=lastError||(dirty?'Saving your latest changes…':'Last synced at '+stamp)
}
function changed(){
  dirty=true
  clearTimeout(delay)
  delay=setTimeout(flush,600)
  showStatus()
}
async function flush(){
  if(sending||!dirty||!account)return
  sending=true
  const snapshot=JSON.stringify(state)
  try{
    const saved=await exchange(account,'PUT',await seal(account.key,snapshot))
    account.rev=saved.revision
    lastError=''
    stamp=new Date().toLocaleTimeString()
    dirty=JSON.stringify(state)!==snapshot
    if(dirty)delay=setTimeout(flush,100)
  }catch(e){
    lastError=e.message
    toast('Changes pending. Open Check sync before closing.')
  }finally{sending=false;showStatus()}
}
function switchPlan(next,user){
  if(!account)guest=state
  draft=null
  warning=false
  state=next
  account=user
  clearTimeout(delay)
  stamp=new Date().toLocaleTimeString()
  dirty=false
  lastError=''
  phase=current()
  $('dialog').close()
  go('Roadmap')
  lastCoach=null
  autoActivity()
}
function cloudPanel(body){
  const d=$('dialog')
  d.innerHTML=`<div class="row"><h2 class="expand">Plan sync</h2><button aria-label="Close" onclick="this.closest('dialog').close()">${icon('x')}</button></div>
    <div class="cloud">${body}<small role="alert" id="cloudError"></small></div>`
  d.onclose=()=>{if(!d.open)d.innerHTML='';d.onclose=null}
  lucide.createIcons()
  if(!d.open)d.showModal()
}
async function busy(action){
  const d=$('dialog')
  if(sending){$('#cloudError').textContent='Wait for the current save to finish.';return}
  d.oncancel=e=>e.preventDefault()
  d.querySelectorAll('button').forEach(b=>b.disabled=true)
  $('#cloudError').textContent='Working…'
  try{await action()}
  catch(err){$('#cloudError').textContent=err.message}
  finally{d.oncancel=null;d.querySelectorAll('button').forEach(b=>b.disabled=false)}
}
function cloud(){
  if(!account){
    if(!window.crypto?.subtle)return cloudPanel('<p>Open Prepfolio over HTTPS or on localhost to use encrypted sync.</p>')
    cloudPanel(`<small id="providers">Checking sign-in options…</small><p>Use one private key to open your plan on another device. No email or subscription needed.</p>
    <button class="primary" onclick="createPanel()">Create a synced account</button>
    <form id="signin"><label>Already have a sync key?<input autocomplete="off" spellcheck="false" type="password" placeholder="Paste your key" required></label>
    <button>Sign in with key</button></form>
    <p>Your local plan stays separate. Questionnaire drafts stay in this browser. For persistent login, choose Remember this device after signing in.</p>`)
    providerButtons()
    $('#signin').onsubmit=e=>{
      e.preventDefault()
      const secret=e.target.querySelector('input').value.trim().toLowerCase()
      busy(async()=>loadLatest(await identity(secret)))
    }
  }else{
    cloudPanel(`<p>Signed in · ${esc(account.provider||'Sync key')} · ${esc(state.name||state.role)}</p><p id="syncNote"></p>
      <button onclick="busy(rememberDevice)">${account.remembered?"Forget this device":"Remember this device for 7 days"}</button><small>Only use on a personal device. Anyone with this browser profile can access your plan.</small><button onclick="flush()">Retry pending changes</button>
      <button onclick="refreshPlan()">Load latest version</button>
      <button onclick="copyLocal()">Save a copy on this device</button>
      <button class="primary" onclick="leave()">Sign out</button>
      <button class="danger" onclick="deleteCloud()">Delete cloud account</button>
      <p>Changes save automatically. Load the latest version before switching devices. Keep your key private.</p>`)
    showStatus()
  }
}
function createPanel(){
  const secret=newKey()
  cloudPanel(`<p>Save this key in your password manager. Anyone with it can access or delete your cloud plan. Lost keys cannot be recovered.</p>
    <input readonly aria-label="Your private sync key" id="secret" spellcheck="false">
    <button id="copyKey">Copy key</button>
    <form id="createCloud"><label class="consent"><input type="checkbox" required> I saved my key and want to upload an encrypted copy of my current plan, including my answers, progress and notes.</label>
    <button class="primary">Create account</button></form>
    <button onclick="cloud()">Back</button>`)
  $('#secret').value=secret
  $('#copyKey').onclick=async()=>{
    try{await navigator.clipboard.writeText(secret);$('#copyKey').textContent='Copied'}
    catch{$('#secret').select();$('#cloudError').textContent='Copy the selected key manually.'}
  }
  $('#createCloud').onsubmit=e=>{
    e.preventDefault()
    busy(async()=>{
      const user=await identity(secret)
      const snapshot=JSON.stringify(state)
      const result=await exchange(user,'PUT',await seal(user.key,snapshot))
      user.rev=result.revision
      switchPlan(JSON.parse(snapshot),user)
      toast('Account created. Your local copy is unchanged.')
    })
  }
}
async function loadLatest(user){
  const row=await exchange(user,'GET')
  const next=await unlock(user.key,row.payload)
  if(!Object.hasOwn(profiles,next.role)||!Array.isArray(next.custom)||!next.done)throw Error('Incompatible plan format.')
  user.rev=row.revision
  switchPlan(next,user)
}
function refreshPlan(){
  if(dirty&&!confirm('Replace unsynced changes with the cloud version? Save a device copy first if needed.'))return
  clearTimeout(delay)
  busy(()=>loadLatest(account))
}
function copyLocal(){
  if(!confirm('Replace this browser’s guest plan with the current plan? It will remain visible here after sign-out.'))return
  try{
    localStorage.setItem('prepfolio1',JSON.stringify(state))
    guest=structuredClone(state)
    $('#cloudError').textContent='Device copy saved.'
  }catch{$('#cloudError').textContent='Device storage unavailable. Export an Excel copy instead.'}
}
function leave(){
  if(sending){$('#cloudError').textContent='Please wait for saving to finish.';return}
  if(account.draft&&!confirm('Sign out and discard this unfinished questionnaire?'))return
  if(dirty&&!confirm('Sign out and discard unsynced changes?'))return
  clearTimeout(delay)
  busy(async()=>{await forgetDevice();switchPlan(guest,null)})
}
function deleteCloud(){
  if(!confirm('Permanently delete this cloud plan and invalidate its key? Your separate device copy will remain.'))return
  clearTimeout(delay)
  busy(async()=>{await forgetDevice();await exchange(account,'DELETE');switchPlan(guest,null);toast('Cloud plan deleted.')})
}
window.addEventListener('beforeunload',e=>{if(dirty){e.preventDefault();e.returnValue=true}})
window.addEventListener('online',flush)
document.addEventListener('visibilitychange',()=>{if(document.hidden&&dirty&&!lastError)flush()})
