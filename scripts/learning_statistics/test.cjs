// Run from the website checkout with Playwright and a local Chrome installation.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const {chromium} = require('playwright');
const site = path.resolve(__dirname,'../..');
const origin = 'https://takekapp.com';
const base = origin + '/LearningStatistics/';
const widths = [320,375,390,430,768,820,1024,1280,1440];
const errors = [];

// Without /jp/, the Japanese badge can open the US storefront in English.
function storeUrls(lang) {
  const apple = {ja:'jp/app/id1563891317?l=ja',en:'app/id1563891317?l=en-US',
    es:'app/id1563891317?l=es-MX',ko:'kr/app/id1563891317?l=ko'};
  return [
    'https://apps.apple.com/'+apple[lang],
    'https://play.google.com/store/apps/details?id=com.learning_statistics_takekapp.takekapp1990.prod&hl='+lang
  ];
}

async function layout(p, context) {
  const dims = await p.evaluate(() => [document.documentElement.scrollWidth,innerWidth]);
  assert(dims[0] <= dims[1], context+' scroll width '+dims);
}

const catalog=require('./columns/catalog.cjs');
// Portuguese has a landing page and no guides.
const languages=['en','es','ja','ko'];
// Only the Japanese and English landing pages have the practice sections besides the coin.
const hasLanding=lang=>['ja','en'].includes(lang);

async function checkLanguages(p,lang,file) {
  const canonical=file.replace(/index[.]html$/,'');
  const alternates=await p.locator('link[hreflang]').evaluateAll(links=>links.map(l=>l.hreflang+' '+l.href).sort());
  assert.deepEqual(alternates,languages.map(l=>l+' '+base+l+'/'+canonical));
  const row=p.locator('.guide-languages');
  assert.deepEqual(await row.locator('a').evaluateAll(links=>links.map(a=>a.lang+' '+a.href).sort()),
    languages.filter(l=>l!==lang).map(l=>l+' '+base+l+'/'+file));
  assert.equal(await row.locator('[aria-current]').getAttribute('lang'),lang);
}
const sitemap=fs.readFileSync(path.join(site,'sitemap.xml'),'utf8');

