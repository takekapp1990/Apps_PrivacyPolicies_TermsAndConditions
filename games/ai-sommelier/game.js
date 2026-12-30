'use strict'
// Decode the sound clips bundled in the page after the first tap.
const effectFiles=JSON.parse(document.getElementById('sound-data').textContent)
const soundSwitch=document.getElementById('sfx')
const soundBuffers=new Map()
let fxContext=null,fxBus=null,enabled=true,playID=0
function changeSound(on){
  enabled=on
  soundSwitch.setAttribute('aria-pressed',String(on))
  soundSwitch.querySelector('b').textContent='効果音 '+(on?'オン':'オフ')
  if(!on)playID++
  if(fxBus)fxBus.gain.setTargetAtTime(on ? .8 : 0,fxContext.currentTime,.009)
}
async function effect(name,delay=0,rate=1,level=1){
  if(!enabled)return
  const id=++playID
  try{
    if(!fxContext){
      const Context=window.AudioContext||window.webkitAudioContext
      fxContext=new Context()
      fxBus=fxContext.createGain()
      fxBus.gain.value=.8
      fxBus.connect(fxContext.destination)
    }
    const ctx=fxContext
    if(ctx.state!=='running')await ctx.resume()
    if(!soundBuffers.has(name)){
      const bytes=Uint8Array.from(atob(effectFiles[name]),s=>s.charCodeAt(0))
      soundBuffers.set(name,ctx.decodeAudioData(bytes.buffer))
    }
    const clip=await soundBuffers.get(name)
    if(!enabled||id!==playID||document.hidden)return
    const sound=ctx.createBufferSource()
    sound.buffer=clip
    sound.playbackRate.value=rate
    const gain=ctx.createGain()
    gain.gain.value=level
    sound.connect(gain)
    gain.connect(fxBus)
    sound.onended=()=>{sound.disconnect();gain.disconnect()}
    sound.start(ctx.currentTime+(matchMedia('(prefers-reduced-motion: reduce)').matches?0:delay))
  }catch{
    changeSound(false)
    soundSwitch.querySelector('b').textContent='音声なし'
  }
}
soundSwitch.onclick=()=>{
  changeSound(!enabled)
  if(enabled)effect('pop')
}
document.addEventListener('visibilitychange',()=>{
  if(document.hidden&&fxContext){
    playID++
    fxBus.gain.setTargetAtTime(0,fxContext.currentTime,.006)
  }else if(enabled&&fxContext)fxBus.gain.setTargetAtTime(.8,fxContext.currentTime,.006)
})

const source=JSON.parse(document.getElementById('pack').textContent)
const providers=source.runs
const models=providers.map(r=>r.service)
const bank=source.items
const gameSize=7
const safe=s=>String(s).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;').replaceAll("'",'&#39;')
for(const q of bank)q.ans=q.ans.map(safe)
// A final Japanese full stop alone identifies one provider on almost every question.
const blindText=answer=>answer.replace(/。$/,'')
function topicLines(q){
 if(!q.split)return safe(q.q)
 return safe(q.q.slice(0,-q.split.length))+'<br>'+safe(q.split)
}
// Only the production page sends to the existing TakeKApp web stream.
// Analytics must never block play, including when cookies or scripts are blocked.
const metrics=(()=>{
  const id='G-0VCS46ZTHC'
  const optOutKey='takekapp.ai-sommelier.analytics-off'
  const production=location.protocol==='https:'&&['takekapp.com','www.takekapp.com'].includes(location.hostname)
  const blocked=navigator.globalPrivacyControl===true||navigator.doNotTrack==='1'||window['ga-disable-'+id]===true
  let off=false,started=false,playType
  try{off=localStorage.getItem(optOutKey)==='1'}catch{}
  function init(){
    if(!production||blocked||off||started)return
    try{
      window.dataLayer=window.dataLayer||[]
      window.gtag=window.gtag||function(){window.dataLayer.push(arguments)}
      const tag=window.gtag
      tag('consent','default',{ad_storage:'denied',ad_user_data:'denied',ad_personalization:'denied'})
      tag('js',new Date())
      // Do not send arbitrary query strings, fragments or referring page paths.
      const page=new URL(document.querySelector('link[rel=canonical]').href)
      const query=new URLSearchParams(location.search)
      for(const key of ['utm_source','utm_medium','utm_campaign']){
        const v=query.get(key)
        if(v&&/^[a-zA-Z0-9_-]{1,64}$/.test(v))page.searchParams.set(key,v)
      }
      const ref=/^https?:\/\//.test(document.referrer)?new URL(document.referrer).origin+'/' : ''
      tag('config',id,{
        page_location:page.href,page_referrer:ref,
        allow_google_signals:false,allow_ad_personalization_signals:false
      })
      const script=document.createElement('script')
      script.async=true
      script.src='https://www.googletagmanager.com/gtag/js?id='+id
      document.head.appendChild(script)
      started=true
    }catch{}
  }
  function event(name,params={}){
    if(!started||off||window['ga-disable-'+id])return
    try{
      window.gtag('event',name,{send_to:id,source_app:'ai_sommelier',play_type:playType,...params})
    }catch{}
  }
  function start(type){
    playType=type
    event('level_start',{level_name:'ai_sommelier',question_count:gameSize})
  }
  function round(name,params={}){
    event(name,{question_id:Q().id,question_index:at+1,mode:roundMode(at),actual_model:models[cardTarget()],...params})
  }
  function resultAction(name,params={}){
    event(name,{score:count(historyRows),...params})
  }
  function settings(){
    const box=document.getElementById('analytics-choice')
    if(!box)return
    box.checked=!off&&!blocked
    box.disabled=blocked
    const note=document.getElementById('analytics-state')
    if(blocked)note.textContent='ブラウザの設定によりオフです。'
    box.onchange=()=>{
      off=!box.checked
      window['ga-disable-'+id]=off
      try{
        if(off)localStorage.setItem(optOutKey,'1')
        else localStorage.removeItem(optOutKey)
        note.textContent='このブラウザに設定を保存しました。'
      }catch{note.textContent='このページを開いている間だけ設定が適用されます。'}
      if(!off)init()
    }
  }
  init()
  return {start,round,resultAction,settings}
})()

