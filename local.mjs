import {oauth} from './oauth.mjs'
// Local development only. Reuse the Worker handler with Node's built-in SQLite.
import {createServer} from 'node:http'
import {DatabaseSync} from 'node:sqlite'
import {readFileSync,existsSync} from 'node:fs'
import {extname} from 'node:path'
import {api} from './worker.mjs'
const db=new DatabaseSync('local.sqlite')
if(!db.prepare("SELECT name FROM sqlite_master WHERE name='plans'").get()){
  db.exec(readFileSync('drizzle/0001_plans.sql','utf8'))
}
const adapter={prepare(sql){
  const q=db.prepare(sql)
  return {bind:(...args)=>({first:()=>q.get(...args),run:()=>({meta:q.run(...args)})})}
}}
const types={'.js':'text/javascript','.html':'text/html','.css':'text/css','.svg':'image/svg+xml','.woff2':'font/woff2'}
const server=createServer(async(req,res)=>{
  try{
    const url=new URL(req.url,'http://'+req.headers.host)
    if(url.pathname==='/api/plan'||url.pathname.startsWith('/auth/')){
      const opts={method:req.method,headers:req.headers}
      if(req.method==='PUT')Object.assign(opts,{body:req,duplex:'half'})
      const request=new Request(url,opts)
      const result=url.pathname.startsWith('/auth/')?await oauth(request,process.env):await api(request,adapter)
      const headers=Object.fromEntries(result.headers)
      if(headers['set-cookie'])headers['set-cookie']=result.headers.getSetCookie()
      res.writeHead(result.status,headers)
      return res.end(await result.text())
    }
    const file=url.pathname==='/'?'index.html':url.pathname.slice(1)
    if(!/^[a-zA-Z0-9_.-]+$/.test(file)||!types[extname(file)]||!existsSync('dist/'+file)){
      res.writeHead(404);return res.end()
    }
    res.writeHead(200,{'Content-Type':types[extname(file)],'Cache-Control':'no-store'})
    res.end(readFileSync('dist/'+file))
  }catch{res.writeHead(400);res.end()}
})
const index=process.argv.indexOf('--port')
const port=Number(index<0?process.env.PORT:process.argv[index+1])||8080
server.listen(port,process.env.HOST||'127.0.0.1',()=>console.log('Prepfolio at http://localhost:'+port))