async function checkLibrary(p,lang,other,name) {
  const root=base+lang+'/';
  const index='columns/index.html';
  const hrefs=items=>items.map(a=>a.href);
  const titles=new Set();
  async function metadata(file,kind) {
    await p.evaluate(()=>document.fonts.ready);
    await layout(p,name+' '+file);
    assert.equal(p.url(),root+file);
    const canonical=file.replace(/index[.]html$/,'');
    assert.equal(await p.locator('link[rel=canonical]').getAttribute('href'),root+canonical);
    assert(sitemap.includes('<loc>'+root+canonical+'</loc>'));
    await checkLanguages(p,lang,file);
    const title=await p.title();
    assert(!titles.has(title)); titles.add(title);
    const [page,breadcrumb]=JSON.parse(await p.locator('script[type="application/ld+json"]').textContent())['@graph'];
    assert.equal(page['@type'],kind);
    assert.equal(page.url,root+canonical);
    const image=await p.locator('meta[property="og:image"]').getAttribute('content');
    assert.equal(image,page.image);
    assert(image.startsWith(base+'images/'+lang+'/columns/'));
    assert(fs.existsSync(path.join(site,new URL(image).pathname)),image);
    assert.equal(breadcrumb.itemListElement.at(-1).item,page.url);
    assert.equal(await p.locator('.language').getAttribute('href').then(v=>new URL(v,p.url()).href),base+other+'/'+file);
    await p.locator('img[src]').evaluateAll(imgs=>Promise.all(imgs.map(i=>{i.loading='eager';return i.decode()})));
    // Simulate a search visitor who can reach both stores without first visiting the LP.
    const entry=p.locator('header .app-entry');
    assert(await entry.isVisible(),name+' missing app link');
    assert.equal(await entry.getAttribute('href'),'#download');
    assert(await p.locator('header').evaluate(h=>h.offsetHeight<93),name+' wrapped header');
    assert.equal(await p.locator('.app-actions .link').evaluate(a=>a.href),root+'app_introduction.html');
    if(kind==='Article'){
      const hint=p.locator('.try-in-app');
      assert.equal(await hint.getAttribute('href'),'#download');
      assert(await hint.isVisible());
      assert.deepEqual(await p.locator('#download,.more').evaluateAll(nodes=>nodes.map(e=>e.id)),['download','']);
    }
    const actions=await p.evaluate(()=>{
      const links=[...document.querySelectorAll('#download .stores a')];
      for(const a of links) {
        a.addEventListener('click',e=>e.preventDefault(),{once:true});
        a.click();
      }
      return window.dataLayer.filter(e=>e[1]==='app_store_click').map(e=>e[2]);
    });
    assert.deepEqual(actions.map(a=>a.store_name),['app_store','google_play']);
    assert.deepEqual(actions.map(a=>a.link_url),storeUrls(lang));
    assert(actions.every(a=>a.lp_path===new URL(root+canonical).pathname &&
      a.lp_language===lang && a.app_name==='LearningStatistics' && a.link_position==='download'));
    if (p.viewportSize().width===390 || p.viewportSize().width===1280) {
      await p.locator(kind==='Article'?'.try-in-app':'header .app-entry').click();
      assert.equal(p.url(),root+file+'#download');
      assert(await p.locator('#download .stores').evaluate(e=>e.getBoundingClientRect().bottom<=innerHeight));
      await p.locator('.app-screen').click();
      await p.locator('dialog[open] img').evaluate(img=>img.decode());
      await p.keyboard.press('Escape');
      await p.locator('dialog').waitFor({state:'hidden'});
    }
    return page;
  }
  async function enlarged(file) {
    const style=await p.addStyleTag({content:'html {font-size:200% !important}'});
    await layout(p,name+' 200% '+file);
    await style.evaluate(el=>el.remove());
  }
  await p.locator(hasLanding(lang)?'.shelf .action':'footer .guides-entry').click();
  const list=await metadata(index,'CollectionPage');
  const urls=catalog.map(({file})=>root+file);
  assert.deepEqual(list.mainEntity.itemListElement.map(item=>item.url),urls);
  assert.deepEqual(await p.locator('.story-card').evaluateAll(hrefs),urls);
  await enlarged(index);
  for (const {id,file,practice,relatedIds} of catalog) {
    await p.locator('[data-topic="'+id+'"]').click();
    const article=await metadata(file,'Article');
    assert.equal(article.headline,await p.locator('h1').textContent());
    if(hasLanding(lang) || practice==='experiment') {
      assert.equal(await p.locator('.practice').evaluate(a=>a.href),root+'app_introduction.html#'+practice);
    } else assert.equal(await p.locator('.practice').count(),0);
    assert.deepEqual(await p.locator('.more .story-card').evaluateAll(hrefs),
      relatedIds.map(k=>root+catalog.find(g=>g.id===k).file));
    if (id==='study') {
      await p.locator('.answer summary').click();
      assert(await p.locator('.answer p').first().isVisible());
    } else if (id==='score') {
      await p.locator('#score-jump').click();
      assert(new URL(p.url()).hash==='#score');
      const results=p.locator('#score .values b');
      assert.deepEqual(await results.allTextContents(),['+1','60']);
      await p.locator('#score [data-sd="10"]').click();
      assert.deepEqual(await results.allTextContents(),['+1.5','65']);
      for (const sd of ['0','-1','']) {
        await p.locator('#score-sd').fill(sd);
        assert(await p.locator('.score-warning').isVisible());
        assert(await p.locator('.score-ruler').isHidden());
        assert(await p.locator('#score-t').isHidden());
      }
      await p.locator('#score [data-sd="15"]').click();
      await p.locator('#score-raw').fill('45');
      assert.deepEqual(await results.allTextContents(),['-1','40']);
      await p.locator('#score-mean').fill('45');
      assert.deepEqual(await results.allTextContents(),['0','50']);
      await p.locator('#score-sd').fill('5');
      await p.locator('#score-raw').fill('75.5');
      assert.deepEqual(await results.allTextContents(),['+6.1','111']);
      assert(await p.locator('.score-ruler').isHidden());
      await p.locator('#score [data-sd="15"]').click();
      assert(await p.locator('.score-ruler').isVisible());
    } else if (id==='box') {
      for (const max of [32,33,35]) {
        await p.locator('[data-max="'+max+'"]').click();
        assert.equal(await p.locator('#box-tip').textContent(),max===32?'32':'22');
        assert.equal(await p.locator('#box-outlier').isVisible(),max>32);
        assert((await p.locator('#box-status').textContent()).includes(String(max)));
      }
    } else if (id==='hist') {
      const bins=p.locator('.hist-bins button');
      const selected=p.locator('.hist-data .hist-match');
      assert.deepEqual(await bins.allTextContents(),['1','4','3','2','1','1']);
      await bins.nth(2).click();
      assert.deepEqual(await selected.allTextContents(),['10','12','14']);
      await p.locator('.hist-switch [data-width="10"]').click();
      assert.deepEqual(await bins.allTextContents(),['5','5','2']);
      await bins.nth(1).click();
      assert.deepEqual(await selected.allTextContents(),['10','12','14','16','19']);
      await p.locator('.hist-switch [data-width="5"]').click();
    } else if (id==='spread') {
      for(const [key,value] of [['Home','0'],['End','10']]){
        await p.locator('#spread-gap').press(key);
        assert.equal(await p.locator('#spread-sd').textContent(),value);
      }
      await p.locator('#spread-reset').click();
      assert.equal(await p.locator('#spread-sd').textContent(),'5');
    } else if (id==='chart') {
      await p.locator('[data-start="95"]').click();
      assert.equal(await p.locator('.base-tick').textContent(),'95');
      const heights=await p.locator('.columns-pair div').evaluateAll(items=>items.map(i=>i.clientHeight));
      assert(Math.abs(heights[0]*2-heights[1])<=1);
    } else if (id==='coin') {
      assert.deepEqual(await p.locator('.coin-results strong').allTextContents(),['24.6%','62.3%']);
      const total=lang==='es'?'1024':'1,024';
      assert.deepEqual(await p.locator('.coin-results small').allTextContents(),['252 / '+total,'638 / '+total]);
      await p.locator('[data-delta="1"]').click();
      assert.deepEqual(await p.locator('.coin-results strong').allTextContents(),['20.5%','37.7%']);
    } else if (id==='cause') {
      for (const [scope,values] of [['hot',['50','50']],['cool',['20','20']],['all',['40','30']]]) {
        await p.locator('[data-scope='+scope+']').click();
        assert.deepEqual(await p.locator('.comparison b').allTextContents(),values);
      }
    }
    const wrapped=await p.locator('.spread-axis > *, .tick b, .score-ruler span, .hist-ticks span').evaluateAll(labels=>labels.filter(el=>{
      const range=document.createRange();
      range.selectNodeContents(el);
      return range.getClientRects().length>1;
    }).map(el=>el.textContent));
    assert.deepEqual(wrapped,[],name+' '+file);
    await enlarged(file);
    await p.locator('.more .link').click();
    assert.equal(p.url(),root+index);
  }
  await p.locator('.crumb a').first().click();
  assert.equal(p.url(),root+'app_introduction.html');
}

