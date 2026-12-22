import fs from 'node:fs'
const end=new Date(Date.now()+32400000).toISOString().slice(0,10)
const r=await fetch('https://data.wa.gov/resource/sb4j-ca4h.json?$limit=50000')
if(!r.ok)throw Error(r.status)
let d=await r.json()
let rows=d.filter(x=>x.databreachcause==='Cyberattack'&&x.id&&x.datesubmitted?.slice(0,10)<=end&&(x.datestart||x.datesubmitted)>='2020'&&(x.datestart||x.datesubmitted).slice(0,10)<=end).map(x=>[x.datestart?.slice(0,10),x.name,x.cyberattacktype,x.id,x.datesubmitted.slice(0,10),x.washingtoniansaffected])
if(rows.length<900)throw Error('Incomplete feed')
fs.writeFileSync('data.js','window.archive='+JSON.stringify({end,rows}))
