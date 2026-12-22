import {collectKorea} from './korea.mjs'
import fs from 'node:fs'
const end=new Date(Date.now()+32400000).toISOString().slice(0,10)
const read=s=>JSON.parse(s.replace(/^window\.archive=/,''))
const sources=[],extra=JSON.parse(fs.readFileSync('history.json'))
let snapshot=read(fs.readFileSync('data.js','utf8')),rows=snapshot.rows
async function get(url){
 const r=await fetch(url,{signal:AbortSignal.timeout(22000),headers:{Accept:'text/html, application/rss+xml, application/json;q=0.9, */*;q=0.8'}})
 if(!r.ok||new URL(r.url).hostname.replace(/^www\./,'')!==new URL(url).hostname.replace(/^www\./,''))throw Error('HTTP '+r.status)
 return r.text()
}
async function run(name,fn){try{await fn();sources.push(name)}catch(e){console.warn(name,e.message)}}
const norm=u=>u.replace(/([?&])(?:utm_[^&]+|input=[^&]+|section=[^&]+)/g,'').replace('/amp/view/','/view/')
const known=new Set(extra.flatMap(x=>[x[4],...(x[8]||[]).map(l=>l[0])]).map(norm))
const compact=t=>t.toLowerCase().replace(/\[[^\]]+\]|\(종합[^)]*\)|[\s\p{P}]/gu,'')
function add(x){
 if(x[1]==='개인정보 유출 사업자 16곳'||/한화오션 거제.*압수수색/.test(x[1]))return
 if(!x[3]&&/수자원공사|소노스테이션/.test(x[1]))x[3]='대한민국'
 if(!x[4]?.startsWith('https://')||!x[5]||x[5]<'2020-01-01'||x[5]>end)return
 let found=extra.find(r=>norm(r[4])===norm(x[4])&&r[1]===x[1])
 if(!found&&!known.has(norm(x[4]))){
 let title=compact(x[1])
 let possible=extra.filter(r=>r[3]===x[3]&&r[2]===x[2]&&Math.abs(Date.parse(r[5])-Date.parse(x[5]))<=10*86400000&&
 (compact(r[1])===title||r[3]==='대한민국'&&compact(r[1]).length>=4&&title.includes(compact(r[1]))&&!/재차|추가 유출|두 번째|또다시|재발/.test(x[1])))
 if(possible.length===1)found=possible[0]
 else{found=x;extra.push(x);known.add(norm(x[4]))}
 }
 if(!found)return
 for(let [u,day] of [[x[4],x[5]],...x[8]||[]]){
 if(!u.startsWith('https://')||known.has(norm(u)))continue
 ;(found[8]??=[]).push([u,day]);known.add(norm(u))
 }
}
for(let x of snapshot.extra||[])if(!x[7])add(x)
await run('이전 기록',async()=>{
 let old=read(await get('https://leejinho970715-star.github.io/hacking_list/data.js'))
 for(let x of old.extra||[])if(!x[7])add(x)
 if(old.rows.length>=rows.length)rows=old.rows
})
const clean=s=>s.replace(/<!\[CDATA\[|\]\]>/g,'').replace(/<[^>]*>/g,' ').replace(/&amp;/g,'&').replace(/&#0?39;/g,"'").replace(/&quot;/g,'"').replace(/\s+/g,' ').trim()
const date=s=>new Date(s).toISOString().slice(0,10)
async function verify(url){try{let s=await get(url);return s.length>1200&&/<h1|<article|og:title/i.test(s)&&!/not found|access denied|페이지를 찾을 수/i.test(s.match(/<title>[^<]+/i)?.[0]||'')}catch{return false}}
async function singapore(){
 let s=(await get('https://www.pdpc.gov.sg/all-commissions-decisions')).replaceAll('\\','')
 let links=[...s.matchAll(/"url":"(\/organisations\/regulations-decisions\/enforcement-decisions\/breach-of-the-protection-obligation-by-[a-z0-9-]+)"/g)]
 for(let [,path] of links.slice(0,5)){
 let url='https://www.pdpc.gov.sg'+path
 if(known.has(url))continue
 let html=await get(url),body=clean(html.split('</h1>')[1]?.split('Discover More')[0]||''),stamp=body.match(/Published on (\d+ \w+ 20\d\d)/)?.[1]
 if(stamp&&/ransomware|unauthorised access|data breach|exfiltrat/i.test(body))add([null,clean(html.match(/<h1[^>]*>(.*?)<\/h1>/)?.[1]||'').replace(/^.*Obligation by /,''),'개인정보 유출','싱가포르',url,date(stamp+' UTC'),'당국 조사'])
 }}
const regions=new Intl.DisplayNames('ko',{type:'region'})
const codes='KR US JP CN GB DE FR IN CA AU NZ ID SG IT NL ES UA BR MX ZA PH SE CH TW HK PL BE TH VN IL IR TR RU AR MY PK BD AE SA NG AT FI DK NO IE PT'.split(' ')
const en=new Intl.DisplayNames('en',{type:'region'})
function locate(title){
 if(extra.some(x=>x[3]==='대한민국'&&x[1].length>=4&&title.includes(x[1])))return '대한민국'
 if(/웅진씽크빅|서울대 텝스|동성제약|포스코이앤씨|티머니모빌리티|현대차증권|투어비스|카카오|네이버|SK텔레콤|LG유플러스|한국전력|국내 기업|국내 병원|South Korean?/i.test(title))return '대한민국'
 if(/Polish energy/.test(title))return '폴란드'
 const hits=codes.filter(c=>title.includes(regions.of(c))||new RegExp('\\b'+en.of(c)+'\\b','i').test(title))
 return hits.length===1?regions.of(hits[0]):null
}
async function news(feed){
 let s=await get(feed)
 if(!s.includes('<item>'))throw Error('RSS 형식')
 for(let part of s.split('<item>').slice(1)){
 let tag=k=>clean(part.split('<'+k+'>')[1]?.split('</'+k+'>')[0]||''),title=tag('title'),url=tag('link'),stamp=tag('pubDate')
 if(!stamp||known.has(url)||!/^https:\/\/www\.(boannews\.com\/news\/articleView\.html\?idxno=\d+|bleepingcomputer\.com\/news\/security\/[\w-]+\/)$/.test(url))continue
 if(/업무과실|의심|주장|의혹|예방|경고|훈련|보고서|정책|통계|가능성|전망|세미나|위험|대비|claims|alleged|warns|could|may have|suspected|how to/i.test(title))continue
 if(!/개인정보 유출|고객정보 유출|해킹 피해|랜섬웨어 피해|해킹으로|confirms .*attack|discloses .*breach|suffers .*attack|hit by .*attack|breach (affects|impacts|exposes)|stolen in .*attack/i.test(title))continue
 if(!await verify(url))continue
 add([null,title,/ransomware|랜섬웨어/i.test(title)?'랜섬웨어':/개인정보|고객정보/.test(title)?'개인정보 유출':/breach|유출/i.test(title)?'데이터 유출':null,locate(title),url,date(stamp)])
 }}
await Promise.all([run('워싱턴주',async()=>{
 let d=JSON.parse(await get('https://data.wa.gov/resource/sb4j-ca4h.json?$limit=50000'))
 let fresh=d.filter(x=>x.databreachcause==='Cyberattack'&&x.id&&x.datesubmitted?.slice(0,10)<=end&&(x.datestart||x.datesubmitted)>='2020'&&(x.datestart||x.datesubmitted).slice(0,10)<=end).map(x=>[x.datestart?.slice(0,10),x.name,x.cyberattacktype,x.id,x.datesubmitted.slice(0,10),x.washingtoniansaffected])
 if(fresh.length<900)throw Error('Incomplete feed')
 rows=fresh
}),collectKorea({get,add,run,clean,known,date,locate,end}),run('싱가포르 PDPC',singapore),run('보안뉴스',()=>news('https://cdn.boannews.com/rss/gn_rss_allArticle.xml')),run('BleepingComputer',()=>news('https://www.bleepingcomputer.com/feed/'))])
if(!sources.includes('이전 기록')||sources.length<2)throw Error('Keep last deployment')
console.log(sources,rows.length,extra.length)
fs.writeFileSync('data.js','window.archive='+JSON.stringify({end,rows,extra,sources:sources.slice(1)}))