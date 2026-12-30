'use strict';
const live='/', blog=live+'blog/', about=live+'about.html';
const diary=blog+'posts/dev/ja/2026-05-22-good-luck-maker-diary-app-development.html';

const $=s=>document.querySelector(s);
const esc=s=>String(s??'').replaceAll('&','&amp;').replaceAll('"','&quot;').replaceAll('<','&lt;').replaceAll('>','&gt;');
const paths={
 book:'<path d="M12 6Q6 2 2 5v14q5-3 10 0 5-3 10 0V5q-4-3-10 1v13"/>',
 language:'<circle cx="12" cy="12" r="9.5"/><ellipse cx="12" cy="12" rx="4.6" ry="9.5"/><path d="M3 12h18"/>',
 down:'<path d="m6 9 6 6 6-6"/>', right:'<path d="m9 5 7 7-7 7"/>',left:'<path d="m15 5-7 7 7 7"/>',
 arrow:'<path d="M4 12h16m-7-7 7 7-7 7"/>', out:'<path d="M5 19 19 5M6 5h13v13"/>',
 close:'<path d="m6 6 12 12M6 18 18 6"/>',menu:'<path d="M3 6h18M3 12h18M3 18h18"/>',
 play:'<path d="M7 5.9q0-1.8 1.8-.9l10.6 6q1.7 1 0 2l-10.6 6q-1.8 1-1.8-.9Z" fill="currentColor" stroke="none"/>',
 phone:'<rect x="5" y="2" width="14" height="20" rx="3"/><path d="M10 18h4"/>',
 download:'<path d="M12 3v12m-5-5 5 5 5-5M4 15v5h16v-5"/>',
 game:'<path d="M7 6h10c4 0 7 14 3 14-2 0-4-4-5-4H9c-1 0-3 4-5 4C0 20 3 6 7 6Z"/><path d="M8 9v5m-2.5-2.5h5M15 12h.3m2.3-2h.3"/>',
 pen:'<path d="M4 15 16 3q1-1 2 0l3 3q1 1 0 2L9 20l-6 1Zm10-10 5 5M4 15l5 5"/>',
 home:'<path d="m2 11 10-9 10 9M5 9v12h5v-7h4v7h5V9"/>',
 star:'<path fill="currentColor" stroke="none" d="M10 2q1 9 9 10-8 1-9 10Q9 13 1 12q8-1 9-10Zm9-2q0 5 5 5-5 0-5 5 0-5-5-5 5 0 5-5Z"/>'
};
function ic(name){return `<svg class="ic i-${name}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${paths[name]}</svg>`}
const img=(url,cls='',alt='')=>`<img src="${esc(url)}" class="${cls}" alt="${esc(alt)}" draggable="false">`;
const ext=(url,txt,cls='',extra='')=>`<a href="${esc(url)}" class="${cls}" target="_blank" rel="noopener noreferrer" ${extra}>${txt}</a>`;
const mediaRoot = '/commonImages/home/';
const brand = '<a class="brand" href="#top"><span aria-hidden="true" class="die die-classic">'
    + '<img src="/commonImages/home/brand/take-k-app-logo-250x250.png" alt=""></span>TakeKApp</a>';
const neutralCovers = new Set(['NumberPlaceHint', 'PostDrafts', 'NemuCue', 'Meiro25MojiQuiz',
    'VersaMemo', 'MyDreams100', 'MemoWinkAlbum', 'AwaAwaPon', 'Tificat']);
const appsById = new Map(appsData.map(app => [app.id, app]));
let lang = getPreferredLanguage(), txt, ui, ja, items, byId, slides, special;
let active, shot = 0;

// The site home has no Hebrew UI. Respect explicit choices, including English.
function prefersSharedDiceHebrew() {
    const query = new URLSearchParams(location.search).get('lang');
    let saved;
    try { saved = localStorage.getItem('preferred-language'); } catch {}
    const tag = query || saved || navigator.languages?.[0] || navigator.language;
    return /^(he|iw)([-_]|$)/i.test(tag);
}

