// Provider identities have their own vaults. No provider access token goes to the client.
const providers={
  google:['https://accounts.google.com/o/oauth2/v2/auth','https://oauth2.googleapis.com/token','https://openidconnect.googleapis.com/v1/userinfo'],
  github:['https://github.com/login/oauth/authorize','https://github.com/login/oauth/access_token','https://api.github.com/user']
}
const bytes=s=>new TextEncoder().encode(s)
const b64=b=>btoa(String.fromCharCode(...new Uint8Array(b))).replaceAll('+','-').replaceAll('/','_').replaceAll('=','')
const random=()=>b64(crypto.getRandomValues(new Uint8Array(32)))
const cookie=(name,value,ttl)=>`__Host-pf-${name}=${value}; Max-Age=${ttl}; Secure; HttpOnly; SameSite=Lax; Path=/`
function readCookie(req,name){
  return req.headers.get('Cookie')?.split(/; */).find(x=>x.startsWith('__Host-pf-'+name+'='))?.split('=')[1]
}
async function sign(secret,text){
  const key=await crypto.subtle.importKey('raw',bytes(secret),{name:'HMAC',hash:'SHA-256'},false,['sign'])
  return new Uint8Array(await crypto.subtle.sign('HMAC',key,bytes(text)))
}
const headers={'Cache-Control':'no-store','Referrer-Policy':'no-referrer'}
const json=(data,status=200)=>Response.json(data,{status,headers})
function redirect(target,cookies=[]){
  const h=new Headers({...headers,Location:target})
  for(const c of cookies)h.append('Set-Cookie',c)
  return new Response(null,{status:303,headers:h})
}
export async function oauth(req,env,send=fetch){
  const {pathname,origin,searchParams:q}=new URL(req.url)
  const enabled=p=>Boolean(env.PLAN_SECRET?.length>=32&&env[p.toUpperCase()+'_CLIENT_ID']&&env[p.toUpperCase()+'_CLIENT_SECRET'])
  if(pathname==='/auth/providers')return json(Object.keys(providers).filter(enabled))
  if(pathname==='/auth/finish'){
    if(req.method!=='POST'||req.headers.get('Origin')!==origin)return json({},403)
    const ticket=readCookie(req,'ticket')||''
    const [p,id,exp,mac]=ticket.split('.')
    if(!Object.hasOwn(providers,p)||!enabled(p)||!/^\d+$/.test(id)||!(Number(exp)>Date.now())||
      b64(await sign(env.PLAN_SECRET,`ticket:${p}.${id}.${exp}`))!==mac)return json({},401)
    const key=await sign(env.PLAN_SECRET,`vault:v1:${p}:${id}`)
    const out=json({provider:p,key:Array.from(key,b=>b.toString(16).padStart(2,'0')).join('')})
    out.headers.append('Set-Cookie',cookie('ticket','',0))
    return out
  }
  const route=pathname.match(/^\/auth\/(github|google)\/(start|callback)$/)
  if(!route||req.method!=='GET')return json({},404)
  const [,p,step]=route
  const fail=reason=>redirect('/?login='+reason,[cookie('flow','',0),cookie('ticket','',0)])
  if(!enabled(p))return fail('setup')
  const [authorize,token,profile]=providers[p]
  const client_id=env[p.toUpperCase()+'_CLIENT_ID'],redirect_uri=origin+'/auth/'+p+'/callback'
  if(step==='start'){
    const state=random(),verifier=random()
    const params=new URLSearchParams({client_id,redirect_uri,state,response_type:'code',
      scope:p==='google'?'openid':'read:user',code_challenge_method:'S256',
      code_challenge:b64(await crypto.subtle.digest('SHA-256',bytes(verifier)))})
    return redirect(authorize+'?'+params,[cookie('flow',[p,state,verifier].join('.'),600),cookie('ticket','',0)])
  }
  const [issuer,state,verifier]=(readCookie(req,'flow')||'').split('.')
  if(issuer!==p||!state||state!==q.get('state')||!verifier)return fail('state')
  if(!q.get('code'))return fail('cancelled')
  let stage='token'
  try{
    const h={Accept:'application/json','User-Agent':'Prepfolio'}
    const res=await send(token,{method:'POST',headers:{...h,'Content-Type':'application/x-www-form-urlencoded'},redirect:'manual',body:new URLSearchParams({
      client_id,client_secret:env[p.toUpperCase()+'_CLIENT_SECRET'],grant_type:'authorization_code',
      code:q.get('code'),code_verifier:verifier,redirect_uri})})
    if(!res.ok)return fail(stage)
    const auth=await res.json()
    if(!auth.access_token){
      if(auth.error==='incorrect_client_credentials')return fail('credentials')
      if(auth.error==='redirect_uri_mismatch')return fail('callback')
      if(auth.error==='bad_verification_code')return fail('code')
      return fail(stage)
    }
    stage='profile'
    const who=await send(profile,{headers:{...h,Authorization:'Bearer '+auth.access_token},redirect:'manual'})
    if(!who.ok)return fail(stage)
    const user=await who.json()
    const id=String(p==='google'?user.sub:user.id)
    if(!/^\d+$/.test(id))return fail(stage)
    const ticket=[p,id,Date.now()+90000].join('.')
    const mac=b64(await sign(env.PLAN_SECRET,'ticket:'+ticket))
    return redirect('/?login=finish',[cookie('flow','',0),cookie('ticket',ticket+'.'+mac,90)])
  }catch{return fail(stage)}
}
