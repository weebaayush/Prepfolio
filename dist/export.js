async function downloadBook(b){
 b.disabled=true
 try{
 if(!window.ExcelJS)await new Promise((yes,no)=>{let s=document.createElement('script');s.src='exceljs.min.js';s.onload=yes;s.onerror=no;document.body.appendChild(s)})
 const wb=new ExcelJS.Workbook(),url=(text,hyperlink)=>({text,hyperlink})
 function sheet(name,heads,widths,rows,choice){
 let ws=wb.addWorksheet(name,{views:[{state:'frozen',ySplit:1}],properties:{tabColor:{argb:'FF7649EC'}}})
 ws.columns=heads.map((header,i)=>({header,width:widths[i]}));ws.addRows(rows)
 ws.eachRow((row,i)=>{row.height=i===1?29:45;row.eachCell({includeEmpty:true},(cell,j)=>{cell.font={name:'Calibri',size:11,bold:i===1||j===1,color:{argb:i===1?'FFFFFFFF':cell.value?.hyperlink?'FF5B2EB9':'FF25213A'},underline:!!cell.value?.hyperlink};cell.fill={type:'pattern',pattern:'solid',fgColor:{argb:i===1?'FF503294':i%2?'FFF3EFFF':'FFFAFAFF'}};cell.alignment={vertical:'middle',wrapText:true,indent:1}})})
 ws.autoFilter={from:'A1',to:{row:1,column:heads.length}}
 if(choice)for(let i=2;i<=Math.max(101,rows.length+1);i++)ws.getCell(choice[0]+i).dataValidation={type:'list',allowBlank:true,formulae:['"'+choice[1].join(',')+'"']}
 return ws}
 const f=formula=>({formula}),m=summary()
 sheet('Roadmap',['Phase','Week','Task','Proof of work','Status'],[23,11,48,58,17],plan().flatMap(p=>p.tasks.map(t=>[sections[p.i],t.week,t.t,t.d,state.done[t.id]?'Done':'Open'])),['E',['Open','Active','Done']])
 sheet('Weekly',['Week','Starts','Phase','Focus','Planned hours','Logged hours'],[11,18,24,65,18,18],weekly())
 sheet('Problems',['ID','Problem','Difficulty','Stage','Pattern','Status','Solved on','Practice hint','Notes'],[11,47,15,19,26,14,17,55,35],bank.map(([id,t,d,p,u,h],i)=>[+id,url(t,u),d,stages[Math.floor(i/150)],p,state.solved[id]?'Solved':'Open',state.solved[id]||'',h,'']),['F',['Open','Retry','Solved']])
 for(let k of ['projects','apps']){let a=k==='apps';sheet(a?'Applications':'Projects',a?['Company','Role','Stage','Follow up','Notes']:['Project','Goal','Stage','Due','Notes'],[32,45,21,17,48],state[k].map(x=>[x.t,x.d,x.stage,x.date,x.notes]).concat(Array.from({length:10},()=>['','','','',''])),['C',a?jobstates:pstates])}
 sheet('Resources',['Resource','Study or apply'],[32,77],links.map(([n,u])=>[n,url(u,u)]))
 let dash=sheet('Overview',['Prepfolio','Preparation workbook'],[30,69],[['Name',state.name||'Guest'],['Goal',state.role],['Starting level',state.level],['Start',state.start],['Finish',plus(state.weeks*7-1)],['Weekly target',state.hours],['Tasks complete',f('COUNTIF(Roadmap!E2:E'+(m.total+1)+',"Done")')],['Roadmap progress',f('B8/COUNTA(Roadmap!C2:C'+(m.total+1)+')')],['Practice solves',f('COUNTIF(Problems!F2:F451,"Solved")')],['Hours logged',f('SUM(Weekly!F2:F'+(state.weeks+1)+')')],['Projects complete',f('COUNTIF(Projects!C2:C1001,"Complete")')],['Roles tracked',f('COUNTA(Applications!A2:A1001)')],['How to update','Use status dropdowns and log hours in Weekly. Edits in Excel stay in this copy.']]);dash.getCell('B9').numFmt='0%';wb.views=[{activeTab:6,firstSheet:0,x:0,y:0,width:18000,height:12000}]
 if(state.answers){
   const answers=state.answers
   sheet('Profile',['Question','Your answer'],[62,55],questions.map(([k,label])=>[label,answerLabel(answers[k])]).concat([['Starting pattern',pattern(answers)],['New problems planned',target(answers)]]))
   sheet('Routine',['Day','Hours','Focus','Activity'],[20,14,21,70],schedule(answers))
 }
 const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([await wb.xlsx.writeBuffer()],{type:'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'}));a.download='Prepfolio-'+state.role.replaceAll(' ','-').replace('/','')+'.xlsx';document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(a.href),30000);toast('Workbook generated')
 }catch(e){console.error(e);toast('Could not create the workbook. Reload and try again.')}finally{b.disabled=false}
}
