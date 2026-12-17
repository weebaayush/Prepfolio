import {oauth} from './oauth.mjs'
// Only an opaque credential and encrypted data cross the network.
const hex = bytes => Array.from(bytes,x=>x.toString(16).padStart(2,'0')).join('')
async function accountId(token){
  return hex(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(token))))
}
function reply(status,data={}){
  return Response.json(data,{status,headers:{'Cache-Control':'private, no-store','X-Content-Type-Options':'nosniff'}})
}
export async function api(request,db){
  const url=new URL(request.url)
  if(url.pathname!=='/api/plan')return reply(404)
  if(request.headers.has('Origin')&&request.headers.get('Origin')!==url.origin)return reply(403)
  const token=request.headers.get('X-Plan-Token')||''
  if(!/^[0-9a-f]{64}$/.test(token))return reply(401)
  const id=await accountId(token)
  try{
    if(request.method==='GET'){
      const row=await db.prepare('SELECT revision,payload FROM plans WHERE account=?').bind(id).first()
      return row?reply(200,row):reply(404)
    }
    if(request.method!=='PUT' && request.method!=='DELETE')return reply(405)
    const v=request.headers.get('X-Plan-Revision')
    if(!v||!/^\d{1,12}$/.test(v))return reply(400)
    const rev=Number(v)
    if(request.method==='DELETE'){
      const result=await db.prepare('DELETE FROM plans WHERE account=? AND revision=?').bind(id,rev).run()
      return result.meta.changes?reply(200,{deleted:true}):reply(409)
    }
    if(Number(request.headers.get('content-length'))>262144)return reply(413)
    const reader=request.body?.getReader()
    if(!reader)return reply(400)
    let data='', decoder=new TextDecoder()
    for(;;){
      const {value,done}=await reader.read()
      if(done)break
      data+=decoder.decode(value,{stream:true})
      if(data.length>262144){await reader.cancel();return reply(413)}
    }
    data+=decoder.decode()
    if(data.length<40||data.length>262144||!/^[A-Za-z0-9+/]+=*$/.test(data))return reply(400)
    const result=rev===0
      ? await db.prepare('INSERT OR IGNORE INTO plans(account,payload) VALUES(?,?)').bind(id,data).run()
      : await db.prepare('UPDATE plans SET payload=?, revision=revision+1 WHERE account=? AND revision=?').bind(data,id,rev).run()
    return result.meta.changes?reply(200,{revision:rev+1}):reply(409)
  }catch{return reply(503)}
}
export default {
  fetch(request,env){
    if(new URL(request.url).pathname.startsWith('/auth/'))return oauth(request,env)
    if(new URL(request.url).pathname.startsWith('/api/'))return api(request,env.DB)
    return env.ASSETS.fetch(request)
  }
}
