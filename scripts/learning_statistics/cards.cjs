// Render local social previews for the guide collection and its articles.
// Rebuild only when titles, illustrations, the headline font or the layout change.
const fs = require('node:fs');
const path = require('node:path');
const assert = require('node:assert/strict');
const { chromium } = require('playwright');
const topics = require('./columns/catalog.cjs');
const site = path.resolve(__dirname,'../../LearningStatistics');
const asset = (name,type) => 'data:'+type+';base64,'+fs.readFileSync(path.join(site,name),'base64');
const font = asset('fonts/rounded.woff','font/woff');
const icon = asset('images/landing/icon.png','image/png');
const width=1200, height=630;
const mode=process.argv[2];
assert(['--check','--write'].includes(mode),'Specify --write or --check');
const html=`<!doctype html><meta charset="utf-8"><style>
@font-face { font-family: Rounded; font-weight: 900; src:url("${font}") }
* { box-sizing:border-box }
body { color:#142e52; background-color:#e7f7ff; margin:0; font:900 42px/1.3 Rounded,sans-serif;
  background-image:linear-gradient(#cde9fb 1.5px,transparent 1.5px),linear-gradient(90deg,#cde9fb 1.5px,transparent 1.5px);
  background-size:40px 40px; padding:63px 70px; height:630px }
header { display:flex; align-items:center; gap:18px; letter-spacing:-1px }
header img { width:72px; border-radius:16px }
main { display:grid; grid-template-columns:645px 415px; align-items:center; height:362px }
h1 { margin:0; letter-spacing:-.03em; font-size:82px; text-wrap:balance; white-space:pre-line; line-height:1.24 }
body:lang(en) h1 { font-size:80px; letter-spacing:-.045em }
body:lang(es),body:lang(ko) { font-family:system-ui; font-weight:800 }
body:lang(ko) { font-family:"Apple SD Gothic Neo"; word-break:keep-all }
body:lang(es) h1 { font-size:76px; line-height:1.14 }
body:lang(ko) h1 { font-size:78px }
main img { width:450px; margin-left:-10px }
footer { display:flex; justify-content:space-between; align-items:center; font-size:34px; color:#13599f }
#category { background:linear-gradient(transparent 67%, #ffde5a 67% 96%,transparent 96%); padding:0 6px }
</style><header><img alt="" src="${icon}"><span></span></header>
<main><h1></h1><img alt=""></main><footer><span id="category"></span>TakeKApp</footer>`;
async function run() {
  const browser=await chromium.launch({channel:'chrome',headless:true});
  try {
    const page=await browser.newPage({viewport:{width,height},deviceScaleFactor:1});
    await page.route(/^https?:/,r=>r.abort());
    await page.setContent(html);
    for (const lang of ['ja','en','es','ko']) {
      const {brand,hubTitle,freeRead}=require('./'+lang+'.json');
      const dir=path.join(site,'images',lang,'columns');
      if(mode==='--write')fs.mkdirSync(dir,{recursive:true});
      for (const {id} of [{id:'index'},...topics]) {
        const headline=id==='index'?hubTitle:require((id==='mean'?'./article':'./columns/'+id)+'-'+lang+'.json').headline;
        const src=asset('images/landing/'+(id==='index'?'study':id)+'.svg','image/svg+xml');
        const category=id==='index'?freeRead:hubTitle;
        const fits=await page.evaluate(async({lang,brand,category,headline,src})=>{
          document.documentElement.lang=lang;
          document.querySelector('header span').textContent=brand;
          document.getElementById('category').textContent=category;
          const title=document.querySelector('h1');
          // Keep Japanese phrases together at this fixed width.
          title.textContent=lang==='ja' ? headline.replace(/統計学は|平均値と|相関と因果の|棒グラフは|コイン10回で|表が5回出る|箱ひげ図の|ヒストグラム/g,'$&\n') : headline;
          document.querySelector('main img').src=src;
          await Promise.all([...document.images].map(i=>i.decode()));
          await document.fonts.ready;
          return title.offsetHeight<340 && title.scrollWidth<=645 && document.body.scrollWidth===1200;
        },{lang,brand,category,headline,src});
        assert(fits,lang+' '+id+' title overflow');
        const png=await page.screenshot();
        const dest=path.join(dir,id+'.png');
        if (mode==='--write')fs.writeFileSync(dest,png);
        else assert(png.equals(fs.readFileSync(dest)),'Stale '+dest+' (use the same Chrome build and OS)');
        console.log(lang,id,png.length);
      }
    }
  } finally {await browser.close()}
}
run().catch(e=>{console.error(e);process.exitCode=1});
