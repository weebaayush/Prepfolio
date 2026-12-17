function toggleTheme(){
  const dark=document.documentElement.dataset.theme!=='dark'
  try{localStorage.setItem('pf-theme',dark?'dark':'light')}catch{}
  applyTheme(dark)
}
function applyTheme(dark){
  document.documentElement.dataset.theme=dark?'dark':'light'
  $('#theme').innerHTML=icon(dark?'sun':'moon')
  $('#theme').setAttribute('aria-pressed',String(dark))
  lucide.createIcons()
}
function logActivity(){
  const counts=state.activity??={}
  counts[today()]=(counts[today()]||0)+1
}
function activityDays(s){
  const counts={...s.activity}
  for(const [id,date] of Object.entries(s.solved)){
    if(s.imported?.[id]===date)continue
    counts[date]=(counts[date]||0)+1
  }
  return counts
}
function stats(counts,now){
  const dates=Object.keys(counts).filter(d=>counts[d]>0&&d<=now&&/^\d{4}-\d{2}-\d{2}$/.test(d)).sort()
  let best=0,run=0,last
  for(const d of dates){
    run=last&&dateOffset(last,1)===d?run+1:1
    best=Math.max(best,run)
    last=d
  }
  return {best,current:last===now||last===dateOffset(now,-1)?run:0,days:dates.length}
}
function heatmap(counts,heading){
  const daysBack=181
  const cells=Array.from({length:daysBack+1},(_,i)=>{
    const date=dateOffset(today(),i-daysBack),n=counts[date]||0
    return `<i data-level="${Math.min(n,4)}" title="${fmt(date)} · ${n}" aria-label="${fmt(date)} · ${n}"></i>`
  })
  return `<div class="mapTitle"><b>${heading}</b><small>26 weeks · through today</small></div><div class="heat">${cells.join('')}</div>
    <div class="legend">Less <i></i><i data-level="1"></i><i data-level="2"></i><i data-level="3"></i><i data-level="4"></i> More</div>`
}
function streakCard(){
  const counts=activityDays(state),s=stats(counts,today())
  return `<section class="card activityCard"><div class="row"><h2 class="expand">Study streak</h2>${icon('flame')}</div>
    <div class="figures"><div><strong>${s.current}</strong>Current days</div><div><strong>${s.best}</strong>Best streak</div><div><strong>${s.days}</strong>Active days</div></div>
    ${heatmap(counts,'Study activity')}
    <small>Counts task completions, manual solves and increases in logged hours. Imported files have no verified solve date. Your streak stays active through today if you studied yesterday.</small></section>`
}
function solutionMatches(tree){
  const slugs=new Map(bank.map(([id,,,,url])=>[url.split('/problems/')[1].split('/')[0],id]))
  const valid=new Set(slugs.values()),ids=new Set()
  for(const {path,type} of tree){
    if(type!=='blob'||!/[.](py|java|cpp|cc|c|js|ts|go|rs|cs|rb|php|swift|kt|sql|scala|dart|mjs|cxx)$/i.test(path))continue
    for(const part of path.split('/').slice(-2)){
      const slug=part.toLowerCase().replace(/\.[^.]+$/,'').replace(/[^a-z0-9]+/g,'-').replace(/-$/,'')
      const m=slug.match(/^0*(\d+)-(.+)$/)
      if(slugs.has(slug))ids.add(slugs.get(slug))
      else if(m&&valid.has(m[1])&&(!slugs.has(m[2])||slugs.get(m[2])===m[1]))ids.add(m[1])
    }
  }
  return [...ids]
}
function summarizeEvents(events){
  const days={},repos=new Set(),types={}
  for(const event of events){
    if(!['PushEvent','PullRequestEvent','IssuesEvent','PullRequestReviewEvent'].includes(event.type))continue
    const day=iso(new Date(event.created_at))
    days[day]=(days[day]||0)+1
    repos.add(event.repo.name)
    types[event.type]=(types[event.type]||0)+1
  }
  return {days,types,repos:repos.size}
}
async function githubData(path){
  const res=await fetch('https://api.github.com/'+path,{credentials:'omit',signal:AbortSignal.timeout(15000)})
  if(!res.ok)throw Error(res.status===404?'Check the username and public repository name.':res.status===403||res.status===429?'GitHub request limit reached. Retry later.':'GitHub could not load this data.')
  return res.json()
}
const fetching=new WeakSet()
let fetchError=''
async function refreshActivity(automatic=false){
  const s=state,link=s.github
  if(!link||fetching.has(s)||automatic&&(sending||dirty||$('dialog').open))return
  fetching.add(s)
  fetchError=''
  if(page==='Activity')render()
  let errors=[],added=0
  try{
    try{
      const events=await githubData('users/'+link.user+'/events/public?per_page=100')
      if(s.github!==link||state!==s)return
      link.report=summarizeEvents(events)
      link.checked=Date.now()
    }catch(e){errors.push(e.message)}
    if(link.repo&&state===s&&s.github===link){
      try{
        const path='repos/'+link.user+'/'+link.repo
        const meta=await githubData(path)
        const result=await githubData(path+'/git/trees/'+encodeURIComponent(meta.default_branch)+'?recursive=1')
        if(s.github!==link||state!==s)return
        const ids=solutionMatches(result.tree)
        link.matches=ids.length
        link.partial=Boolean(result.truncated)
        link.importTime=Date.now()
        s.imported??={}
        for(const id of ids)if(!s.solved[id]&&!s.ignoreImport?.[id]){
          added++
          s.solved[id]=today()
          s.imported[id]=s.solved[id]
        }
      }catch(e){errors.push('Solutions · '+e.message)}
    }
    if(s.github!==link||state!==s)return
    fetchError=errors.join(' ')
    if(!automatic||added||!account)save()
  }finally{
    fetching.delete(s)
    if(state===s&&page==='Activity')render()
    if(state===s&&page==='DSA practice')filter(true)
  }
}
const checkedAt=new WeakMap()
function autoActivity(){
  fetchError=''
  if(state.github&&Date.now()-Math.max(checkedAt.get(state)||0,state.github.checked||0)>=3600000){
    checkedAt.set(state,Date.now())
    refreshActivity(true)
  }
}
function connectActivity(e){
  e.preventDefault()
  const data=new FormData(e.target)
  const user=data.get('user').trim(),repo=data.get('repo').trim()
  if(!/^[a-z\d][a-z\d-]{0,38}$/i.test(user)||repo&&!/^[a-z\d_-][a-z\d_.-]{0,99}$/i.test(repo))return toast('Use a GitHub handle and repository name without URLs.')
  checkedAt.set(state,Date.now())
  state.github={user,repo}
  save()
  refreshActivity()
}
function unlink(){
  delete state.github
  fetchError=''
  save()
  render()
}
function markSolve(id,on){
  state.ignoreImport??={}
  if(on){
    state.solved[id]=today()
    delete state.ignoreImport[id]
  }else{
    if(state.imported?.[id])state.ignoreImport[id]=true
    delete state.solved[id]
  }
  if(state.imported)delete state.imported[id]
  save()
  filter(true)
}
function activityView(){
  const link=state.github,r=link?.report,t=r?.types,busy=fetching.has(state)
  const stamp=n=>n?new Date(n).toLocaleString():'Waiting for data'
  return `<h1>Activity</h1><p>Follow your study habits and public coding activity.</p>
    ${streakCard()}
    <section class="card activityCard"><h2>GitHub contributions</h2>
    ${r?`<p>${esc(link.user)} · ${stamp(link.checked)}</p>
      <div class="figures"><div><strong>${t.PushEvent||0}</strong>Push events</div><div><strong>${(t.PullRequestEvent||0)+(t.PullRequestReviewEvent||0)}</strong>PR events</div><div><strong>${r.repos}</strong>Repositories</div></div>
      ${heatmap(r.days,'Public activity')}
      <small>Push, issue, pull request and review events from the latest 100 public events returned by GitHub. This excludes private work and may lag.</small>`:''}
    <h3>Automatic LeetCode tracking</h3>
    <p>Sync a public GitHub repository where you save accepted LeetCode solutions. Files such as 0001-two-sum/solution.py mark matching problems in the 450-question bank. File matches are estimates, not acceptance checks.</p>
    ${link?.repo?`<p><b>${link.matches??0} matching problems</b> · ${stamp(link.importTime)} ${link.partial?' · Partial repository tree':''}</p>`:''}
    <form onsubmit="connectActivity(event)">
      ${field('user','GitHub username',link?.user||'','required placeholder="username"')}
      ${field('repo','Public solutions repository (optional)',link?.repo||'','placeholder="leetcode-solutions"')}
      <small>Requests go directly to GitHub on open and hourly while active. Disconnect to stop updates. Imported solves stay in your tracker.</small>
      <button class="primary" ${busy?'disabled':''}>${busy?'Refreshing…':link?'Update and refresh':'Connect public activity'}</button>
    </form>${link?btn('Disconnect','unlink()','','quiet'):''}
    <p role="status">${esc(fetchError)}</p></section>`
}
