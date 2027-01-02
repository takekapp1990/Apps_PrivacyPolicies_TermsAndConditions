// Generate static pages with the current release state baked into the copy.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const copy = Object.fromEntries(['ja','en','es','ko'].map(lang=>[lang,require('./'+lang+'.json')]));
const args = process.argv.slice(2);
const state = args.includes('--released') ? 'released' : 'preview';
const read = name => fs.readFileSync(path.join(__dirname, name + '.html.in'), 'utf8').trim();
const layout = read('layout'), page = read('page'), article = read('article'), stores = read('stores');
const output = path.resolve(__dirname, '../../LearningStatistics');
for (const arg of args) assert(['--check', '--released'].includes(arg), 'Unknown option ' + arg);
const settings = {
  ja: {
    other: 'en', locale: 'ja_JP', currency: 'JPY', policyPath: 'privacy_policy_ja.html',
    appleBadge: 'JP_RGB_blk_100317', appleUrl: 'https://apps.apple.com/jp/app/id1563891317?l=ja',
    appleSupport: 'ja-jp',
    appleWidth: '131', playBadge: 'Japanese',
  },
  en: {
    other: 'ja', locale: 'en_US', currency: 'USD', policyPath: '../privacy_policy_en.html',
    appleBadge: 'US-UK_RGB_blk_092917', appleUrl: 'https://apps.apple.com/app/id1563891317?l=en-US',
    appleSupport: 'en-us',
    appleWidth: '144', playBadge: 'English',
  },
  es: {
    other: 'en', locale: 'es_MX', policyPath: 'privacy_policy_es.html',
    appleBadge: 'US-UK_RGB_blk_092917', appleUrl: 'https://apps.apple.com/app/id1563891317?l=es-MX',
    appleWidth: '144', playBadge: 'English',
  },
  ko: {
    other: 'en', locale: 'ko_KR', policyPath: 'privacy_policy_ko.html',
    appleBadge: 'US-UK_RGB_blk_092917', appleUrl: 'https://apps.apple.com/kr/app/id1563891317?l=ko',
    appleWidth: '144', playBadge: 'English',
  },
};
// The guides announce the app until both stores deliver it in that language. Then empty this set.
const upcoming = new Set();
const stateOf = lang => upcoming.has(lang) ? 'preview' : state;

// Same twelve months and cup counts as the app's lc3_800.py, image_2.
function salesChart(lang) {
  const ja = lang === 'ja';
  const iced = [22,18,25,43,65,72,93,88,68,41,33,24];
  const hot = [62,55,40,34,30,18,10,3,15,24,40,45];
  const x = i => 42 + i * 27;
  const y = n => 195 - n * 1.6;
  const series = (name, values) => {
    const points = values.map((n,i) => x(i) + ',' + y(n)).join(' ');
    const dots = values.map((n,i) =>
      '<circle cx="'+x(i)+'" cy="'+y(n)+'" r="3.8" data-value="'+n+'"/>');
    return '<g class="'+name+'"><polyline points="'+points+'"/>'+dots.join('')+'</g>';
  };
  const lines = [0,25,50,75,100].map(n =>
    '<path d="M35 '+y(n)+'h312"/><text x="26" y="'+(y(n)+5)+'">'+n+'</text>');
  const months = iced.map((_,i) => '<text x="'+x(i)+'" y="217">'+(i+1)+'</text>');
  const labels = ja ? '月ごとの売上数（杯）。アイスは' + iced.join('、') + '。ホットは' + hot.join('、')
    : 'Cups sold each month from January to December. Iced coffee, ' + iced.join(', ') + '. Hot coffee, ' + hot.join(', ');
  return [
    '<svg viewBox="0 0 360 244" role="img" aria-label="'+labels+'">',
    '<text x="0" y="16">'+(ja ? '杯' : 'Cups')+'</text>',
    '<g class="grid" text-anchor="end">'+lines.join('')+'</g>',
    '<g text-anchor="middle">'+months.join('')+'<text x="190" y="240">'+(ja ? '月' : 'Month')+'</text></g>',
    series('hot', hot), series('iced', iced), '</svg>'
  ].join('\n            ');
}