function localApp(id) {
    const app = appsById.get(id);
    const locale = app?.locales[lang];
    const meta = homeMedia[id];
    if (!locale || !meta) return null;
    const store = meta.stores[lang] || {};
    let android = store.android || app.android;
    if (android && android !== '#' && !['ja', 'en'].includes(lang)) {
        const play = new URL(android);
        play.searchParams.set('hl', ({zh_CN:'zh-CN', zh_TW:'zh-TW'})[lang] || homeLanguageTag(lang));
        android = play.href;
    }
    const screenLang = meta.images[lang] ? lang : 'en';
    const shots = Array.from(meta.images[screenLang] || '', n => mediaRoot + 'shots/' + id + '-' + screenLang + n + '.webp');
    const lp = id === 'SharedDice' && prefersSharedDiceHebrew()
        ? '/SharedDice/landing_pages/he/landing_page_he.html'
        : new URL(locale.lp, 'https://takekapp.com/').pathname;
    const trial = meta.trial ? new URL(meta.trial, new URL(lp, location.href)) : null;
    const pitch = homePitches[id][lang];
    const summary = pitch.replace('|', '');
    const coverName = !['ja','en'].includes(lang) && ['Meiro25MojiQuiz','Tificat'].includes(id) ? id + '-' + lang : id;
    const coverSet = !ja && neutralCovers.has(id) ? 'neutral/' : 'art/';
    const version = meta.coverVersion ? '?v=' + meta.coverVersion : '';
    return {
        id, lp, title: locale.title, detail: locale.description || summary, pitch,
        icon: mediaRoot + 'icons/' + id + '.webp',
        cover: meta.cover || mediaRoot + coverSet + coverName + '.svg' + version, shots, screenLang,
        short: ja ? meta.short : (meta.localizedShort?.[lang] ?? summary),
        trial: trial ? trial.pathname + trial.hash : null, action: ja ? meta.action : ui.trial,
        android, ios: store.ios || app.ios, terms: store.terms, privacy: store.privacy
    };
}

function prepare() {
    txt = getHomeText(lang);
    ui = getHomeLabels(lang);
    ja = lang === 'ja';
    special = ja && window.appFilms ? window.yearEnd2026 : null;
    document.documentElement.lang = homeLanguageTag(lang);
    document.documentElement.dir = lang === 'ar' ? 'rtl' : 'ltr';
    document.title = 'TakeKApp · ' + txt.apps;
    const order = new Set([...featureOrder, ...Object.keys(homeMedia)]);
    items = Array.from(order, localApp).filter(Boolean);
    byId = Object.fromEntries(items.map(i => [i.id, i]));
    slides = [null, ...items];
}

function heading(i){
 if(!ja)return esc(i.title);
 const [main,sub]=i.title.split(' - ');
 let title=esc(main).replace('あわあわポン','<wbr><span class="phrase">あわあわポン</span>').replace('あみだくじメーカー：','あみだくじメーカー：<wbr>').replace('グループ分け','<span class="phrase">グループ分け</span>').replace('住宅ローン管理','<wbr><span class="phrase">住宅ローン管理</span>');
 return title+(sub?`<span class="subtitle"><span class="sep"> - </span>${esc(sub).replace("仮眠・寝かしつけのバイブアラーム","<span class=phrase>仮眠・寝かしつけの</span><wbr><span class=phrase>バイブアラーム</span>").replace("一筆書き脳トレ","<wbr><span class=phrase>一筆書き脳トレ</span>")}</span>`:'');
}
const preview=(i,text,cls='')=>`<button type="button" class="preview ${cls}" data-id="${i.id}" aria-haspopup="dialog" aria-label="${esc(i.title+' · '+(i.shots.length ? ui.preview : ui.download))}">${text}</button>`;
function nav(){
 const links=`<a href="#collection">${txt.apps}</a>${ext(blog,ic('book')+txt.diary,'diary')}${ext(about,txt.about)}<a href="#contact">${txt.contact}</a>`;
 $('header').innerHTML=`<div class="wrap head">${brand}<nav>${links}</nav>
  ${ext(blog,ic('book')+txt.diary,'diary mobile')}
  <label class="language">${ic('language')}<span>${txt.language}</span>${ic('down')}
  <select aria-label="${esc(ui.languageName)}">${Object.keys(homeLocales).map(l=>`<option value="${l}" ${lang===l?'selected':''}>${homeLocales[l][0]}</option>`).join('')}</select></label>
  <button class="hamburger" aria-label="${esc(ui.menu)}" aria-expanded="false" aria-controls="menu">${ic('menu')}</button></div><nav id="menu" hidden>${links}</nav>`;
 $('footer').innerHTML=`<div class="wrap footer"><div>${brand}<p>© TakeKApp</p></div><div>${ext(blog,txt.diary)}${ext(about,txt.about)}${ext('https://handytools.takekapp.com/',txt.webTools)}${ja ? ext('/games/ai-sommelier/','AIソムリエ検定') : ''}${ext(live+'privacy_policy.html',txt.privacy)}</div><div><b>${txt.contact}</b><a href="mailto:takekapp1990@gmail.com">takekapp1990@gmail.com</a></div>
  <div><b>${txt.follow}</b>${ext('https://x.com/takekapp','X')}${ext('https://github.com/takekapp1990','GitHub')}${ext('https://buymeacoffee.com/takekapp1990','Buy Me a Coffee')}</div></div>`;
}
function article(){
 if(!ja)return ext(blog,ic('book')+txt.diary+ic('arrow'),'diary-link');
 return ext(diary,`${img(mediaRoot+'penguin.png')}<div><span>${ic('book')} 開発日記 <time>2026.05.22</time></span><strong>日記が続かなくて落ち込むのが嫌で、<span class="story-end">「絶対幸せ日記」を作りました</span></strong></div>${ic('arrow')}`,'article');
}
function trialLink(app) {
    if (!app.trial) return '';
    const label = ui.trial;
    return `<a class="try" href="${esc(app.trial)}" aria-label="${esc(label + ' · ' + app.title)}">${ic('play')}${esc(label)}</a>`;
}