const screenArea=document.querySelector('#screen')
let previousIDs=[]
const seenThisCycle=new Set()
const roundMode=i=>i%2===0?'find':'third'
let historyRows=[], previous=null, rounds=[], at=0
const Q=()=>rounds[at], title=()=>'AIソムリエ検定'
const nextLabel=()=>at===gameSize-1?'称号を見る':'次のお題へ'
const positionLabel=()=>(previous?'2人目　':'')+'第 '+(at+1)+' 問 / '+gameSize
const count=rows=>rows.filter(r=>r.right).length
const votes=rows=>models.map((_,i)=>rows.filter(r=>r.id===i).length)
function shuffled(list){
  const copy=[...list]
  for(let i=copy.length-1;i>0;i--){
    const j=Math.floor(Math.random()*(i+1))
    ;[copy[i],copy[j]]=[copy[j],copy[i]]
  }
  return copy
}
// Keep some very different answers for later games. These still appear once per cycle.
const unusual=new Set(['Q19','Q21','Q32','Q37','Q48','Q54','Q59','Q63','Q71','Q74','Q77','Q93','Q99'])
const later=new Set(['Q07','Q30','Q33','Q94'])
// The first hand includes a conversation, a slogan and an everyday situation
// whose replies differ in tone or approach. These are editorial picks.
const starterIDs=new Set([
  'Q02','Q05','Q20','Q29','Q35','Q50','Q56','Q64','Q83','Q95','Q101',
  'Q13','Q15','Q24','Q26','Q40','Q43','Q75','Q81',
  'Q01','Q04','Q06','Q23','Q31','Q47','Q52','Q60','Q66','Q78','Q86','Q98'
])
const completedKey='takekapp.ai-sommelier.completed'
function firstPlay(){
  if(previousIDs.length)return false
  try{return localStorage.getItem(completedKey)!=='1'}catch{return true}
}
const groupFor=q=>unusual.has(q.id)?'unusual':q.cat==='AIとの会話'?'chat':q.cat==='キャッチコピー'?'copy':'other'
let cyclePlan=[]
function planCycle(){
  const slots=Array(bank.length).fill('other')
  const counts={chat:0,copy:0,unusual:0,other:0}
  for(const q of bank)counts[groupFor(q)]++
  // One conversation and one slogan in each seven. On a cycle boundary
  // these two positions may appear twice. Shuffle the hand before playing.
  for(let i=0;i<slots.length;i+=gameSize){
    if(counts.chat>0){slots[i]='chat';counts.chat--}
    if(i+1<slots.length&&counts.copy>0){slots[i+1]='copy';counts.copy--}
    if(i>=gameSize&&i+3<slots.length&&counts.unusual>0){slots[i+3]='unusual';counts.unusual--}
  }
  const free=shuffled(slots.map((_,i)=>i).filter(i=>i>=gameSize&&slots[i]==='other'))
  for(const k of ['chat','copy','unusual']){
    for(let i=0;i<counts[k];i++)slots[free.pop()]=k
  }
  return slots
}
// Draw once per game. Passing the phone to a friend reuses the entire draw.
function drawRounds(){
  const intro=firstPlay()
  const ids=models.map((_,i)=>i)
  const prev=new Set(previousIDs)
  const questions=[]
  while(questions.length<gameSize){
    if(seenThisCycle.size===bank.length)seenThisCycle.clear()
    if(!seenThisCycle.size)cyclePlan=planCycle()
    const start=seenThisCycle.size
    const plan=cyclePlan.slice(start,start+gameSize-questions.length)
    const pools={chat:[],copy:[],other:[],unusual:[]}
    for(const q of bank){
      if(prev.has(q.id)||seenThisCycle.has(q.id)||questions.includes(q))continue
      if(!previousIDs.length&&later.has(q.id))continue
      pools[groupFor(q)].push(q)
    }
    // planCycle starts with chat, copy, other. Reserve those three slots
    // before scoring candidate hands, so the guarantee never depends on luck.
    const choices=plan.map((key,i)=>intro
      ? pools[key].filter(q=>starterIDs.has(q.id)===(i<3))
      : pools[key])
    let best,low=Infinity
    for(let n=0;n<40;n++){
      const trial=[]
      for(const [i,pool] of choices.entries()){
        const available=pool.filter(q=>!trial.includes(q))
        if(!available.length)throw new Error('Missing question for group '+plan[i])
        trial.push(available[Math.floor(Math.random()*available.length)])
      }
      const hand=questions.concat(trial)
      const genres=new Set(hand.map(q=>q.icon)).size
      const ideas=hand.filter(q=>q.focus==='発想').length
      const heavy=hand.filter(q=>['Q06','Q30','Q31','Q35','Q65','Q70','Q72','Q83','Q86'].includes(q.id)).length
      const long=hand.filter(q=>q.ans.some(a=>a.length>30)).length
      const penalty=-5*genres+Math.abs(2*ideas-hand.length)+6*Math.max(0,heavy-1)+6*Math.max(0,long-1)
      if(penalty<low){low=penalty;best=trial}
    }
    for(const q of best){seenThisCycle.add(q.id);questions.push(q)}
  }
  previousIDs=questions.map(q=>q.id)
  const firstSeven=questions.slice(0,gameSize)
  const penalty=xs=>xs.slice(1).reduce((s,q,i)=>s+Number(q.icon===xs[i].icon),0)
  function arrange(){
    const hand=shuffled(firstSeven)
    if(intro){
      const i=hand.findIndex(q=>starterIDs.has(q.id))
      hand.unshift(...hand.splice(i,1))
    }
    return hand
  }
  let best=arrange()
  for(let attempt=0;attempt<24&&penalty(best);attempt++){
    const next=arrange()
    if(penalty(next)<penalty(best))best=next
  }
  questions.splice(0,gameSize,...best)
  return questions.map((q,i)=>{
    // Draw independently. A quota across seven rounds would give away later answers.
    const target=ids[Math.floor(Math.random()*ids.length)]
    let order=shuffled(ids)
    if(roundMode(i)==='third')order=[...order.filter(id=>id!==target),target]
    return {...q,target,order}
  })
}
// Anonymous bubbles must never carry a model-specific icon or class.
function mascot(i){
 return '<span class="mascot cast-'+i+'" aria-hidden="true"></span>'
}
function homeIcon(path){
 return '<svg class="nav-symbol" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="'+path+'"/></svg>'
}
function modelList(){
 const lines=providers.map((r,i)=>'<div><dt>'+mascot(i)+safe(r.service)+'</dt><dd>'+safe(r.visibleModelLabel)+'</dd></div>').join('')
 const people=homeIcon('M16 20v-2a5 5 0 0 0-5-5H8a5 5 0 0 0-5 5v2M13 7.5a3.5 3.5 0 1 1-7 0 3.5 3.5 0 1 1 7 0M16.5 4.5a3.5 3.5 0 0 1 0 6.3M18 13.5a5 5 0 0 1 3 4.5v2')
 return '<details class="roster"><summary>'+people+'参加AI<span class="nav-caret"></span></summary>'+
   '<dl>'+lines+'</dl><small>全'+bank.length+'題から毎回7問を出題。</small></details>'
}
const action=(key,txt,cls='primary')=>'<button class="'+cls+'" data-action="'+key+'">'+txt+'</button>'
function display(html,scene="enter"){
  const onStage=scene.includes('showcase')
  document.body.classList.toggle('in-show',onStage)
  document.body.classList.toggle('playing',scene.includes('table-scene'))
  screenArea.innerHTML='<div class="'+scene+'">'+html+'</div>'
  appPromo.setResults(!!screenArea.querySelector('.result-body'))
  screenArea.focus({preventScroll:true})
  window.scrollTo(0,0)
}
function home(){
 at=0;historyRows=[];previous=null;rounds=[]
 display('<div class="center welcome">'+gameLogo()+'<p class="lede">このひと言、誰が書いた？</p>'+
  '<p class="small">同じお題に、3つのAIが回答。<br>発想や言い回しから、書いたAIを見抜こう。</p>'+
  action('start','利きAIに挑戦')+
  '<div class="home-links">'+modelList()+
  '</div><details class="privacy"><summary>アクセス解析について</summary>'+
  '<p>問題の難しさや遊びやすさを調整するため、Google Analyticsで訪問、プレイ状況、正誤、シェアボタンやアプリ紹介の利用を集計します。お題や回答の文章は送りません。</p>'+
  '<label><input type="checkbox" id="analytics-choice">このゲームのアクセス解析を許可する</label>'+
  '<p id="analytics-state" role="status"></p><a href="https://takekapp.com/privacy_policy.html" target="_blank" rel="noopener noreferrer">プライバシーポリシー</a></details></div>')
 metrics.settings()
 const panel=screenArea.querySelector('.roster')
 panel.ontoggle=()=>{
   if(panel.open&&panel.isConnected){
     const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches
     panel.scrollIntoView({block:'nearest',behavior:reduced?'instant':'smooth'})
   }
 }
}
// Show a rotating app recommendation only alongside the results.
const appPromo=(()=>{
  const apps=[
    {"app":"FunTopics","name":"楽しい話題","icon":"promo/fun_topics.png","href":"/FunTopics/ja/landing_page_ja.html","short":"会話のネタをルーレットで"},
    {"app":"FutariKotae","name":"ふたりの答え","icon":"promo/futari_kotae.png","href":"/FutariKotae/ja/landing_page_ja.html","short":"4択の答えを見せ合おう"},
    {"app":"FlagMemoryAwaAwaPon","name":"国旗クイズ あわあわポン","icon":"promo/flag_quiz_awa_pop.png","href":"/FlagMemoryAwaAwaPon/ja/landing_page_ja.html","short":"国旗を4択で当てよう"},
    {"app":"NumberPlaceHint","name":"ナンプレのヒント","icon":"promo/sudoku_hint.png","href":"/NumberPlaceHint/ja/landing_page_ja.html","short":"写真で次の一手がわかる"},
    {"app":"AwaAwaPon","name":"あわあわポン","icon":"promo/awa_pop.png","href":"/AwaAwaPon/ja/landing_page_ja.html","short":"入れ替わったのは誰？"},
    {"app":"MyDreams100","name":"やりたいこと100","icon":"promo/my_dreams_100.png","href":"/MyDreams100/ja/landing_page_ja.html","short":"今年は何をしたい？","decemberShort":"来年は何をしたい？"},
    {"app":"NemuCue","name":"寝落ち防止","icon":"promo/nemu_cue.png","href":"/NemuCue/ja/index.html","short":"仮眠の終わりを振動で通知"},
    {"app":"GoodLuckMaker","name":"絶対幸せ日記","icon":"promo/happy_daily_journal.png","href":"/GoodLuckMaker/ja/landing_page_ja.html","short":"今日の幸せを一行日記に"},
    {"app":"MemoWinkAlbum","name":"まほうアルバム","icon":"promo/memowink_album.png","href":"/MemoWinkAlbum/ja/landing_page_ja.html","short":"タップで写真にハートが飛ぶ"},
    {"app":"VersaMemo","name":"VersaMemo","icon":"promo/versamemo.png","href":"/VersaMemo/ja/","short":"写真も音声も残せるメモ"}
  ]
  const reduced=matchMedia('(prefers-reduced-motion: reduce)')
  function render(anchor,app,animate){
    const line=app.decemberShort && new Date().getMonth()===11 ? app.decemberShort : app.short
    anchor.classList.remove('swap')
    anchor.href=app.href
    anchor.dataset.crossApp=app.app
    anchor.setAttribute('aria-label','TakeKAppアプリ紹介。'+app.name+'。'+line+'　紹介ページを新しいタブで開く')
    anchor.querySelector('img').src=app.icon
    anchor.querySelector('strong').textContent=app.name
    anchor.querySelector('.promo-description').textContent=line
    if(animate){
      void anchor.offsetWidth
      anchor.classList.add('swap')
    }
  }

  // Keep the link stable while it is being read, focused or pressed.
  const feature=document.getElementById('result-promo')
  const hover=matchMedia('(hover: hover)')
  let active=false,visible=false,index=-1,timer
  function paused(){
    return !active||!visible||sheet.open||document.hidden||reduced.matches||
      feature.matches(':focus-visible, :active')||(hover.matches&&feature.matches(':hover'))
  }
  function schedule(){
    clearTimeout(timer)
    if(paused())return
    timer=setTimeout(()=>{
      if(paused())return
      index=(index+1)%apps.length
      render(feature,apps[index],true)
      schedule()
    },10000)
  }
  if('IntersectionObserver' in window){
    new IntersectionObserver(entries=>{
      visible=entries[entries.length-1].intersectionRatio>=.9
      schedule()
    },{threshold:.9}).observe(feature)
  }else visible=true
  document.addEventListener('visibilitychange',schedule)
  reduced.addEventListener?.('change',schedule)
  for(const event of ['focus','blur','pointerenter','pointerleave','pointerdown','pointerup','pointercancel']){
    feature.addEventListener(event,schedule)
  }
  function setResults(open){
    if(active===open)return
    active=open
    if(open){
      index=Math.floor(Math.random()*apps.length)
      render(feature,apps[index],false)
    }
    schedule()
  }
  return {setResults,schedule}
})()

