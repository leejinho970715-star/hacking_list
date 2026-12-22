// Each listing must contain dated publisher records or a recognized official list.
export async function collectKorea({get,add,run,clean,known,date,locate,end}) {
function govparse(html){return [...html.matchAll(/pressReleaseView\.do\?newsId=(\d+)[^>]*>\s*<span class="text">\s*<strong>([\s\S]*?)<\/strong>([\s\S]*?)<span class="source">\s*<span>([\d.-]+)<\/span>\s*<span>([^<]+)/g)].map(([,id,title,lead,day,dept])=>[id,clean(title),clean(lead),day.replaceAll('.','-'),dept])}
const govt='https://www.korea.kr/briefing/pressReleaseList.do?repCodeType=dept&repCode='
const feeds=[
 ['개인정보위','개인정보보호위원회','C00019','https://pipc.go.kr/np/cop/bbs/selectBoardList.do?bbsId=BS074&mCode=C020010000'],
 ['과기정통부','과학기술정보통신부','A00033','https://www.msit.go.kr/bbs/list.do?sCode=user&mId=307&mPid=208&bbsSeqNo=94'],
 ['경찰청','경찰청','B00002',null],
 ['KISA','한국인터넷진흥원',null,'https://www.kisa.or.kr/402']
]
function candidate(t){
 return !/압수수색|공동 대응|더 공정|대응 강화|주의하세요|주의 당부|대응체계|피해 지원|사례집|점검지원|신종 위협|가이드라인|예방|주의보|주의 당부|모의|훈련|실태|현황|분석|점검|대책|워크숍|심포지엄|위협 전망|가능성|의혹|의심|주장|통계|위험|세미나|안내서|가이드|설명회|사칭|가짜뉴스|지원사업|협약|역량|공모|사고 대응 강화|연습|백서|시동/.test(t)
 && /(?:개인|고객|회원|직원|이용자|환자|신용|카드|계정|기밀|내부|기술|금융|이메일|학생|주민|개인정보)[^…]{0,12}(?:유출|탈취|도난)|해킹.{0,15}(피해|유출|공격|당해|검거|당한|탈취)|침해사고.{0,25}(조사결과|조사 결과|최종|발생|중간)|랜섬웨어.{0,22}(피해|감염|복구했|마비|복구 성공|중단)|디도스.{0,12}(장애|마비|피해|중단)|유출사고.{0,14}(제재|처분)/.test(t)
}
function kind(t){return /랜섬웨어/.test(t)?'랜섬웨어':/디도스/.test(t)?'디도스':/유출|탈취/.test(t)?(/개인|회원|고객|이용자|주민|환자|학생/.test(t)?'개인정보 유출':'데이터 유출'):'시스템 침해'}
const seen=new Set()
async function article(title,url,day,publisher){
 if(!candidate(title)||known.has(url)||seen.has(url))return
 seen.add(url)
 try{
 const html=await get(url),body=clean(html.replace(/<(script|style)\b[^>]*>[\s\S]*?<\/\1>/gi,' '))
 const words=title.match(/[가-힣A-Za-z0-9]{2,}/g)||[]
 if(body.length<400||!words.filter(w=>body.includes(w)).length||!/(해킹|유출|랜섬웨어|탈취|침해사고|디도스)/.test(body)||/404 에러|페이지를 찾을 수|존재하지 않는 게시물/.test(body.slice(0,300)))return
 if(!day)day=html.match(/(?:등록일|작성일|게시일|datePublished|article:published_time)[^0-9]{0,110}(20\d\d[.-]\d\d[.-]\d\d)/i)?.[1]?.replaceAll('.','-')
 if(!day||day>end)return
 if(publisher==='KISA'&&!/한국인터넷진흥원|KISA/i.test(body))return
 if(/한전 개인정보 유출사고 조사 착수/.test(title))title='한국전력 개인정보 유출사고 조사 착수'
 let country=locate(title)
 if(!country&&(/한국|국내|서울|부산|경기도|인천|대구|광주|대전|수자원공사|소노스테이션|업스테이지|한국전력|우리은행|신한은행|코레일|쿠팡|과기정통부|경찰청|개인정보위/.test(title)||publisher!=='연합뉴스'))country='대한민국'
 if(publisher==='개인정보위'&&!/과징금|제재|처분 의결|해킹|탈취|조사 ?결과/.test(title))return
 let action=/과징금.{0,16}부과/.test(title)?'과징금 부과':/제재처분|제재$/.test(title)?'당국 제재':/검거/.test(title)?'검거':/조사 ?결과/.test(title)?'당국 조사':null
 add([null,title,kind(title),country,url,day,action])
 }catch(e){console.warn(publisher,url,e.message)}
}
async function direct(name,url){
 let html=await get(url),arr=[]
 if(name==='개인정보위'){
 for(let m of html.matchAll(/nttId=(\d+)">\s*([^<]+)[\s\S]{0,500}?<td>(20\d\d-\d\d-\d\d)<\/td>/g))arr.push([clean(m[2]),'https://www.pipc.go.kr/np/cop/bbs/selectBoardArticle.do?bbsId=BS074&mCode=C020010000&nttId='+m[1],m[3]])
 }else if(name==='과기정통부'){
 for(let m of html.matchAll(/href="(\/bbs\/view\.do\?[^"]+nttSeqNo=\d+)"[^>]*>[\s\S]{0,500}?<p class="title"[^>]*>(.*?)<\/p>/g))arr.push([clean(m[2]),new URL(clean(m[1]),url).href,null])
 }else{
 for(let m of html.matchAll(/href="(\/402\/form\?postSeq=\d+[^"]*)">([^<]+)<\/a>[\s\S]{0,650}?class="date">(20\d\d-\d\d-\d\d)/g))arr.push([clean(m[2]),new URL(clean(m[1]),url).href,m[3]])
 }
 if(!arr.length)throw Error('목록 파싱 실패')
 return arr
}
async function office([name,dept,code,url]){
 let mirror=code?govt+code:'https://www.korea.kr/briefing/pressReleaseList.do?srchWord='+encodeURIComponent(dept)
 let attempts=[get(mirror).then(html=>govparse(html).filter(x=>code?x[4]===dept:x[1].includes(dept)||x[2].includes(dept)).map(([id,t,l,d])=>[t,'https://www.korea.kr/briefing/pressReleaseView.do?newsId='+id,d]))]
 if(url)attempts.push(direct(name,url))
 if(name==='개인정보위')attempts.push(direct(name,url+'&searchCnd=0&searchWrd='+encodeURIComponent('유출')+'&pageIndex=1'))
 let results=await Promise.allSettled(attempts)
 let items=results.flatMap(r=>r.value||[])
 console.log(name,results.map(r=>r.value?.length??r.reason?.message))
 if(!items.length)throw Error('공식 목록 조회 실패')
 for(let [t,u,d] of items)await article(t,u,d,name)
}
async function yonhap(){
 let n=0
 for(let key of ['society','industry','economy','news']){
 try{let s=await get('https://www.yna.co.kr/rss/'+key+'.xml')
 for(let item of s.split('<item>').slice(1)){
 let tag=k=>clean(item.split('<'+k+'>')[1]?.split('</'+k+'>')[0]||'')
 let url=tag('link'),title=tag('title'),stamp=Date.parse(tag('pubDate'))
 if(!/^https:\/\/www\.yna\.co\.kr\/view\/AKR\d+$/.test(url)||!Number.isFinite(stamp))continue
 n++;await article(title,url,date(stamp+32400000),'연합뉴스')
 }}catch(e){console.warn(key,e.message)}
 }
 if(!n)throw Error('연합뉴스 RSS 조회 실패')
}
await Promise.all([...feeds.map(row=>run(row[0],()=>office(row))),run('연합뉴스',yonhap)])
}