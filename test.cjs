// Run with node test.cjs from the project root. No package installation required.
const assert = require('node:assert/strict')
const fs = require('node:fs')
const ExcelJS = require('./dist/exceljs.min.js')
let file
const storage = new Map()
const localStorage = {getItem:k=>storage.get(k),setItem:(k,v)=>storage.set(k,v)}
const document = {body:{append(){}},createElement:()=>({click(){},remove(){}})}
const window = {ExcelJS}
const URL = {createObjectURL:blob=>{file=blob;return 'test'}}
const sources = ['catalog','app','interview','export'].map(n=>fs.readFileSync('dist/'+n+'.js','utf8')).join('\n')
const api = Function('window','document','localStorage','ExcelJS','URL','setTimeout',sources+
  '\ntoast=()=>{};return {state,profiles,seed,capacity,duration,pattern,plan,weekly,schedule,target,downloadBook,review,questions}')(
    window,document,localStorage,ExcelJS,URL,()=>{})
async function workbook(){
  file=null
  await api.downloadBook({})
  assert.ok(file)
  const book=new ExcelJS.Workbook()
  await book.xlsx.load(await file.arrayBuffer())
  return book
}
async function test(){
  const {state,seed,capacity,duration,plan,weekly,schedule}=api
  state.done['Software Engineer00']=true
  state.solved[1]='2026-01-01'
  assert.equal(plan()[0].count,1)
  assert.equal((await workbook()).worksheets.length,7)
  const a={...seed(),weekday:2.5,weekend:4.5,prior:25,dsa:3,project:"Sam's <demo>",goal:'Internship',market:'United States',rest:['Monday']}
  assert.equal(capacity(a),19)
  assert.equal(schedule(a)[0][1],0)
  assert.equal(duration(a),24)
  assert.equal(api.capacity({...a,weekend:0,weekday:0}),0)
  assert.equal(api.duration({...a,start:'2028-02-01',deadline:'2028-03-06'}),5)
  assert.ok(!api.review(a).includes('<demo>'))
  Object.assign(state,{answers:a,hours:capacity(a)})
  assert.equal(plan()[0].count,1)
  assert.equal(Object.keys(state.solved).length,1)
  assert.ok(plan()[2].tasks[0].t.includes(a.project))
  assert.ok(plan()[4].tasks[1].t.includes(a.market))
  const book=await workbook()
  assert.equal(book.worksheets.length,9)
  assert.equal(book.getWorksheet('Routine').getCell('B2').value,0)
  assert.equal(book.getWorksheet('Profile').rowCount,api.questions.length+3)
  assert.equal(book.getWorksheet('Problems').rowCount,451)
  assert.equal(book.getWorksheet('Weekly').getCell('E2').value,19)
  assert.equal(book.getWorksheet('Overview').getCell('B9').formula,'B8/COUNTA(Roadmap!C2:C21)')
  for(const role of Object.keys(api.profiles))for(const weeks of [5,24,156])for(const priority of ['Balanced','Portfolio','DSA practice','Interviews']){
    state.role=a.role=role
    a.priority=priority
    state.weeks=weeks
    a.deadline=new Date(Date.parse(a.start)+(weeks*7-1)*86400000).toISOString().slice(0,10)
    const phases=plan()
    assert.equal(phases[4].end,weeks)
    assert.equal(weekly().length,weeks)
    assert.ok(phases.every(p=>p.first<=p.end&&p.tasks.every(t=>t.week>=p.first&&t.week<=p.end)))
  }
  console.log('Passed 84 plan combinations, legacy progress checks and both workbook formats.')
}
test().catch(e=>{console.error(e);process.exitCode=1})