function newRun(){
  if(bank.length<gameSize)return home()
  at=0;historyRows=[];previous=null
  const playType=firstPlay()?'first':'repeat'
  rounds=drawRounds()
  metrics.start(playType)
  question()
}
function question(){
  effect('slide',.04)
  beginShow()
  metrics.round('quiz_question')
}
const cardTarget=()=>Q().target
const cardOrder=()=>Q().order
function hostFace(level=-1){
  const eyes=[
    '<path d="M33 43l9 5-9 4m30-9-9 5 9 4" fill="none"/><path fill="#72ddf2" d="M32 53Q22 67 31 68Q41 68 32 53Z"/>',
    '<path d="M35 46h6m14 3 7-5" fill="none"/>',
    '<path d="M32 45q6-7 12 0m10 0q6-7 12 0" fill="none"/><circle cx="41" cy="48" r="2"/><circle cx="63" cy="48" r="2"/>',
    '<path d="M30 49q7-12 14 0m8 0q7-12 14 0" fill="none"/>',
    '<g fill="none" stroke-width="2.5"><path d="M36 45a2.5 2.5 0 0 1 5 1c0 6-10 6-10 0 0-9 15-10 15 0m11-1a2.5 2.5 0 0 1 5 1c0 6-10 6-10 0 0-9 15-10 15 0"/></g>'
  ]
  const hidden='<path d="M43 40c0-7 13-7 13 0 0 5-7 4-7 9" fill="none"/><circle cx="49" cy="55" r="1.5"/>'
  const mouth=level===4?'<ellipse cx="49" cy="67" rx="5" ry="4" fill="#fb9969" stroke-width="2.5"/>':level===0?'<path d="M42 69q5-5 12 0"/>':'<path d="M40 64q8 4 17-1q-4 15-17 1Z" fill="#fa6a91" stroke-width="2.2"/>'
  const top=level===3?'<path fill="#ffdb46" d="m29 24-3-16 14 7 8-12 9 12 14-7-3 16Z"/>':'<path d="M48 26V13"/><circle cx="48" cy="11" r="7" fill="#ec7987"/>'
  return '<svg viewBox="0 0 96 96" aria-hidden="true" fill="none" stroke="#201331" stroke-width="3.6" stroke-linejoin="round" stroke-linecap="round">'+
    top+'<path d="M24 90q3-18 24-18t24 18Z" fill="#76acda"/><path d="m35 76 13 4 13-4v14l-13-5-13 5Z" fill="#ed7746"/>'+
    '<rect x="5" y="39" width="86" height="23" rx="8" fill="#618fc8"/><rect x="13" y="21" width="70" height="56" rx="23" fill="#ffda7e"/>'+
    '<path d="M22 36Q25 28 39 28" stroke="#fff5b9" stroke-width="4"/>'+
    '<rect x="19" y="32" width="58" height="28" rx="13" fill="#26173b"/><path d="m24 45 6-8m0 5 4-5" stroke="#574776" stroke-width="2.8"/>'+
    '<g fill="#fffcdc" stroke="#fffcdc" stroke-width="3.2">'+(eyes[level]||hidden)+'</g>'+
    '<g stroke="#f6a24a" stroke-width="3"><path d="m24 66 2-4m3 4 2-4m34 4 2-4m3 4 2-4"/></g>'+mouth+'</svg>'
}
function gameLogo(){
  const cast=[0,1,2].map(i=>'<span class="cast-member">'+mascot(i)+'</span>').join('')
  return '<div class="tv-logo">'+
    '<div class="cast" aria-hidden="true">'+cast+'<i>✦</i><i>✦</i><i>✦</i><i>✦</i></div>'+
    '<h1><span>AIソムリエ</span><b>検定</b></h1></div>'
}
let stageStep=0
function answerMark(correct,third){
  const path=correct?'<circle cx="10" cy="10" r="7.25"/>':'<path d="M4 4L16 16M4 16L16 4"/>'
  const label=correct?'正解':(third?'予想したAI':'あなたの予想')
  return '<span class="mark-flag" aria-hidden="true"><svg viewBox="0 0 20 20" stroke-width="3.5" stroke="currentColor" fill="none" stroke-linecap="round">'+path+'</svg>'+label+'</span>'
}
function voiceBubble(i,state,result=null){
  const id=cardOrder()[i], target=cardTarget(), third=roundMode(at)==='third'
  const answer=result?Q().ans[id]:blindText(Q().ans[id]), selectable=state==='option'&&!result&&!third
  const correct=result&&id===target, wrong=result&&!result.right&&id===result.guess
  const tag=selectable?'button':'div'
  const name=result?models[id]:third&&i===2&&state==='option'?'3人目　？？？':'？？？'
  const flag=correct?(result.right?'○ 正解！':'○ 正解'):wrong?(third?'× 予想したAI':'× あなたの予想'):''
  const line=answer
  const ord=state==='option'&&(!third||result)?'<small>'+(i+1)+'人目</small>':''
  const classes=['speaker',state,third&&i===2?'target':'',correct?'actual':wrong?'wrong':''].join(' ')
  return '<'+tag+' class="'+classes+'" style="--i:'+i+'" data-place="'+i+'"'+(selectable?' data-action="choose'+i+'"':'')+'>'+
    '<span class="face-icon">'+(result?mascot(id):hostFace(-1))+(correct?'<i class="mark-star" aria-hidden="true">✦</i>':'')+'</span><span class="speech"><span class="speaker-name">'+ord+name+'</span>'+
    (state==='live'?'<span class="ordinal">'+(i+1)+'人目</span>':'')+
    '<span class="saying'+(answer.length>27?' long extended':answer.length>21?' long':'')+'">'+line+'</span>'+
    (flag?'<span class="flag">'+flag+'</span>'+answerMark(correct,third):'')+'</span></'+tag+'>'
}
function showFrame(inner,style){
  const q=Q()
  const label=positionLabel()
  const lines=topicLines(q)
  const topic='<div class="subject'+(Math.max(q.split.length,q.q.length-q.split.length)>15?' long-title':'')+'">'+(style==='solo'?genreIcon(q.icon)+'<svg class="spark-lines" viewBox="0 0 200 66" fill="none" stroke="#ffdb66" stroke-width="5" stroke-linecap="round" aria-hidden="true"><path pathLength="1" d="M51 48L28 38M149 48l23-10"/><path pathLength="1" stroke="#fffcba" d="M55 33L39 16M145 33l16-17"/><path pathLength="1" d="M66 21l-6-14M134 21l6-14"/></svg><span class="stars" aria-hidden="true"><i>✦</i><i>✦</i><i>✦</i><i>✦</i></span><span class="plate">お題</span>':'')+'<h2>'+lines+'</h2></div>'
  display('<div class="scenery"><div class="q-number">'+label+' <span aria-hidden="true">✦</span> '+q.cat+'</div>'+topic+inner+'</div>','table-scene showcase '+style)
}
function lineCTA(i){
  return (i+1)+'人目の回答を見る'
}
function beginShow(){
  stageStep=0
  showFrame('<p class="scene-tip">同じお題に、どう答える？<br>3つの回答を読み比べよう。</p>'+action('line',lineCTA(0),'go'),'solo')
}
function rememberLine(){
  const el=screenArea.querySelector('.live')
  if(!el)return null
  return ['.face-icon','.speech'].map(s=>el.querySelector(s).getBoundingClientRect())
}
function settle(el,from){
  if(!el||!from||!from.width||matchMedia('(prefers-reduced-motion: reduce)').matches)return
  const to=el.getBoundingClientRect()
  const dx=from.left+from.width/2-to.left-to.width/2, dy=from.top+from.height/2-to.top-to.height/2
  el.animate([{transform:'translate('+dx+'px,'+dy+'px) scale('+from.width/to.width+','+from.height/to.height+')'},{transform:'none'}],{duration:510,easing:'cubic-bezier(.21,.74,.27,1)'})
}
function showLine(){
  if(stageStep>=3||!screenArea.querySelector('.showcase'))return
  const old=rememberLine(), topic=screenArea.querySelector('.subject h2').getBoundingClientRect()
  const i=stageStep++
  const motion=matchMedia('(prefers-reduced-motion:no-preference)').matches
  if(motion)effect('pop',.12,.79,.36)
  else effect('pop',0,[.97,1,1.06][i])
  const prior=Array.from({length:i},(_,j)=>voiceBubble(j,'past')).join('')
  const lines=prior+voiceBubble(i,'live')
  const last=i===2
  const next=last?action('quiz','クイズへ進む','go'):action('line',lineCTA(i+1),'go')
  showFrame((last?'<div class="last-lines">'+lines+'</div>':lines)+next,'reading')
  if(!i)settle(screenArea.querySelector('.subject h2'),topic)
  if(old)['.face-icon','.speech'].forEach((part,k)=>settle(screenArea.querySelector('[data-place="'+(i-1)+'"] '+part),old[k]))
}
function askPanel(html){
  return '<div class="flash" aria-hidden="true"></div><div class="ask-panel" tabindex="-1"><div class="ribbon"><p>'+html+'</p></div></div>'
}
function poseQuestion(){
  const stage=screenArea.querySelector('.reading')
  if(stageStep!==3||!stage||document.hidden)return
  stageStep=4
  effect('question',.035)
  const third=roundMode(at)==='third'
  const prompt=third?'3人目はどのAI？':mascot(cardTarget())+'<strong>'+models[cardTarget()]+'</strong>のひと言はどれ？'
  const choices=third?'<div class="model-row">'+models.map((m,j)=>action('choose'+j,mascot(j)+'<span>'+m+'</span>','author')).join('')+'</div>':'<p class="answer-tip">ひと言をタップして選ぶ</p>'
  const lines=stage.querySelector('.last-lines')
  stage.querySelector('[data-action="quiz"]').remove()
  lines.setAttribute('aria-hidden','true')
  delete stage.dataset.skipped
  stage.classList.replace('reading','testing')
  if(third)stage.classList.add('by-name')
  lines.insertAdjacentHTML('afterend',askPanel(prompt)+[0,1,2].map(j=>voiceBubble(j,'option')).join('')+choices)
  stage.querySelector('.ask-panel').focus({preventScroll:true})
  if(matchMedia('(prefers-reduced-motion: reduce)').matches)lines.remove()
  else lines.animate([{opacity:1},{opacity:0}],{duration:260,easing:'ease-in',fill:'forwards'}).onfinish=()=>lines.remove()
}
// お題を読む前に、日常の場面が目に入るようにする。
function genreIcon(i){
  const art=[
    '<path d="M48 87 14 54C-10 24 24 1 50 27 76 1 110 24 86 54L52 87Z" fill="#ff8893"/><path d="M17 36q3-10 14-10" stroke="#fff1dc" stroke-width="6"/><path d="M34 48v4m32-4v4m-23 7q7 7 14 0"/><path d="M80 7v16m-8-8h16" stroke="#ffe484" stroke-width="6"/>',
    '<path fill="#ffda74" d="M49 26V12"/><circle cx="49" cy="11" r="7" fill="#ff748f"/><rect x="10" y="23" width="80" height="64" rx="23" fill="#ffd66f"/><rect x="19" y="34" width="62" height="33" rx="13" fill="#25344f"/><path d="M33 52q7-10 13 0m8 0q7-10 13 0" stroke="#fff6db"/><path d="M43 75q8 6 14 0"/>',
    '<g transform="rotate(-20 52 55)"><path d="M22 56h17v34H23Z" fill="#ffcc5d"/><path d="M31 29q24 0 41-14v58Q52 58 31 58Z" fill="#fff3d3"/><rect x="8" y="28" width="28" height="31" rx="8" fill="#64d4ce"/><rect x="66" y="10" width="11" height="67" rx="6" fill="#fb836f"/><path d="M85 42h10m-9-17 6-5m-6 39 6 5" stroke="#ffe592" stroke-width="6"/></g>',
    '<path fill="#ffda55" d="M37 75c-1-14-18-18-18-40a31 31 0 0 1 62 0c0 21-17 26-18 40Z"/><path d="M37 74h26v12l-6 7H43l-6-7Z" fill="#8cd7ef"/><path d="M50 72V50L38 38m12 12 12-12"/><path d="M29 31q2-10 12-14" stroke="#fffde3" stroke-width="6"/>',
    '<path d="M32 33h54a8 8 0 0 1 8 8v33a8 8 0 0 1-8 8h-4l3 12-20-12H33Z" fill="#ffca61"/><path fill="#9ff2df" d="M8 15a8 8 0 0 1 8-8h50a8 8 0 0 1 8 8v37a8 8 0 0 1-8 8H39L19 73l3-13h-5a9 9 0 0 1-9-9Z"/><path d="M23 26h34M23 39h21"/>',
    '<circle cx="50" cy="51" r="41" fill="#ffce55"/><path d="m24 36 13 7-13 6m52-13-13 7 13 6" stroke-width="6"/><path d="M25 58h50c-5 33-45 33-50 0Z" fill="#272744"/><path d="M35 73q15-15 30 0Q50 87 35 73Z" fill="#ff95a2" stroke="none"/><path d="M10 48q-15 19-1 20t1-20m80 0q15 19 1 20t-1-20" fill="#8cdaf4"/>'
  ]
  return '<svg class="scene-art" aria-hidden="true" viewBox="0 0 100 100" fill="none" stroke="#142b46" stroke-width="4" stroke-linecap="round" stroke-linejoin="round">'+art[i]+'</svg>'
}

