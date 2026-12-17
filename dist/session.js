// Trusted-device storage contains a non-exportable CryptoKey and its bearer credential.
// Never store the sync key text, cloud snapshot, provider tokens or questionnaire drafts.
function deviceSession(action,user){
  return new Promise((resolve,reject)=>{
    const request=indexedDB.open('prepfolio-device',1)
    request.onupgradeneeded=()=>request.result.createObjectStore('sessions')
    request.onerror=()=>reject(request.error)
    request.onsuccess=()=>{
      const db=request.result,tx=db.transaction('sessions','readwrite'),box=tx.objectStore('sessions')
      let op
      try{
        op=action==='get'?box.get('active'):action==='remove'?box.delete('active'):box.put({
          token:user.token,key:user.key,provider:user.provider,expires:Date.now()+7*86400000
        },'active')
      }catch(err){db.close();reject(err);return}
      tx.oncomplete=()=>{db.close();resolve(op.result)}
      tx.onabort=()=>{db.close();reject(tx.error)}
    }
  })
}
async function rememberDevice(){
  const on=!account.remembered
  try{
    await deviceSession(on?'put':'remove',account)
    account.remembered=on
    cloud()
  }catch{$('#cloudError').textContent='Cannot change trusted devices. Check browser storage permissions.'}
}
async function forgetDevice(){
  if(account?.remembered){
    try{await deviceSession('remove');account.remembered=false}
    catch{throw Error('Unable to clear the saved session. Clear site data before leaving this device.')}
  }
}
async function providerButtons(){
  const box=$('#providers')
  try{
    const result=await fetch('/auth/providers',{cache:'no-store'})
    const available=await result.json()
    if(!Array.isArray(available)||!available.length)throw Error()
    box.innerHTML=['google','github'].filter(p=>available.includes(p)).map(p=>
      `<a class="provider" href="/auth/${p}/start">Continue with ${p==='google'?'Google':'GitHub'} ${icon('arrow-up-right')}</a>`
    ).join('')+'<small>Each provider has its own plan. Existing key accounts stay separate.</small>'
    lucide.createIcons()
  }catch{box.textContent='Google and GitHub sign-in await setup. You can use a private key below.'}
}
const loginMessages={
  setup:'Sign-in is unavailable. Check the provider settings in Cloudflare.',
  state:'This sign-in expired or started in another tab. Retry in the same browser window.',
  cancelled:'Authorization was cancelled or no code was returned.',
  credentials:'The provider rejected the app credentials. Check the client ID and secret in Cloudflare.',
  callback:'The registered redirect URI does not match this site.',
  code:'The authorization code was rejected. Start a fresh sign-in.',
  token:'Prepfolio could not exchange the authorization code. Retry sign-in.',
  profile:'Prepfolio could not read your account ID. Retry sign-in.'
}
function askToCreate(provider){
  return new Promise(resolve=>{
    const name=provider==='github'?'GitHub':'Google'
    cloudPanel(`<strong>${name} connected</strong>
      <p>Create a new ${name} plan from this browser’s current answers, tasks and notes? Your private-key plan stays separate. Prepfolio can derive the encryption key for social accounts.</p>
      <button class="primary" id="createSocial">Create and sync plan</button>
      <button id="stayGuest">Stay on this device</button>`)
    const dialog=$('dialog')
    let agreed=false
    dialog.addEventListener('close',()=>resolve(agreed),{once:true})
    $('#createSocial').onclick=()=>{agreed=true;dialog.close()}
    $('#stayGuest').onclick=()=>dialog.close()
  })
}
async function openProvider(){
  const res=await fetch('/auth/finish',{method:'POST'})
  if(!res.ok)throw Error('Sign-in could not finish (finish '+res.status+'). Retry in this window.')
  const info=await res.json()
  const user=await identity(info.key)
  user.provider=info.provider
  try{await loadLatest(user)}
  catch(err){
    if(err.status!==404)throw err
    if(!await askToCreate(info.provider))return
    const snapshot=JSON.stringify(state)
    user.rev=(await exchange(user,'PUT',await seal(user.key,snapshot))).revision
    switchPlan(JSON.parse(snapshot),user)
  }
  await deviceSession('remove').catch(()=>{})
}
async function launch(){
  const login=new URL(location.href).searchParams.get('login')
  if(login)history.replaceState(null,'','/'+location.hash)
  const startHash=location.hash
  startApp()
  document.querySelector('main').inert=true
  document.querySelector('aside').inert=true
  try{
    if(login==='finish')await openProvider()
    else if(login)throw Error(Object.hasOwn(loginMessages,login)?loginMessages[login]+' ('+login+')':'Sign-in was cancelled or unavailable.')
    else{
      const user=await deviceSession('get').catch(()=>null)
      if(user?.expires>Date.now()){
        toast('Opening saved plan…')
        user.remembered=true
        try{await loadLatest(user)}
        catch(err){if(err.status===404)await deviceSession('remove');throw err}
        toast('Cloud plan restored')
        if(startHash)go(decodeURIComponent(startHash.slice(1)))
      }else if(user)await deviceSession('remove')
    }
  }catch(err){
    if(login){
      cloudPanel('<strong>Sign-in incomplete</strong><p role="alert">'+esc(err.message)+'</p><button class="primary" onclick="cloud()">Try signing in again</button>')
    }else toast('Device plan · '+err.message)
  }
  finally{
    document.querySelector('main').inert=false
    document.querySelector('aside').inert=false
    if(!account)autoActivity()
  }
}

setInterval(()=>{if(!document.hidden&&!$('dialog').open)autoActivity()},3600000)
