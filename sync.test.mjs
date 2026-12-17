import assert from 'node:assert/strict'
import { DatabaseSync } from 'node:sqlite'
import { readFileSync } from 'node:fs'
import { api } from './worker.mjs'
const db=new DatabaseSync(':memory:')
db.exec(readFileSync('drizzle/0001_plans.sql','utf8'))
const adapter={prepare(sql){
  const q=db.prepare(sql)
  return {bind:(...args)=>({first:()=>q.get(...args),run:()=>({meta:q.run(...args)})})}
}}
const url='https://plan.test/api/plan'
const mockFetch=(path,params)=>api(new Request(new URL(path,url),params),adapter)
const stub={addEventListener(){}}
const {identity,newKey,exchange,seal,unlock}=Function('window','document','fetch',
  readFileSync('dist/cloud.js','utf8')+'\nreturn {identity,newKey,exchange,seal,unlock}')(stub,stub,mockFetch)
const key=newKey(),one=await identity(key),two=await identity(key),other=await identity(newKey())
const plan={name:'test★',apps:[],done:{},custom:[],role:'Game Developer'}
const data=await seal(one.key,JSON.stringify(plan))
assert.notEqual(data,await seal(one.key,JSON.stringify(plan)))
assert.equal((await mockFetch('/api/plan',{})).status,401)
assert.equal((await mockFetch('/api/plan',{headers:{Origin:'https://other.test','X-Plan-Token':one.token}})).status,403)
assert.equal((await exchange(one,'PUT',data)).revision,1)
await assert.rejects(exchange(other,'GET'),/No plan/)
await assert.rejects(exchange(other,'PUT','a'.repeat(262145)),/too large/)
const record=await exchange(two,'GET')
assert.deepEqual(await unlock(two.key,record.payload),plan)
await assert.rejects(unlock(other.key,record.payload))
await assert.rejects(unlock(two.key,record.payload.slice(4)))
assert.ok(!JSON.stringify(db.prepare('SELECT * FROM plans').all()).includes(one.token))
one.rev=two.rev=1
assert.equal((await exchange(one,'PUT',await seal(one.key,'{}'))).revision,2)
await assert.rejects(exchange(two,'PUT',data),/Another device/)
await assert.rejects(exchange(two,'DELETE'),/Another device/)
two.rev=2
assert.ok((await exchange(two,'DELETE')).deleted)
await assert.rejects(exchange(one,'GET'),/No plan/)
console.log('Passed account isolation, encryption, tamper checks, limits, revision conflicts and deletion.')