function celebration(r){
  const order=cardOrder(),pos=order.indexOf(r.id)+1
  const hero=r.right?hostFace(3):hostFace(4)
  const ribbons=['#ffce50','#ff876d','#92edff','#7af1cf','#fff5dd']
  const paper=Array.from({length:34},(_,i)=>{
    const side=i%2?1:-1, x=side*(12+((i*19)%41)), y=14+((i*29)%65)
    return '<i style="--x:'+x+'%;--y:'+y+'%;--twist:'+side*(190+(i%5)*97)+'deg;--wait:'+(55+(i*73)%287)+'ms;--tone:'+ribbons[i%5]+'"></i>'
  }).join('')
  const motion=r.right?'<div class="sunwheel"></div><div class="confetti">'+paper+'</div>':
    '<div class="swoops"><i></i><i></i><i></i></div>'
  const accents=r.right?'<b>✦</b><b>✦</b><b>✦</b>':'<b>?</b><b>!</b><b>?</b>'
  const hint=r.right?pos+'人目は '+models[r.id]+'！':(r.mode==='third'?'3人目は '+models[r.id]+' でした！':models[r.id]+' は '+pos+'人目！')
  return '<div class="reveal" aria-hidden="true">'+motion+
    '<div class="cheer-bot"><div class="bot-pal"><i></i><i></i>'+hero+'</div>'+accents+'</div>'+
    '<div class="splash"><span>'+(r.right?'':'×')+'</span>'+(r.right?'正解！':'不正解')+'</div>'+
    '<div class="payoff">'+hint+'</div></div>'
}
// 答え合わせの判定と正答の位置は、次のお題に進むまで残す。
function resultBadge(right){
  const ink=right?'#113c40':'#63253c', light=right?'#ffec89':'#ffdec0'
  const ring=right?'#ffbd31':'#ff8056', face=right?'#008268':'#bf3949'
  const symbol=right?'<circle cx="48" cy="48" r="17" />':'<path d="M35 35l26 26m0-26L35 61"/>'
  return '<svg class="verdict-pin" viewBox="0 0 96 96" fill="none" stroke="'+ink+'" stroke-width="3" stroke-linejoin="round" aria-hidden="true">'+
    '<path fill="'+ring+'" d="M48 2l11 6 12 1 6 10 10 6 1 12 6 11-6 11-1 12-10 6-6 10-12 1-11 6-11-6-12-1-6-10-10-6-1-12-6-11 6-11 1-12 10-6 6-10 12-1Z"/>'+
    '<circle cx="48" cy="48" r="36" fill="'+light+'" stroke-width="2"/>'+
    '<circle cx="48" cy="48" r="31" fill="'+face+'" stroke-width="2"/>'+
    '<path d="M19 19l6-10 12-1 11-6 11 6" stroke="'+light+'" stroke-width="2" transform="translate(1 3)"/>'+
    '<path d="M21 48q2-21 23-26" stroke="white" opacity=".4" stroke-linecap="round"/>'+
    '<g stroke-width="9" stroke-linecap="round" transform="translate(0 2)">'+symbol+'</g>'+
    '<g stroke="#fffdf0" stroke-width="8" stroke-linecap="round">'+symbol+'</g></svg>'
}
function answerPanel(r){
  const order=cardOrder(), third=r.mode==='third'
  const who=third?'3人目':(order.indexOf(r.id)+1)+'人目'
  const mine=third?models[r.guess]:(order.indexOf(r.guess)+1)+'人目'
  const answer=third?models[r.id]:who
  const detail=r.right?who+'は <b>'+models[r.id]+'</b>':'予想 '+mine+' <span>→</span> 正解 <b>'+answer+'</b>'
  return celebration(r)+'<div class="outcome-box" role="status">'+resultBadge(r.right)+
    '<div class="outcome-sign"><strong>'+(r.right?'正解！':'不正解')+'</strong></div>'+
    '<span class="outcome-detail'+(!r.right&&third&&[r.id,r.guess].includes(0)?' wide':'')+'">'+detail+'</span><i class="spark-pair" aria-hidden="true">✦</i></div>'
}
function guessLine(choice){
  const stage=screenArea.querySelector('.testing')
  if(!stage||stageStep!==4)return
  if(getComputedStyle(stage.querySelector('[data-action="choose'+choice+'"]')).visibility!=='visible'){finishMotion();return}
  stageStep=5
  const mode=roundMode(at), id=cardTarget(), guess=mode==='third'?choice:cardOrder()[choice]
  const r={id,guess,right:id===guess,mode}
  effect(r.right?'yes':'no',.12)
  historyRows.push(r)
  metrics.round('quiz_answer',{guessed_model:models[guess],correct:Number(r.right)})
  const next=action('next',nextLabel(),'go')
  showFrame(answerPanel(r)+[0,1,2].map(j=>voiceBubble(j,'option',r)).join('')+next,'recap '+(r.right?'hit':'miss'))
}
// Tie the extra taps to visible entrances, so skipping a reveal cannot queue sounds.
screenArea.addEventListener('animationstart',event=>{
  const el=event.target
  if(!el.isConnected||document.hidden||el.closest('[data-skipped]'))return
  if(event.animationName==='voiceIn'&&el.matches('.live .speech')){
    const i=Number(el.closest('.speaker').dataset.place)
    effect('pop',0,[.97,1,1.06][i])
  }
  if(event.animationName==='choicePop'){
    const i=Number(el.dataset.action.slice(-1))
    effect('pop',0,[.94,1.09,1.24][i],.46)
  }
})
function finishMotion(){
  const stage=screenArea.querySelector('.showcase')
  if(stage)stage.dataset.skipped=''
  screenArea.getAnimations({subtree:true}).forEach(a=>a.finish())
}
const shareIcon='<svg width="21" height="21" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2.3" fill="none" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 15V2m-5 5 5-5 5 5M5 10H3v11h18V10h-2"/></svg>'
const awards=[["人間代表","７杯とも「うん、AIだ」。",0],["一発屋ソムリエ","その一問の話、もう三回目です。",1],["直感派エキスパート","根拠は、当たってから考えます。",2],["ほろ酔い鑑定士","違いはわかる。名前が出ない。",6],["利きAI四段","４問は実力。３問はAIのせい。",3],["文体偏愛家","推しのAI、口ぐせまで愛おしい。",7],["特級AIソムリエ","語尾だけで、もう一杯いける。",4],["名誉AIソムリエ","全問正解。…人間ですよね？",5]]
const getAward=rows=>{
  const [rank,quip,art]=awards[count(rows)]
  return {rank,quip,art}
}
function socialText(rows){
  const {rank,quip}=getAward(rows)
  return rows.length+'問中'+count(rows)+'問正解「'+rank+'」\n'+quip+'\n#'+title()+'\n'+document.querySelector('link[rel=canonical]').href
}