function dicePanel(){
 const side=n=>'<span>'+Array.from({length:n},()=>'<i></i>').join('')+'</span>';
 return '<div aria-hidden="true" class="pair-art blue"><div>'+side(2)+side(4)+'</div></div>';
}
function card(app) {
    const image = `<div class="cover">${app.id === 'SharedDice' ? dicePanel() :
            `<img width="1080" height="384" alt="" draggable="false" loading="lazy" src="${esc(app.cover)}">`}</div>`;
    return `<article class="card" data-app="${app.id}" id="card-${app.id}">
        ${image}
        <div class="app-main">
            ${img(app.icon, 'app-icon')}
            <div class="name">
                <div class="app-label">
                    <h3><a class="title-link" href="${esc(app.lp)}">${heading(app)}</a></h3>
                </div>
                ${ic('right')}
            </div>
            <p>${esc(app.short)}</p>
        </div>
        ${ja && window.appFilms ? appFilms.button(app) : ''}
    </article>`;
}

function listing() {
    $('#collection').innerHTML = `<div class="bar">
        <h2>${txt.apps}<span class="count">${items.length}</span></h2>
        ${special?.filters() ?? ''}
        </div>
        <div class="cards wide">${items.map(card).join('')}</div>`;
}

function drawShot(next){
 shot=(next+active.shots.length)%active.shots.length;
 $('.big-shot').src=active.shots[shot];$('.big-shot').alt=active.title+' · '+ui.screenshots+' '+(shot+1);
 $('.position').textContent=(shot+1)+' / '+active.shots.length+(lang===active.screenLang?'':' · '+homeLocales[active.screenLang][0]);
}
function openApp(id){
 const i=active=byId[id],dialog=$('#app-preview');
 const badges = '/commonImages/';
 const playBadge = badges + 'badgeAndroid/GetItOnGooglePlay_Badge_Web_color_' + (ja?'Japanese':'English') + '.png';
 const iosBadge = badges + 'badgeiOSAppStore/Download_on_the_App_Store_Badge_' + (ja?'JP_RGB_blk_100317':'US-UK_RGB_blk_092917') + '.svg';
 const storeAttrs = 'data-analytics-app="' + i.id + '" data-analytics-position="hero"';
 dialog.innerHTML=`<div class="detail ${i.shots.length?'':'no-shot'}">
 <button class="close" autofocus aria-label="${ui.close}">${ic('close')}</button>
 <div class="detail-name">${img(i.icon,'app-icon')}<h2 id="app-title">${heading(i)}</h2></div>
 ${i.shots.length?`<div class="gallery"><img class="big-shot" alt=""><div class="pager">${i.shots.length>1?`<button data-step="-1" aria-label="${ui.prev}">${ic('left')}</button>`:''}<span class="position" aria-live="polite"></span>${i.shots.length>1?`<button data-step="1" aria-label="${ui.next}">${ic('right')}</button>`:''}</div></div>`:''}
 <div class="more"><p>${esc(i.detail)}</p><div class="detail-links">${ext(i.lp,(ja?'公式のアプリ紹介':ui.aboutApp)+ic('out'),'intro-link')}${trialLink(i)}</div>
 <div class="badges">${i.android&&i.android!=='#'?ext(i.android,img(playBadge,'','Google Play'),'',storeAttrs):''}
 ${i.ios&&i.ios!=='#'?ext(i.ios,img(iosBadge,'','App Store'),'',storeAttrs):''}</div>
 ${i.terms&&i.privacy?`<div class="legal">${ext(i.terms,ui.terms)}${ext(i.privacy,txt.privacy)}</div>`:''}
 ${ja&&i.id==='GoodLuckMaker'?ext(diary,ic('book')+' このアプリを作った理由','diary-link'):''}</div></div>`;
 if(i.shots.length)drawShot(0);
 dialog.showModal();dialog.scrollTop=0;schedule();
}
function closeMenu(){
 $('#menu').hidden=true;$('.hamburger').setAttribute('aria-expanded','false');$('.hamburger').innerHTML=ic('menu');
}