async function checkArticle(p,lang,other,name) {
  const app = base+lang+'/app_introduction.html';
  const url = base+lang+'/mean-and-median.html';
  assert.equal(p.url(),url);
  await p.evaluate(()=>document.fonts.ready);
  await layout(p,name+' guide');
  assert.equal(await p.locator('link[rel=canonical]').getAttribute('href'),url);
  assert.equal(await p.locator('meta[property="og:type"]').getAttribute('content'),'article');
  await checkLanguages(p,lang,'mean-and-median.html');
  const schema = JSON.parse(await p.locator('script[type="application/ld+json"]').textContent())['@graph'];
  assert.equal(schema[0]['@type'],'Article');
  assert.equal(schema[0].url,url);
  assert.equal(schema[0].headline,await p.locator('h1').textContent());
  assert.equal(schema[1].itemListElement[0].item,app);
  assert.equal(await p.locator('.pair .bars b').evaluateAll(bars=>bars.map(b=>b.textContent).join(',')),'9,11,10,5,24,7,8');
  const labelsFit = await p.locator('.pair .bars b').evaluateAll(bars=>bars.every(b=>{
    const range=document.createRange();
    range.selectNodeContents(b.firstChild);
    return range.getClientRects().length===1;
  }));
  assert(labelsFit,name+' chart labels');
  for (const [key,amount,mean] of [['Home',8,7],['ArrowRight',12,8],['End',40,15]]) {
    await p.locator('#sales').press(key);
    assert.equal(await p.locator('.trial .peak').textContent(),String(amount));
    assert.equal(await p.locator('#trial-mean').textContent(),String(mean));
    assert.match(await p.locator('.values').textContent(),/7[.]5/);
  }
  await p.locator('#reset').click();
  assert.equal(await p.locator('#sales').inputValue(),'24');
  assert.equal(await p.locator('#trial-mean').textContent(),'11');
  const positions = await p.evaluate(()=>{
    document.querySelectorAll('.stores a').forEach(a=>{
      a.addEventListener('click',e=>e.preventDefault(),{once:true});
      a.click();
    });
    return window.dataLayer.filter(e=>e[1]==='app_store_click').map(e=>e[2].link_position);
  });
  assert.deepEqual(positions,['download','download']);
  await p.addStyleTag({content:'html {font-size:200% !important}'});
  await layout(p,name+' article 200%');
  await p.locator('.language').click();
  assert.equal(p.url(),base+other+'/mean-and-median.html');
  await p.locator('.guide-languages [lang='+lang+']').click();
  assert.equal(p.url(),url);
  if(!hasLanding(lang)) return;
  await p.locator('.practice').click();
  assert.equal(p.url(),app+'#mean');
  await p.locator('#mean .choices').waitFor();
  assert(await p.locator('#average').isChecked());
  await p.locator('label[for=graph]').click();
}