// One self-contained design for the result screen and the 1080px PNG.
// Only the title, the score and original captions travel with the image.
function awardCard(rows){
  const n=count(rows),total=rows.length,{rank,quip,art}=getAward(rows)
  const [dark,base,bright]=[
    ['#473583','#6750ac','#a485ed'],['#104a81','#1477b8','#51b8f2'],
    ['#1e5068','#24788e','#55ced9'],['#095847','#158162','#58ce9e'],
    ['#834207','#c26009','#ffb842'],['#9d2d43','#d54441','#ff9052'],
    ['#243c8a','#3b59b9','#839cff'],['#824124','#ae5941','#ffab6b']
  ][art]
  const ink='#122741',cream='#fff8e0'
  const star=(x,y,r,c)=>'<path transform="translate('+x+' '+y+') scale('+r+')" d="M0-1Q.13-.13 1 0Q.13.13 0 1Q-.13.13-1 0Q-.13-.13 0-1" fill="'+c+'"/>'
  const rays=Array.from({length:18},(_,i)=>'<path d="M200 153 170 -136 231 -136Z" transform="rotate('+i*20+' 200 153)"/>').join('')
  const leaves=Array.from({length:5},(_,i)=>'<path d="M107 156q-28 1-33-14 21-1 33 14M107 156q-2-16-18-23 0 17 18 23" transform="rotate('+(i*12+3)+' 200 115)"/>').join('')
  const bits=[[35,87,9],[88,54,6],[144,65,12],[59,149,5],[261,62,6],[319,50,10],[369,121,8],[296,147,5]]
    .map(([x,y,r],j)=>star(x,y,r,j%2?'#ffdf68':cream)).join('')
  const accents=[
    '<path d="M279 68q14 16 11 24c-4 13-22 8-21-2q0-7 10-22Z" fill="#87e8ff" stroke="#25163c" stroke-width="3"/><path d="M274 89l2-5" stroke="white" stroke-width="3" stroke-linecap="round"/>',
    '<g fill="#ffec99" stroke="#301941" stroke-width="2.6"><path d="M269 65l8 12 14 2-10 10 2 14-14-7-12 7 2-14-10-10 14-2Z"/></g>',
    '<g transform="rotate(13 274 82)" stroke="#17283c" stroke-width="3" stroke-linejoin="round"><path d="M267 93c0-8-8-9-8-18a15 15 0 0 1 30 0c0 9-8 10-8 18Z" fill="#ffe775"/><path d="M267 92h14v6l-4 4h-6l-4-4Z" fill="#c2e8fd"/><path d="M265 75q1-7 7-8" stroke="#fff" fill="none" stroke-linecap="round"/></g>'+star(249,64,7,'#ffec98'),
    '<g stroke="#19213e" stroke-linecap="round"><path d="M124 86l13 15" stroke-width="11"/><path d="M124 86l13 15" stroke="#ffb056" stroke-width="5"/><circle cx="114" cy="76" r="16" fill="#91eafa" stroke-width="4"/><path d="M105 75q1-7 8-8" fill="none" stroke="#fff" stroke-width="4"/></g>',
    '<g transform="rotate(12 276 82)" stroke="#251338" stroke-width="3" stroke-linejoin="round"><path d="M261 59h12l9 16-10 9Z" fill="#64b2ff"/><path d="M279 59h12l-12 25-9-7Z" fill="#f76d63"/><circle cx="276" cy="90" r="16" fill="#ffce43"/><path d="M276 79l3 7 8 1-6 5 2 8-7-4-7 4 2-8-6-5 8-1Z" fill="#fff9cf" stroke="#b97013" stroke-width="1.5"/></g>'+star(115,82,11,'#ffeb96'),
    star(116,80,18,'#fff6b2')+star(282,82,17,'#fff6b2')+star(267,58,8,'#fff6dd'),
    '<g stroke="#19213e" stroke-width="3"><circle cx="119" cy="85" r="16" fill="#89eff1"/><path d="M262 72l24 24m0-24-24 24" stroke-width="10" stroke-linecap="round"/><path d="M262 72l24 24m0-24-24 24" stroke="#ff9587" stroke-width="5" stroke-linecap="round"/></g>',
    '<g transform="rotate(14 276 83)" stroke="#142b46" stroke-linejoin="round" stroke-width="3"><path d="M261 64l15 9 15-9v28l-15 10-15-10Z" fill="#ffde54"/><path d="M276 73l15-9v28l-15 10Z" fill="#53dbab"/></g>'+star(117,79,12,'#fff3ad')
  ][art]
  const face=hostFace([0,1,4,2,1,3,1,2][art]).replace('<svg ','<svg x="134" y="49" width="132" height="132" ')
  const stars=Array.from({length:total},(_,i)=>{
    const x=total===7?204+25*i:213+34*(i%5)
    const y=total===10?251+23*Math.floor(i/5):263
    const scale=total===5 ? .82 : total===7 ? .62 : .54
    return '<g transform="translate('+x+' '+y+') scale('+scale+')"><path d="M0 -18 5 -6 18 -5 8 4 11 17 0 10 -11 17 -8 4 -18 -5 -5 -6Z" fill="'+(i<n?'#ffbe2b':'#f3e8d6')+'" stroke="'+(i<n?'#87410d':'#b9aa90')+'" stroke-width="2.5" stroke-linejoin="round"/>'+
      (i<n?'<path d="m-8-2 6-1 2-6" stroke="#fff7c8" fill="none" stroke-width="3" stroke-linecap="round"/>':'')+'</g>'
  }).join('')

  return `<svg class="award-art" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 400" width="400" height="400" role="img" aria-label="${title()}。称号、${rank}。${total}問中${n}問正解。${quip}" text-anchor="middle" font-family="Hiragino Sans, Hiragino Kaku Gothic ProN, Yu Gothic, Meiryo, sans-serif" font-weight="800" fill="${ink}">
    <defs>
      <clipPath id="inside"><rect x="11" y="11" width="378" height="378" rx="22"/></clipPath>
      <linearGradient id="award-gold" x2="0" y2="1"><stop stop-color="#fff1a5"/><stop offset=".62" stop-color="#ffcf45"/><stop offset="1" stop-color="#ffae32"/></linearGradient>
    </defs>
    <rect width="400" height="400" rx="29" fill="${ink}"/>
    <rect x="4" y="4" width="392" height="392" rx="26" fill="#ffda73" stroke="#fff0bd" stroke-width="2"/>
    <g clip-path="url(#inside)">
      <rect width="400" height="400" fill="${base}"/>
      <g fill="${bright}" opacity=".38">${rays}</g>
      <path d="M0 227 Q200 163 400 227 V400H0Z" fill="${cream}"/>
      <path d="M0 350H400V400H0Z" fill="${dark}"/>
      <g fill="#fffbed" font-size="19" letter-spacing="1.2"><text x="200" y="39">${title()}</text></g>
      <path d="M43 32h44m226 0h44" stroke="#fff0ab" stroke-width="3" stroke-linecap="round"/>
      ${star(98,32,6,'#ffe276')}${star(302,32,6,'#ffe276')}
      <g class="prize-burst">${bits}
        <path stroke="#ffe069" d="m47 55 6 8m71 22 3 6m220-31-4 8m-20 60 8-7M68 110l-6-6" stroke-width="6" stroke-linecap="round"/>
        <g fill="#ffdc62" stroke="${dark}" stroke-width="1.5">${leaves}<g transform="translate(400 0) scale(-1 1)">${leaves}</g></g>
      </g>
      <g class="prize-face">${face}${accents}</g>
      <g class="prize-ribbon" stroke="${ink}" stroke-width="3" stroke-linejoin="round">
        <path d="M58 179 13 178 23 205 11 234 69 228 71 202M342 179 387 178 377 205 389 234 331 228 329 202" fill="#fa8727"/>
        <path d="M38 216 69 228 68 204M362 216 331 228 332 204" fill="#b64b27"/>
        <path d="M38 160Q200 143 362 160V216Q200 235 38 216Z" fill="url(#award-gold)"/>
        <path d="M45 166Q200 150 355 166" stroke="#fffad8" fill="none"/>
        ${rank.length<=5?'<g stroke="none">'+star(69,187,10,dark)+star(331,187,10,dark)+'</g>':''}
        <text x="200" y="${rank.length>=9?200:203}" stroke="none" font-weight="900" fill="${ink}" font-size="${rank.length<=5?43:Math.min(39,Math.floor(296/rank.length))}" letter-spacing="${rank.length<=5?1.4:-.55}">${rank}</text>
      </g>
      <g class="prize-score">
        <text x="${total===10?50:55}" y="280" font-family="Arial,sans-serif" font-size="${total===10?42:51}" fill="${dark}">${n}</text>
        <text x="100" y="278" font-family="Arial,sans-serif" font-size="${total===10?23:29}">/ ${total}</text>
        <text x="149" y="276" font-size="16">正解</text>
        <path d="M181 249v30" stroke="#d5c7a8" stroke-width="2"/>
        ${stars}
      </g>
      <path d="M44 296h312" stroke="#d7c6a5" stroke-width="2" stroke-dasharray="3 5"/>
      <text class="prize-quip" x="200" y="330" font-size="${quip.length>17?17.5:20}" fill="${dark}">${quip}</text>
      <g fill="#fffbed"><path d="M92 369h47m122 0h47" stroke="#fff0ab" stroke-width="2" stroke-linecap="round"/>
        <text x="200" y="375" font-family="Arial,sans-serif" font-weight="bold" font-size="16">TakeKApp</text></g>
    </g>
    <rect x="11" y="11" width="378" height="378" rx="22" stroke="${ink}" stroke-width="3" fill="none"/>
  </svg>`
}

