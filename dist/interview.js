// The plan stays untouched until the review screen is confirmed.
const days = ['Monday','Tuesday','Wednesday','Thursday','Friday','Saturday','Sunday']
const draftKey = 'prepfolio.interview.v2'
const questions = [
  ['name','What should we call you?', 'text','Optional. Answers appear in your workbook. When signed in, your confirmed plan syncs.'],
  ['stage','Where are you in your career?', ['Early college','Pre-final year','Final year','Graduate','Working professional']],
  ['goal','What do you want to land first?', ['Internship','Full-time job','Freelance client']],
  ['role','Which role are you preparing for?',Object.keys(profiles)],
  ['market','Where will you look for opportunities?', ['India','United States','Remote worldwide','Other markets']],
  ['level','How much can you build independently?', ['Beginner','Intermediate','Advanced'],'Pick Beginner for guided builds, Intermediate for solo projects or Advanced for production experience.'],
  ['language','Which language do you prefer for coding practice?', ['Python','JavaScript','TypeScript','C++','Java','C#','Go','SQL','Rust']],
  ['prior','How many coding problems have you solved so far?', 'count','A rough estimate is fine. This helps choose a starting pattern. It won’t check off individual problems.'],
  ['dsa','How confident are you with data structures and algorithms?', 'rating','1 means new to DSA. At 10, you can solve unfamiliar problems under time pressure.'],
  ['build','How confident are you building and deploying projects?', 'rating','1 means following a tutorial. At 10, you can release and maintain an app independently.'],
  ['speaking','How confident are you explaining your code?', 'rating','1 means you need notes. At 10, you can lead a technical interview discussion.'],
  ['project','Which project would you like to improve?', 'text','Optional. Enter an existing project title or leave blank for a role-specific idea.'],
  ['experience','What experience can you show?', ['Learning exercises','College or hackathon projects','Freelance work','Internship or job']],
  ['priority','What needs the most attention?', ['Balanced','DSA practice','Portfolio','Interviews']],
  ['start','When will you start?', 'date'],
  ['deadline','When do you want to be ready?', 'date','Use graduation or your next hiring deadline. We schedule 5–156 full weeks and keep spare days for review.'],
  ['weekday','How much time is free on each weekday?', 'hours','Hours per available day after classes, work, travel and sleep. Half hours are fine.'],
  ['weekend','How much time is free on each weekend day?', 'hours','Enter 0 to keep both weekend days free.'],
  ['rest','Which days should stay free?', 'days','Select any regular commitments or rest days. Leave all clear to use every available day.']
]
const dateOffset = (date, days) => {
  const d = new Date(date+'T12:00')
  d.setDate(d.getDate()+days)
  return iso(d)
}
function duration(a) {
  return Math.floor((Date.parse(a.deadline)-Date.parse(a.start)+86400000)/604800000)
}
function schedule(a) {
  const focus = {Balanced:'Review',Portfolio:'Build',Interviews:'Interview','DSA practice':'DSA'}[a.priority]
  const cycle = [focus==='Review'?'DSA':focus, 'Build','DSA', focus==='Interview'?'Interview':'Core', 'Review',focus,'Interview']
  let slot=0
  return days.map((day,i)=>{
    const h=a.rest.includes(day)?0:Number(i<5?a.weekday:a.weekend)
    if(!h) return [day,0,'Rest','No study scheduled']
    const theme=cycle[slot++]
    const work={
      Review:'Revisit a mistake and set next week’s target',
      Build:a.project || 'Build '+profiles[a.role][2],
      DSA:a.language+' · '+pattern(a),
      Core:'Practise '+profiles[a.role][1],
      Interview:a.speaking<6?'Record a short project walkthrough':'Practise a timed interview answer'
    }
    return [day,h,theme,work[theme]]
  })
}
const capacity = a => schedule(a).reduce((sum,row)=>sum+row[1],0)
function pattern(a) {
  if(a.dsa<5 || a.prior<30) return 'Arrays, strings and hash maps'
  if(a.dsa<8 || a.prior<120) return 'Trees, sliding windows and BFS'
  return 'Graphs and dynamic programming'
}
function target(a) {
  const share = {'DSA practice':.45,Portfolio:.18,Interviews:.3,Balanced:.25}[a.priority]
  return Math.min(450,Math.floor(capacity(a)*duration(a)*share/(a.dsa<5?1.5:1)))
}
function tailor(sets,a) {
  const role=profiles[a.role]
  const build=a.project||role[2]
  sets[0][2]=[pattern(a),'Solve in '+a.language+' and explain time and space costs']
  sets[0][3]=['Reserve '+capacity(a)+' study hours each week',a.stage.includes('year')||a.stage==='Early college'?'Mark exams and keep a catch-up block around classes':'Block practice time around work and personal commitments']
  sets[1][1]=['Practise in '+a.language,'Aim for '+target(a)+' new solves over this plan. Review one missed approach each week.']
  if(a.build<6) sets[1][2]=['Ship one small feature','Start from an example, rebuild it unaided and add one regression test']
  if(a.level==='Advanced') sets[1][0]=['Benchmark '+role[1],'Measure a bottleneck and document before and after results']
  if(a.project) {
    sets[2][0]=['Audit '+build,'Choose one unresolved user problem and define a release test']
    sets[2][1]=['Improve '+build,'Ship one change and record its effect on a user or performance metric']
  }
  if(a.build>=7) sets[2][2]=['Automate a release for '+build,'Run tests on each push and document how to roll back']
  sets[3][2]=['Tell a story from your '+a.experience.toLowerCase(),'Describe your decisions, trade-offs and one verifiable outcome']
  if(a.speaking<6) sets[3][3]=['Practise explaining '+build,'Record a two-minute demo, get peer feedback and repeat without notes']
  const advice={'India':'Check campus and off-campus criteria and closing dates','United States':'Check location and work authorization requirements on each posting','Remote worldwide':'Confirm eligible countries and time-zone overlap','Other markets':'Check location, language and eligibility for each role'}
  sets[4][1]=[a.goal+' shortlist · '+a.market,advice[a.market]]
  if(a.goal==='Freelance client') {
    sets[4][0]=['Write a one-page service offer','Show '+build+' with a scope, timeline and price']
    sets[4][2]=['Send tailored proposals','Record leads and next steps in Applications']
    sets[4][3]=['Review client replies','Follow up and refine your offer']
  } else if(a.goal==='Internship') sets[4][2]=['Apply for '+a.role+' internships','Include availability and a link to '+build]
  const weights={Balanced:null,'DSA practice':[0,.18,.55,.72,.88,1],Portfolio:[0,.14,.32,.75,.88,1],Interviews:[0,.1,.28,.48,.84,1]}
  return weights[a.priority]
}
function seed() {
  const hours=state.hours
  return {
    name:state.name,stage:'Pre-final year',goal:'Full-time job',role:state.role,
    market:'India',level:state.level,language:'Python',prior:Object.keys(state.solved).length,
    dsa:4,build:5,speaking:5,project:'',experience:'College or hackathon projects',
    priority:'Balanced',start:state.start,deadline:plus(state.weeks*7-1),
    weekday:Math.floor(hours/7),weekend:Math.min(16,(hours-5*Math.floor(hours/7))/2),rest:[],
    ...state.answers
  }
}
let draft
function readDraft(){
  if(account)return account.draft||null
  try{return JSON.parse(localStorage.getItem(draftKey))}catch{return null}
}
function stash(){
  if(account){account.draft=draft;return true}
  try{localStorage.setItem(draftKey,JSON.stringify(draft));return true}catch{return false}
}
function interview(){
  draft=readDraft()||{a:seed(),index:state.answers?questions.length:0}
  drawStep()
  $('dialog').showModal()
}
function answerLabel(v){
  return Array.isArray(v)?v.join(', ')||'None':String((v||v===0)?v:'Skipped')
}
function review(a){
  return `<div class="forecast"><b>${duration(a)} weeks · ${capacity(a)} h/week</b><p>${esc(a.role)} · ${esc(a.goal)} · ${esc(a.market)}</p>Start with ${esc(pattern(a).toLowerCase())}. Aim for ${target(a)} new problems. Your project will be ${esc(a.project||profiles[a.role][2])}.</div>
    <p>Existing logs and trackers are kept. Changed tasks start unchecked. Hours are linked to their original week start dates.</p>
    ${questions.map(([key,q],i)=>`<button type="button" class="answer" onclick="editAnswer(${i})"><span>${q}<b>${esc(answerLabel(a[key]))}</b></span>${icon('pencil')}</button>`).join('')}`
}
function editAnswer(i){
  draft.backKey=questions[i][0]
  draft.backValue=draft.a[draft.backKey]
  draft.editing=true
  jump(i)
}
function jump(i){
  if(i===questions.length){
    draft.editing=false
    delete draft.backKey
    delete draft.backValue
  }
  draft.index=i
  drawStep()
}
function inputFor(a,key,type){
  const v=a[key]
  if(Array.isArray(type))return type.map(x=>`<label class="pick"><input type="radio" name="value" value="${esc(x)}" ${v===x?'checked':''} required>${esc(x)}</label>`).join('')
  if(type==='days')return days.map(x=>`<label class="pick"><input type="checkbox" value="${x}" name="value" ${v.includes(x)?'checked':''}>${x}</label>`).join('')
  if(type==='rating')return '<div class="scores">'+Array.from({length:10},(_,i)=>`<label><input name="value" type="radio" value="${i+1}" ${+v===i+1?'checked':''} required><span>${i+1}</span></label>`).join('')+'</div>'
  const attrs={
    text:'type="text" maxlength="70" placeholder="Optional"',
    date:'type="date" required min="2020-01-01" max="2093-01-01"',
    count:'type="number" required min="0" max="100000"',
    hours:'type="number" required min="0" max="16" step="0.5"'
  }
  return `<input aria-labelledby="question" name="value" value="${esc(v)}" ${attrs[type]}>`
}
function drawStep(){
  const {a,index:i}=draft, n=questions.length, d=$('dialog')
  const [key,q,type,hint]=questions[i]||['','Review your plan']
  const final=i===n
  if(final){
    if(!a.start)return editAnswer(14)
    if(!(duration(a)>=5&&duration(a)<=156))return editAnswer(15)
  }
  d.setAttribute('aria-labelledby','question')
  d.onclose=()=>{d.removeAttribute('aria-labelledby');d.onclose=null;render()}
  d.innerHTML=`<section class="wizard">
    <div class="row"><strong class="expand">${final?'Your plan': 'Question '+(i+1)+' of '+n}</strong>
    <button type="button" aria-label="Close" onclick="this.closest('dialog').close()">${icon('x')}</button></div>
    <div class="track"><i style="width:${(final?n:i+1)*100/n}%"></i></div>
    <h2 id="question" tabindex="-1">${q}</h2>
    ${hint?'<p>'+hint+'</p>':''}
    <form><div role="group" aria-labelledby="question">${final?review(a):inputFor(a,key,type)}</div>
    <small id="feedback" aria-live="polite"></small>
    <div class="row actions"><button type="button" ${i||draft.editing?'':'disabled'} onclick="if(draft.editing)draft.a[draft.backKey]=draft.backValue;jump(${draft.editing?n:i-1})">Back</button>
    <button class="primary">${final?'Build my roadmap':i===n-1||draft.editing?'Review plan':'Continue'}</button></div></form>
    <div class="row"><small id="saved" class="expand"></small><button class="quiet" onclick="discardDraft()">Discard draft</button></div>
  </section>`
  const f=d.querySelector('form')
  function update(){
    if(!final){
      const data=new FormData(f)
      const val=data.get('value')
      if(type==='days') a[key]=data.getAll('value')
      else if(['count','rating','hours'].includes(type)&&val!=='') a[key]=Number(val)
      else a[key]=val
    }
    $('#saved').textContent=stash()?(account?'Draft kept until sign-out':'Draft saved on this device'):'Draft storage unavailable'
    $('#feedback').textContent=type==='days'?capacity(a)+' hours per week':''
  }
  f.oninput=update
  f.onsubmit=e=>{
    e.preventDefault()
    update()
    if(final){
      if(!a.start)return editAnswer(14)
      if(!(duration(a)>=5&&duration(a)<=156))return editAnswer(15)
      if(capacity(a)<1||capacity(a)>80)return editAnswer(18)
      const invalid=questions.findIndex(([k,,t])=>{
        if(t==='hours')return a[k]===''||a[k]<0||a[k]>16||!Number.isInteger(a[k]*2)
        if(t==='count')return !Number.isInteger(a[k])||a[k]<0||a[k]>100000
        return false
      })
      if(invalid!==-1)return editAnswer(invalid)
      Object.assign(state,{name:a.name.trim(),role:a.role,level:a.level,start:a.start,weeks:duration(a),hours:capacity(a),answers:a,configured:true})
      save()
      if(!warning)try{if(account)delete account.draft;else localStorage.removeItem(draftKey)}catch{}
      phase=current()
      d.close()
      go('Roadmap')
      return
    }
    if(type==='text')a[key]=a[key].trim()
    if(key==='deadline'&&!(duration(a)>=5&&duration(a)<=156)){
      $('#feedback').textContent='Choose a date between '+fmt(dateOffset(a.start,34))+' and '+fmt(dateOffset(a.start,1097))+'.'
      return
    }
    if(type==='days'&&(capacity(a)<1||capacity(a)>80)){
      $('#feedback').textContent='Choose 1–80 hours per week. Adjust rest days or go back to change hours.'
      return
    }
    if(draft.editing&&key==='start'&&!(duration(a)>=5&&duration(a)<=156)){
      draft.editing=false
      return jump(15)
    }
    jump(draft.editing?n:i+1)
  }
  lucide.createIcons()
  $('#saved').textContent=stash()?(account?'Draft kept until sign-out':'Draft saved on this device'):'Draft storage unavailable'
  if(type==='days')$('#feedback').textContent=capacity(a)+' hours per week'
  d.scrollTop=0
  $('#question').focus({preventScroll:true})
}
function discardDraft(){
  if(!confirm('Discard these answers? Your current plan will stay unchanged.'))return
  try{if(account)delete account.draft;else localStorage.removeItem(draftKey)}catch{}
  $('dialog').close()
  render()
}