async function checkStoreDock(p, width) {
  const dock = p.locator('.store-dock');
  assert.equal(await dock.count(), 1);
  assert(await dock.isHidden());
  await p.locator('.hero + section').evaluate(section => section.scrollIntoView());
  await p.waitForSelector('.store-dock:not([hidden])', {state:'attached'});
  if (width < 768) {
    await dock.waitFor();
    const rect = await dock.boundingBox();
    assert.equal(rect.y + rect.height, p.viewportSize().height);
    assert.equal(rect.width, width);
    const destinations = links => links.map(a => a.href);
    assert.deepEqual(await dock.locator('a').evaluateAll(destinations),
      await p.locator('.hero .stores a').evaluateAll(destinations));
    for (const link of await dock.locator('a').all()) {
      await link.evaluate(a => a.addEventListener('click', e => e.preventDefault(), {once:true}));
      await link.click();
    }
    const clicks = await p.evaluate(() => window.dataLayer.filter(
      e => e[1] === 'app_store_click' && e[2].link_position === 'mobile_dock'
    ).map(e => e[2].store_name));
    assert.deepEqual(clicks, ['app_store','google_play']);
  } else {
    assert(await dock.isHidden());
  }
  await p.locator('#download').evaluate(section => section.scrollIntoView());
  await dock.waitFor({state:'hidden'});
  await p.locator('#tour').evaluate(section => section.scrollIntoView());
  if (width < 768) await dock.waitFor();
  await p.evaluate(() => scrollTo(0, 0));
  await dock.waitFor({state:'hidden'});
}

async function openPage(browser,lang,width,name) {
  const p = await browser.newPage({viewport:{width,height:width<=430?844:900},
    locale:lang, isMobile:width<=430,hasTouch:width<=430, serviceWorkers:'block'});
  const requests = new Set();
  p.setDefaultTimeout(4500);
  p.on('pageerror', error => errors.push(name+' '+error.message));
  await p.route('**/*',route=>{
    const url = new URL(route.request().url());
    if (url.origin !== origin) return route.abort();
    const file = path.resolve(site,'.'+url.pathname);
    if (!file.startsWith(site+path.sep) || !fs.existsSync(file)) {
      errors.push(name+' missing '+file);
      return route.abort();
    }
    requests.add(file);
    return route.fulfill({path:file});
  });
  return {p,requests};
}

// The Spanish and Korean landing pages are tested in the Flutter project. Check their guide entrances here.
async function checkGuides(browser,lang,width) {
  const name = lang+' '+width;
  const {p} = await openPage(browser,lang,width,name);
  const root = base+lang+'/';
  await p.goto(root+'app_introduction.html');
  await layout(p,name);
  assert.deepEqual(await p.locator('.guides-entry').evaluateAll(links=>links.map(a=>a.href)),
    ['columns/index.html','columns/coin-flip-probability.html','columns/index.html'].map(f=>root+f));
  assert(await p.locator('#experiment .guides-entry').isVisible());
  await checkLibrary(p,lang,'en',name);
  await p.goto(root+'mean-and-median.html');
  await checkArticle(p,lang,'en',name);
  console.log(name,'guides OK');
  await p.close();
}