function cardPNG(){
  const svg=screenArea.querySelector('.award-art')
  const img=new Image()
  return new Promise((resolve,reject)=>{
    img.onerror=reject
    img.onload=()=>{
      try{
        const canvas=document.createElement('canvas')
        canvas.width=canvas.height=1080
        const ctx=canvas.getContext('2d')
        ctx.fillStyle='#122741'
        ctx.fillRect(0,0,1080,1080)
        ctx.drawImage(img,0,0,1080,1080)
        canvas.toBlob(blob=>blob?resolve(blob):reject(new Error('PNG')),'image/png')
      }catch(e){reject(e)}
    }
    img.src='data:image/svg+xml;charset=utf-8,'+encodeURIComponent(svg.outerHTML)
  })
}
const announcementURL='https://x.com/takekapp/status/2138206195999805616'
function xIntent(text,permalink){
  const url=new URL('https://x.com/intent/post')
  // X decides whether the final status URL is shown as a quoted post.
  url.searchParams.set('text',permalink?text+'\n'+permalink:text)
  return url.href
}
const sheet=document.getElementById('share-sheet')
const shareX=sheet.querySelector('#share-x'),more=sheet.querySelector('#share-more')
const shareStatus=sheet.querySelector('#sheet-status'),manual=sheet.querySelector('#manual-copy')
// Bind to the persistent links once, not each time results are rendered.
// Keep the X intent (including the post text) out of automatic outbound-link tracking.
shareX.addEventListener('click',event=>{
  event.stopPropagation()
  metrics.resultAction('share_intent',{method:'x'})
})
document.querySelector('footer .apps-link').addEventListener('click',()=>metrics.resultAction('app_list_click'))
document.getElementById('result-promo').addEventListener('click',e=>{
  const link=e.currentTarget
  metrics.resultAction('cross_app_click',{
    source_page_type:'game',source_path:location.pathname,destination_app:link.dataset.crossApp,
    link_position:link.dataset.crossAppPosition,link_url:link.href,language:document.documentElement.lang
  })
})
sheet.querySelector('.sheet-close').onclick=()=>sheet.close()
sheet.addEventListener('click',e=>{if(e.target===sheet)sheet.close()})
sheet.addEventListener('close',()=>appPromo.schedule())
function shareDestination(native,hasFile){
  more.querySelector('strong').textContent=native?'ほかのアプリでシェア':'結果をコピー'
  more.querySelector('small').textContent=native?(hasFile?'称号画像とゲームのリンクを送る':'結果とゲームのリンクを送る'):'結果とゲームのリンクをコピー'
  more.querySelector('.dest-icon').innerHTML=native?
    '<path d="M12 15V2m-5 5 5-5 5 5M5 10H3v11h18V10h-2"/>':
    '<rect x="8" y="8" width="13" height="13" rx="2"/><path d="M15 5V4a2 2 0 0 0-2-2H4a2 2 0 0 0-2 2v9a2 2 0 0 0 2 2h1"/>'
}
// Prepare the image before the tap so the native share sheet can open immediately.
function enableSharing(){
  const trigger=document.getElementById('share-result'), save=document.getElementById('save')
  const status=document.getElementById('share-status'),text=socialText(historyRows)
  let files,native=typeof navigator.share==='function'
  shareX.href=xIntent(text,announcementURL)
  shareX.querySelector('small').textContent=announcementURL?'告知ポストを引用（ゲームURL付き）':'結果とゲームのリンクをポスト'
  shareDestination(native,false)
  save.onclick=e=>{e.stopPropagation();metrics.resultAction('result_image_click')}
  trigger.onclick=()=>{
    metrics.resultAction('share_menu_open')
    shareStatus.textContent=''
    manual.hidden=true
    sheet.showModal()
    appPromo.schedule()
  }
  more.onclick=async()=>{
    metrics.resultAction('share_intent',{method:native?'native':'copy'})
    if(native){
      try{
        await navigator.share(files?{files,text}:{text})
        metrics.resultAction('share_handoff',{method:'native'})
        sheet.close()
      }catch(error){
        if(error.name==='AbortError')return
        native=false
        shareDestination(false,false)
        shareStatus.textContent='共有を開けませんでした。結果をコピーできます。'
      }
    }else{
      try{
        await navigator.clipboard.writeText(text)
        metrics.resultAction('copy_success',{method:'copy'})
        shareStatus.textContent='結果をコピーしました。'
      }catch{
        manual.value=text
        manual.hidden=false
        manual.select()
        shareStatus.textContent='選択した文章をコピーしてください。'
      }
    }
  }
  cardPNG().then(blob=>{
    if(!save.isConnected)return
    const fileName='AI-sommelier-'+count(historyRows)+'of'+gameSize+'.png'
    save.download=fileName
    const reader=new FileReader()
    reader.onload=()=>{save.href=reader.result;save.hidden=false}
    reader.readAsDataURL(blob)
    if(native&&navigator.canShare&&window.File){
      const images=[new File([blob],fileName,{type:'image/png'})]
      if(navigator.canShare({files:images,text})){
        files=images
        shareDestination(true,true)
      }
    }
  }).catch(()=>{status.textContent='画像を作れませんでした。文章のみシェアできます。'})
}
function result(celebrate=false){
  if(celebrate){
    // Store only completion, never scores, answers or a player ID.
    try{localStorage.setItem(completedKey,'1')}catch{}
    metrics.resultAction('level_end',{level_name:'ai_sommelier',question_count:gameSize})
    effect('prize',.12)
  }
  const v=votes(historyRows)
  let html='<div class="award">'+awardCard(historyRows)+'</div><div class="result-body">'+
    '<div class="share-bar"><button type="button" id="share-result" class="primary share-main" aria-haspopup="dialog" aria-controls="share-sheet">'+shareIcon+'結果をシェア</button>'+
    '<a id="save" class="save-image" hidden><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 2v13m-5-5 5 5 5-5M4 16v5h16v-5"/></svg>画像保存</a></div>'+
    '<p id="share-status" role="status"></p>'+
    '<div class="another-run">'+action('again','もう一度、利きAIに挑戦','secondary')+
    '</div>'
  const hit=historyRows.filter(r=>r.right)
  {
    const right=votes(hit)
    html+='<div class="model-stats" aria-label="AI別の正解数">'+models.map((m,i)=>'<div><span class="stat-name">'+mascot(i)+m+'</span><strong>'+(v[i]?right[i]+' / '+v[i]:'—')+'</strong></div>').join('')+'</div>'
  }

  if(previous)html+='<h2>ふたりの結果</h2><div class="duel-ranks">'+[previous,historyRows].map((rows,i)=>
    '<div>'+(i+1)+'人目　'+count(rows)+' / '+gameSize+'<strong>'+getAward(rows).rank+'</strong></div>').join('')+'</div>'
  if(!previous)html+=action('pass','同じ'+gameSize+'問を友だちに渡す','pass-link')
  display(html+'</div>',celebrate?'awarded':'enter')
  enableSharing()
}
screenArea.addEventListener('click',e=>{
  const key=e.target.closest('button')?.dataset.action
  if(key==='again'){newRun();return}
  if(key==='line'){showLine();return}
  if(key==='quiz'){poseQuestion();return}
  if(key?.startsWith('choose')){guessLine(Number(key.slice(-1)));return}
  if(key==='start'){newRun();return}
  if(key==='next'){if(at===gameSize-1)result(true);else{at++;question()}}
  if(key==='pass')display('<div class="center"><h2 class="stage">ここで交代です</h2><p>この画面のまま、次の人に渡してください。<br>'+gameSize+'問終わると、ふたりの結果が並びます。</p>'+
    action('second','2人目が始める')+action('cancel','結果に戻る','plain')+'</div>')
  if(key==='cancel')result()
  if(key==='second'){previous=historyRows;historyRows=[];at=0;metrics.start('friend');question()}
})
home()