function moreLinks() {
    const tools = 'https://handytools.takekapp.com/' + (ja ? 'ja/' : lang === 'en' ? 'en/' : '');
    const faq = [
        [txt.priceQuestion, esc(txt.priceAnswer)],
        [txt.storeQuestion, esc(txt.storeAnswer)],
        [txt.supportQuestion, esc(txt.supportAnswer) + ' <a href="mailto:takekapp1990@gmail.com">takekapp1990@gmail.com</a>']
    ];
    const guides = ['ja','en'].includes(lang) ? [
        ext(blog + 'posts/dev/' + lang + '/2025-11-23-casual-game-failure.html',
            ja ? 'カジュアルゲームが爆死した話' : 'The story of a casual game failure'),
        ext(blog + 'posts/dev/' + lang + '/2026-01-03-awaawapon-tournament-reflection.html',
            ja ? 'あわあわポンの大会を終えて' : 'Looking back on the Awa Pop tournament')
    ].join('') : ext(blog, txt.diary);
    return '<div class="wrap after">' + article() +
        '<aside class="resources"><div><h2>' + txt.guides + '</h2>' + guides + '</div>' +
        '<div><h2>' + txt.webTools + '</h2><p>' + txt.webDescription + '</p>' +
        ext(tools,txt.openTools+ic('out')) + '</div></aside>' +
        '<section class="home-faq" id="faq"><h2>' + txt.faq + '</h2>' +
        faq.map(([q,a]) => '<details><summary>'+esc(q)+'</summary><p>'+a+'</p></details>').join('') +
        '</section></div>';
}

function render() {
    prepare();
    nav();
    $('#dynamic-app-container').innerHTML = intro() +
        '<section class="wrap" id="collection"></section>' + moreLinks() +
        '<dialog id="app-preview" aria-labelledby="app-title"></dialog>';
    listing();
    slideEvents();
    special?.mount(deckAbort.signal);
    if (ja) window.appFilms?.mount(deckAbort.signal);
    for (const dlg of document.querySelectorAll('dialog')) {
        dlg.addEventListener('click', e => { if (e.target === dlg) dlg.close(); });
        dlg.addEventListener('close', schedule);
    }
}

document.addEventListener('change', e => {
    if (e.target.matches('.language select')) switchLanguage(e.target.value);
});
document.addEventListener('keydown',e=>{
 if(e.key==='Escape'&&!$('#menu').hidden)closeMenu();
 if ($('#app-preview').open && active.shots.length && ['ArrowLeft', 'ArrowRight'].includes(e.key)) {
     e.preventDefault();
     drawShot(shot + (e.key === 'ArrowRight' ? 1 : -1));
 }
});
document.addEventListener('click',e=>{
 const b=e.target.closest('button');
 if(!b?.matches('.hamburger'))closeMenu();
 if(!b)return;
 let d=b.dataset;
 if(b.matches('.hamburger')){
  if(!$('#menu').hidden)closeMenu();
  else{$('#menu').hidden=false;b.setAttribute('aria-expanded','true');b.innerHTML=ic('close')}
 }
 if(d.id)openApp(d.id);
 if(b.matches('.close'))b.closest('dialog').close();
 if(d.step)drawShot(shot+Number(d.step));
});
render();
if (location.hash === '#apps') $('#collection').scrollIntoView({ behavior: 'instant' });