// The landing page uses a short, original illustration, separate from the app lesson.
function packs(weights) {
  const items = weights.map(weight => {
    const height = 34 + 3 * weight;
    const y = 76 - height;
    return `<div>
  <svg viewBox="0 0 64 82" aria-hidden="true" stroke="#193555" stroke-width="2.7" stroke-linejoin="round" stroke-linecap="round">
    <ellipse cx="32" cy="77" rx="26" ry="3" fill="#dce9f5" stroke="none"/>
    <path d="M23 ${y+1}v-5a5 5 0 0 1 5-5h8a5 5 0 0 1 5 5v5" fill="#fff"/>
    <rect x="12" y="${y+1}" width="43" height="${height-3}" rx="12" fill="#3b5a85"/>
    <rect x="9" y="${y}" width="42" height="${height-3}" rx="11" fill="currentColor"/>
    <path d="M16 ${y+13}q0-6 7-6h9" fill="none" stroke="white" opacity=".85"/>
    <path d="M17 66V53q0-4 4-4h18q4 0 4 4v13Z" fill="#fff" fill-opacity=".62" stroke-width="2.1"/>
    <path d="M18 55H42M36 55v4" stroke-width="2"/>
  </svg>
  <b>${weight}<small> kg</small></b>
</div>`;
  });
  return '<div class="packs">'+items.join('\n')+'</div>';
}

// Text comes from the locale files. Only explicitly provided markup bypasses escaping.
function fill(template, data, markup = {}) {
  return template.replace(/{{(\w+)}}/g, (_, key, index) => {
    if (Object.hasOwn(markup,key)) {
      const indent = template.slice(template.lastIndexOf('\n',index)+1,index).match(/^ */)[0];
      return markup[key].replaceAll('\n','\n'+indent);
    }
    assert.equal(typeof data[key], 'string', 'Missing '+data.lang+'.'+key);
    return data[key].replaceAll('&','&amp;').replaceAll('<','&lt;')
      .replaceAll('>','&gt;').replaceAll('"','&quot;');
  });
}
const author = {'@type':'Organization',name:'TakeKApp',url:'https://takekapp.com/'};
const appFile = 'app_introduction.html';
const catalog = require('./columns/catalog.cjs');
const indexFile = 'columns/index.html';
const base = 'https://takekapp.com/LearningStatistics/';
const names = {en:'English',ja:'日本語',es:'Español',ko:'한국어'};
// These landing pages come from the Flutter project. Their guides are generated here.
const imported = {es:names.es,ko:names.ko};
// This one has a landing page from the Flutter project and no guides yet.
const landingOnly = {pt:'Português'};
const hasLanding = lang => !Object.hasOwn(imported,lang);
const canonicalPath = filename => filename === indexFile ? 'columns/' : filename;

function schema(data, kind) {
  const {lang,canonical,brand,name,description,headline,schemaText,currency,hubTitle} = data;
  const here = base+lang+'/';
  const url = here+canonical;
  if (kind === 'app') return {
    '@context':'https://schema.org', '@type':'SoftwareApplication',
    name, alternateName:copy[data.other].brand, applicationCategory:'EducationalApplication',
    // List the languages that both stores deliver.
    operatingSystem:'Android, iOS', inLanguage:state==='preview'?['ja','en']:['ja','en','es','ko'],
    description:schemaText, url, image:base+'images/landing/icon.png',
    offers:{'@type':'Offer',price:'0',priceCurrency:currency}, author
  };
  const crumbs = [[brand, appFile], [hubTitle, canonicalPath(indexFile)]];
  if (kind==='article') crumbs.push([headline, canonical]);
  const main = kind==='article' ? {
    '@type':'Article',headline,mainEntityOfPage:url,author,
    isPartOf:{'@type':'CollectionPage',url:here+canonicalPath(indexFile)}
  } : {
    '@type':'CollectionPage',name:hubTitle,
    mainEntity:{'@type':'ItemList', itemListElement:catalog.map(({file},i)=>({
      '@type':'ListItem',position:i+1,url:here+file
    }))}
  };
  return {'@context':'https://schema.org','@graph':[
    {...main,url,description,inLanguage:lang,publisher:author,isAccessibleForFree:true,
      image:base+'images/'+lang+'/'+data.shareImage},
    {'@type':'BreadcrumbList',itemListElement:crumbs.map(([label,file],i)=>({
      '@type':'ListItem',position:i+1,name:label,item:here+file
    }))}
  ]};
}

