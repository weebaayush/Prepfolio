import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {oauth} from './oauth.mjs'
const origin='https://example.test'
const req=(path,opt={})=>new Request(origin+path,opt)
const env={PLAN_SECRET:'test-only'.repeat(5)}
assert.deepEqual(await (await oauth(req('/auth/providers'),env)).json(),[])
const keys=[]
for(const provider of ['google','github']){
  const root='/auth/'+provider
  const ready={...env,[provider.toUpperCase()+'_CLIENT_ID']:'test',[provider.toUpperCase()+'_CLIENT_SECRET']:'mock'}
  assert.deepEqual(await (await oauth(req('/auth/providers'),ready)).json(),[provider])
  const start=await oauth(req(root+'/start'),ready)
  const dest=new URL(start.headers.get('location'))
  const cookie=start.headers.getSetCookie()[0].split(';')[0]
  assert.equal(dest.searchParams.get('redirect_uri'),origin+root+'/callback')
  const bad=await oauth(req(root+'/callback?code=test&state=bad',{headers:{cookie}}),ready)
  assert.equal(bad.headers.get('location'),'/?login=state')
  const cb=req(root+'/callback?code=test&state='+dest.searchParams.get('state'),{headers:{cookie}})
  const rejected=await oauth(cb,ready,async()=>Response.json({error:'incorrect_client_credentials'}))
  assert.equal(rejected.headers.get('location'),'/?login=credentials')
  const blocked=await oauth(cb,ready,async(url,init)=>init.body?Response.json({access_token:'mock'}):new Response(null,{status:403}))
  assert.equal(blocked.headers.get('location'),'/?login=profile')
  const callback=await oauth(cb,ready,async(url,init)=>{
    assert.equal(init.redirect,'manual')
    if(init.body){
      assert.equal(init.headers['Content-Type'],'application/x-www-form-urlencoded')
      const digest=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(init.body.get('code_verifier')))
      assert.equal(Buffer.from(digest).toString('base64url'),dest.searchParams.get('code_challenge'))
      return Response.json({access_token:'test-only'})
    }
    assert.equal(init.headers.Authorization,'Bearer test-only')
    return Response.json({sub:'100',id:100})
  })
  assert.equal(callback.headers.get('location'),'/?login=finish')
  const ticket=callback.headers.getSetCookie()[1].split(';')[0]
  const finish=(cookie,domain=origin)=>oauth(req('/auth/finish',{method:'POST',headers:{cookie,Origin:domain}}),ready)
  assert.equal((await finish(ticket,'https://unrelated.test')).status,403)
  assert.equal((await finish(ticket+'x')).status,401)
  const key=(await (await finish(ticket)).json()).key
  assert.match(key,/^[a-f0-9]{64}$/)
  assert.equal((await (await finish(ticket)).json()).key,key)
  keys.push(key)
}
assert.notEqual(...keys)
const source=['catalog','app','interview','activity','coach'].map(n=>readFileSync('dist/'+n+'.js','utf8')).join('\n')
const app=Function('localStorage',source+'\nreturn {stats,solutionMatches,summarizeEvents,activityDays,parseMilestones,milestones,profiles,state,plan}')({getItem(){return null}})
assert.deepEqual(app.stats({'2028-02-28':1,'2028-02-29':1,'2028-03-01':1},'2028-03-02'),{best:3,current:3,days:3})
assert.equal(app.stats({'2026-12-01':1},'2026-12-10').current,0)
assert.deepEqual(app.solutionMatches(['0001-two-sum/solution.py','two-sum.js','0217-contains-duplicate/README.md','217-contains-duplicate.cpp','junk.js'].map(path=>({type:'blob',path}))),['1','217'])
assert.deepEqual(app.activityDays({solved:{1:'2026-12-01',2:'2026-12-02'},imported:{1:'2026-12-01'}}),{'2026-12-02':1})
const report=app.summarizeEvents(['PushEvent','WatchEvent','PullRequestEvent'].map(type=>({type,created_at:new Date().toISOString(),repo:{name:'sample'}})))
assert.equal(report.repos,1)
assert.equal(report.types.PushEvent,1)
assert.equal(report.types.WatchEvent,undefined)
assert.throws(()=>app.parseMilestones('[]'))
for(const role of Object.keys(app.profiles)){
  const tasks=app.milestones({...app.state,role},'interview')
  assert.equal(app.parseMilestones(JSON.stringify(tasks)).length,5)
  assert.ok(tasks[3].t.includes(role))
}
console.log('Passed OAuth flow simulations, state and ticket rejection, streaks, GitHub matches and offline generation.')

// Simulate first-use consent and a returning browser against an encrypted plan.
const elements={'dialog':new EventTarget(),'#createSocial':{},'#stayGuest':{}}
elements.dialog.close=()=>elements.dialog.dispatchEvent(new Event('close'))
let row,opened
const mockFetch=async(path,opts)=>{
  if(path==='/auth/finish')return Response.json({provider:'github',key:keys[1]})
  assert.equal(path,'/api/plan')
  if(opts.method==='GET')return row?Response.json(row):Response.json({}, {status:404})
  assert.equal(opts.method,'PUT')
  assert.equal(opts.headers['X-Plan-Revision'],'0')
  row={revision:1,payload:opts.body}
  return Response.json({revision:1})
}
const sessions=['cloud','session'].map(n=>readFileSync('dist/'+n+'.js','utf8')).join('\n')
const open=Function('document','window','fetch','$','setInterval','state','profiles','onOpen',sessions+`
  deviceSession=async()=>{}
  cloudPanel=()=>{}
  switchPlan=onOpen
  return openProvider`)(new EventTarget(),new EventTarget(),mockFetch,s=>elements[s],()=>{},{custom:[],done:{a:true},role:'test'},{test:true},(plan,user)=>{opened={plan,user}})
for(const action of ['#stayGuest','#createSocial']){
  const pending=open()
  for(let i=0;i<100&&!elements[action].onclick;i++)await new Promise(r=>setTimeout(r,5))
  elements[action].onclick()
  await pending
  if(action==='#stayGuest')assert.equal(row,undefined)
  for(const id of ['#stayGuest','#createSocial'])elements[id].onclick=null
}
assert.equal(opened.user.provider,'github')
assert.equal(opened.user.rev,1)
opened=null
await open()
assert.equal(opened.plan.done.a,true)
console.log('Passed social plan consent, creation and restore.')