async function check(browser,lang,width) {
  const ja = lang === 'ja', other = ja?'en':'ja';
  const name = lang+' '+width;
  const {p,requests} = await openPage(browser,lang,width,name);
  const url = base+lang+'/app_introduction.html';
  await p.goto(url);
  await p.evaluate(()=>document.fonts.ready);
  await layout(p,name);
  const initial = [...requests].filter(f=>/\.(webp|svg|png)$/.test(f)).reduce((n,f)=>n+fs.statSync(f).size,0);
  assert(![...requests].some(f=>/\/(awards|experiments)\.webp$/.test(f)),name+' dialog image fetched early');
  const metadata = await p.evaluate(()=>({
    canonical:[...document.querySelectorAll('[rel=canonical]')].map(l=>l.href),
    alternates:[...document.querySelectorAll('[rel=alternate]')].map(l=>l.hreflang+' '+l.href).sort(),
    og:document.querySelector('[property="og:image"]').content,
    schema:JSON.parse(document.querySelector('script[type="application/ld+json"]').textContent),
    links:[...document.links].map(a=>a.href)
  }));
  assert.deepEqual(metadata.canonical,[url]);
  assert.deepEqual(metadata.alternates,[...languages,'pt'].map(l=>l+' '+base+l+'/app_introduction.html'));
  for (const other of ['es','ko','pt']) assert(metadata.links.includes(base+other+'/app_introduction.html'));
  assert.equal(metadata.schema.url,url);
  assert.equal(metadata.og,base+'images/'+lang+'/share.png');
  const destinations = await p.locator('.stores a').evaluateAll(links=>links.map(a=>a.href));
  assert.deepEqual(destinations,[...storeUrls(lang),...storeUrls(lang)]);
  assert(metadata.links.includes(base+lang+'/terms_and_conditions_'+lang+'.html'));
  assert(metadata.links.includes(base+(ja?'ja/privacy_policy_ja.html':'privacy_policy_en.html')));
  for(const href of metadata.links){
    const dest = new URL(href);
    if(dest.origin===origin && dest.pathname.startsWith('/LearningStatistics/')) {
      assert(fs.existsSync(path.join(site,dest.pathname)),dest.pathname);
      if (dest.hash && dest.pathname === new URL(url).pathname) assert.equal(await p.locator(dest.hash).count(),1);
    }
  }
  await p.locator('img[src]').evaluateAll(imgs=>Promise.all(imgs.map(i=>{i.loading='eager';return i.decode()})));
  const badges = await p.locator('.hero .stores img').evaluateAll(imgs=>imgs.map(i=>i.height));
  assert(Math.abs(badges[0]-badges[1])<2, name+' store badge heights '+badges);
  assert(badges[0]>=40);
  const events = await p.evaluate(()=>{
    document.querySelectorAll('.stores a').forEach(a=>{
      a.addEventListener('click',e=>e.preventDefault(),{once:true});
      a.click();
    });
    return window.dataLayer.filter(e=>e[1]==='app_store_click').map(e=>e[2]);
  });
  assert.deepEqual(events.map(e=>e.link_position),['hero','hero','download','download']);
  assert.deepEqual(events.map(e=>e.store_name),['app_store','google_play','app_store','google_play']);
  assert(events.every(e=>e.lp_language===lang && e.app_name==='LearningStatistics'));
  await checkStoreDock(p,width);
  await checkLibrary(p,lang,other,name);
  await p.locator('.hero .read').click();
  assert.equal(p.url(),url+'#path');
  const weights = await p.locator('.packs').evaluateAll(rows=>rows.map(row=>
    [...row.querySelectorAll('b')].map(b=>parseInt(b.textContent,10))));
  assert.equal(weights[0].reduce((a,b)=>a+b),25);
  assert.deepEqual(weights[0],[3,4,5,6,7]);
  assert.deepEqual(weights[1],[5,5,5,5,5]);
  await p.locator('.guide').click();
  await checkArticle(p,lang,other,name);
  for(const month of [6,8,7]) {
    await p.locator('#coffee [value="'+month+'"]').click();
    assert.equal(await p.locator('.chosen').getAttribute('data-value'),String({6:72,7:93,8:88}[month]));
    assert.equal(await p.locator('#coffee .next').isVisible(),month===7);
    assert((await p.locator('#coffee .feedback').textContent()).includes(String({6:72,7:93,8:88}[month])));
    await layout(p,name+' graph');
  }
  await p.locator('#coffee .next').click();
  for (const mean of [3,4.5,4]) {
    await p.locator('#mean [value="'+mean+'"]').click();
    assert.equal(await p.locator('#mean .next').isVisible(),mean===4);
    assert.equal((await p.locator('.blocks').textContent()).trim(),mean===4?'444':'237');
    await layout(p,name+' mean');
  }
  await p.locator('#mean .next').click();
  for(const [round,heads] of [5,0,10,1].entries()) {
    await p.locator('[name=prediction][value='+(round?'no':'yes')+']').check();
    await p.evaluate(heads=>{let n=0; Math.random=()=>(n++ < heads ? 0.25 : 0.75)},heads);
    await p.locator('#flip').click();
    const result = await p.locator('#result').innerText();
    assert.equal(await p.locator('#coins span').count(),10);
    assert.equal(await p.locator('#coins span:not(.tails)').count(),heads);
    assert.match(result,ja?new RegExp('表は'+heads+'回。予想どおり'):new RegExp('^'+heads+' heads? out of 10. You called it'));
    if(round) assert(result.includes(ja?(round+1)+'セット中、表が5回出たのは1セット':'1 of '+(round+1)+' sets'));
    await layout(p,name+' experiment');
  }
  await p.locator('#toss').focus();
  await p.keyboard.press('ArrowLeft');
  assert(await p.locator('#average').isChecked());
  await p.locator('label[for=graph]').click();
  assert(await p.locator('#graph').isChecked());
  for (const link of await p.locator('a.zoom').all()) {
    await link.click();
    await p.locator('dialog[open] img').evaluate(i=>i.decode());
    assert.equal(await p.locator('dialog img').getAttribute('src'),await link.getAttribute('href'));
    const size = await p.locator('dialog img').evaluate(i=>i.clientWidth);
    await p.locator('#zoom').click();
    assert((await p.locator('dialog img').evaluate(i=>i.clientWidth)) > size);
    await layout(p,name+' zoom');
    await p.locator('#zoom').click();
    assert.equal(await p.locator('dialog img').evaluate(i=>i.clientWidth),size);
    await p.keyboard.press('Escape');
    assert.equal(await p.locator('dialog[open]').count(),0);
  }
  for(const summary of await p.locator('summary').all()) await summary.click();
  assert.equal(await p.locator('details[open]').count(),4);
  await layout(p,name+' FAQ');
  await p.addStyleTag({content:'html {font-size:200% !important}'});
  for (const tab of ['graph','average','toss']) {
    await p.locator('label[for='+tab+']').click();
    await layout(p,name+' 200% '+tab);
  }
  await p.locator('.language').click();
  assert.equal(p.url(),base+other+'/app_introduction.html');
  await p.locator('.language').click();
  assert.equal(p.url(),url);
  await p.goto(url+'#purchases');
  await p.locator('#purchases[open]').waitFor();
  await p.goto(url+'#experiment');
  await p.locator('#flip').waitFor();
  if (lang === 'ja' && [320,390,768].includes(width)) {
    await p.goto(base+'es/app_introduction.html');
    await checkStoreDock(p,width);
  }
  console.log(name,'OK, initial images (bytes)', initial);
  await p.close();
}

(async()=>{
  const browser = await chromium.launch({channel:'chrome',headless:true});
  try {
    // Name languages or widths to split the run between processes: node test.cjs es ko 320 390
    const wanted = process.argv.slice(2);
    assert(wanted.every(arg=>languages.includes(arg) || widths.includes(Number(arg))),'Unknown option '+wanted);
    const chosen = all => all.some(item=>wanted.includes(String(item))) ? all.filter(item=>wanted.includes(String(item))) : all;
    const run = lang => chosen(languages).includes(lang);
    for (const width of chosen(widths)) await Promise.all([
      ...['ja','en'].filter(run).map(lang=>check(browser,lang,width)),
      ...['es','ko'].filter(run).map(lang=>checkGuides(browser,lang,width))
    ]);
    assert.deepEqual(errors,[]);
  } finally { await browser.close() }
})().catch(e=>{console.error(e);process.exitCode=1});