const toolScreens = require('./tool-screens.cjs');
const appPanel = read('app-panel');
const viewer = read('viewer');
function renderPanel(data, stores) {
  const {screen,rule}=data;
  const shot=toolScreens[screen] || {width:975,height:1520};
  const height=shot.heights?.[data.lang] ?? shot.height;
  return fill(appPanel,{
    ...data,screenAlt:data.screens[screen],freeRule:data.rules[rule],
    currentBenefit:stateOf(data.lang)==='preview'?data.currentBenefit:'',
    shotWidth:String(shot.width),shotHeight:String(height)
  },{stores});
}
const card = read('card');
function cards(data, topics, keys, full=false) {
  const items = keys.map(key=>{
    const {file,headline,summary}=topics.get(key);
    const snippet = fill(card,{id:key,headline,summary,href:data.up+file,root:data.root});
    return full ? snippet.replaceAll('h3>', 'h2>') : snippet;
  });
  return '<div class="articles">'+items.join('\n')+'</div>';
}
function save(data,kind,body) {
  const cardImage=kind==='app' ? {shareImage:'share.png',cardWidth:'1024',cardHeight:'500'} :
    {shareImage:'columns/'+(data.id||'index')+'.png',imageAlt:data.shareTitle,cardWidth:'1200',cardHeight:'630'};
  const context={...data,...cardImage,entryLabel:kind==='app'?data.getApp:data.appEntry};
  // Browsers may break a Korean line between a percent sign and its particle.
  if (data.lang==='ko') body=body.replace(/%(?=[가-힣])/g,'%&NoBreak;');
  const guideLanguages=kind==='app'?'':'    <nav class="guide-languages" aria-label="'+data.languages+'">'+
    Object.entries(names).map(([code,name])=>'\n      '+(code===data.lang
      ? '<span lang="'+code+'" aria-current="true">'+name+'</span>'
      : '<a href="'+data.root+code+'/'+data.filename+'" hreflang="'+code+'" lang="'+code+'">'+name+'</a>')).join('')+'\n    </nav>';
  const more=kind==='app'?{...imported,...landingOnly}:imported;
  const html = fill(layout,context,{
    // The rounded headline font has no Hangul or accented letters. Those pages use system fonts.
    fontPreload:hasLanding(data.lang)
      ? '  <link rel="preload" href="'+data.root+'fonts/rounded.woff" as="font" type="font/woff" crossorigin>':'',
    guideLanguages,
    moreAlternates:Object.keys(more).map(other=>
      '\n  <link rel="alternate" hreflang="'+other+'" href="'+base+other+'/'+data.canonical+'">').join(''),
    moreLinks:kind==='app'?Object.entries(more).map(([other,name])=>
      '\n      <a class="more-language" href="../'+other+'/'+appFile+'" hreflang="'+other+'" lang="'+other+'">'+name+'</a>').join(''):'',
    viewer:fill(viewer,context),
    articleStyle:kind==='app'?'':'<link rel="stylesheet" href="'+data.root+'article.css">',
    jsonSchema:JSON.stringify(schema(context,kind),null,2).replaceAll('<','\\u003c'),body
  }).replace(/^ +$/gm,'').replace(/^\n(?=  <title>|    <nav class="takekapp|    <p class="source)/gm,'')+'\n';
  writePage(path.join(output,data.lang,data.filename),html);
}

// The landing pages in the other languages come from Flutter. Reapply the same site-only
// assets after refreshing those pages, without taking ownership of their copy.
function writePage(file,html) {
  if (path.basename(file) === appFile) {
    const dock = '  <link rel="stylesheet" href="../store-dock.css">\n' +
      '  <script defer src="../store-dock.js"></script>\n';
    assert(html.includes('</head>'), 'Missing head in '+file);
    html = html.replace(dock,'').replace('</head>',dock+'</head>');
    const lang = path.basename(path.dirname(file));
    if (Object.hasOwn(imported,lang)) html = linkGuides(html,copy[lang],file);
  }
  if (args.includes('--check')) assert(fs.readFileSync(file,'utf8')===html,'Stale '+file);
  else {
    fs.mkdirSync(path.dirname(file),{recursive:true});
    fs.writeFileSync(file,html);
  }
  console.log(state,file);
}

// Add the same three entrances to the guides after every refresh from Flutter:
// the header, the coin experiment and the footer.
function linkGuides(html,{lpGuides,lpCoin,allGuides},file) {
  const coin=catalog.find(({id})=>id==='coin').file;
  const links=[
    ['      <a href="../en/'+appFile+'"', '      <a class="guides-entry" href="'+indexFile+'">'+lpGuides+'</a>\n'],
    ['      </div>\n      <div class="lab">', '        <p><a class="guides-entry" href="'+coin+'">'+lpCoin+'</a></p>\n'],
    ['      <a href="mailto:', '      <a class="guides-entry" href="'+indexFile+'">'+allGuides+'</a>\n']
  ];
  html=html.replace(/^.*class="guides-entry".*\n/gm,'');
  for (const [before,link] of links) {
    assert.equal(html.split(before).length,2,'Check the guide entrance in '+file+': '+before.trim());
    html=html.replace(before,link+before);
  }
  return html;
}

for (const lang of Object.keys(copy)) {
  const {other}=settings[lang];
  const common = {...copy[lang], ...copy[lang][stateOf(lang)], ...settings[lang], lang,
    tryAnchor:hasLanding(lang)?'try':'experiment',
    otherLocale:settings[other].locale};
  const badges=fill(stores,common);
  const topics=new Map(catalog.map(topic=>{
    const content=require(topic.id==='mean'?'./article-'+lang+'.json':'./columns/'+topic.id+'-'+lang+'.json');
    return [topic.id,{...topic,...content,summary:topic[lang]}];
  }));
  function context(filename, extra={}) {
    const up=filename.startsWith('columns/')?'../':'';
    return {...common,filename,canonical:canonicalPath(filename),up,root:up+'../',
      lp:filename===appFile?'':up+appFile,index:up+indexFile,
      ogType:'website',shareTitle:common.name,script:filename===appFile?'statistics':'article',...extra};
  }

  if (hasLanding(lang)) {
    const app=context(appFile);
    save(app,'app',fill(page,app,{
      chart:salesChart(lang),stores:badges,backpacks:packs([3,4,5,6,7]),shared:packs([5,5,5,5,5]),
      picks:cards(app,topics,['study','score','coin'])
    }));
  }
  const index=context(indexFile,{
    screen:'exercises',rule:'quiz',toolHeading:common.hubNext,toolInfo:common.hubBenefit,
    pageTitle:common.hubMeta,shareTitle:common.hubTitle,description:common.hubDesc,
    ogText:common.hubDesc,tweet:common.hubDesc
  });
  save(index,'index',fill(read('columns'),index,{appPanel:renderPanel(index,badges),cards:cards(index,topics,[...topics.keys()],true)}));
  for (const topic of topics.values()) {
    const {id,file,headline,description,relatedIds,practice}=topic;
    const data=context(file,{...topic,ogType:'article',shareTitle:headline,
      ogText:description,tweet:description,practiceId:practice});
    const opening=id==='mean'
      ? '<p class="definition"><span><strong>{{meanTerm}}</strong>{{meanDefinition}}</span> <span><strong>{{medianTerm}}</strong>{{medianDefinition}}</span></p>'
      : '<p class="definition">{{intro}}</p>';
    const illustration=id==='mean'?read('columns/shops'):
      '<img class="cover" src="{{root}}images/landing/{{id}}.svg" alt="" width="220" height="152">';
    const reference=data.referenceUrl
      ? fill('<br><a class="source-link" href="{{referenceUrl}}">{{referenceTitle}}</a>',data) : '';
    const jump=id==='score' ? fill('<a class="link" id="score-jump" href="#score" hidden>{{jumpLabel}} ↓</a>',data) : '';
    // The imported landing pages only have the coin experiment to return to.
    const practiceEntry=hasLanding(lang)||practice==='experiment'
      ? fill('    <a class="link practice" href="{{lp}}#{{practiceId}}">{{practiceLink}} →</a>',data) : '';
    save(data,'article',fill(article,data,{
      reference,jump,practiceEntry,
      appPanel:renderPanel(data,badges),opening:fill(opening,data),illustration:fill(illustration,data),
      lesson:fill(read('columns/'+id),data),cards:cards(data,topics,relatedIds)
    }));
  }
}

for (const lang of Object.keys({...imported,...landingOnly})) {
  const file = path.join(output,lang,appFile);
  writePage(file,fs.readFileSync(file,'utf8'));
}
