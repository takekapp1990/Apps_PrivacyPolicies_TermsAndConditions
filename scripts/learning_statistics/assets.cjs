// Read only from Flutter. Validate every source before writing the site's images.
const fs = require('node:fs');
const path = require('node:path');
const {createHash} = require('node:crypto');
const assert = require('node:assert/strict');
assert(process.argv[2] && ['--check', '--write'].includes(process.argv[3]),
  'Usage: node assets.cjs FLUTTER_ROOT --check|--write [ES_KO_SCREENS]');
const root = path.resolve(process.argv[2]);
const sharp = require(path.join(root, 'marketing/node_modules/sharp'));
const inventory = require(path.join(root, 'marketing/candidate-images.json'));
const output = path.resolve(__dirname, '../../LearningStatistics/images');
const read = file => fs.readFileSync(path.join(root, file));
const images = new Map();
const toolScreens = require('./tool-screens.cjs');
function verified(file, sha) {
  const bytes = read('build/store/'+file);
  assert.equal(createHash('sha256').update(bytes).digest('hex'), sha, file);
  return bytes;
}

// The review sheet stacks a long screen in 540px-wide columns, 14px apart.
async function toolShot(source, lang, name) {
  const {file,width,height,heights}=toolScreens[name];
  const {width:w,height:h}=await sharp(source).metadata();
  assert((w+14)%554===0 && h===1500, 'Check the tool review grid before exporting '+lang+' '+name);
  const shot=sharp(source).extract({left:0,top:0,width,height:heights[lang] ?? height});
  images.set(lang+'/'+name+'.webp',await shot.webp({lossless:true}).toBuffer());
}

async function prepare() {
  const slots = {learn:2, exercises:3, experiments:4, lab:6, progress:7, awards:8};
  for (const lang of ['ja','en']) {
    for (const [name, slot] of Object.entries(slots)) {
      const input = 'android/phone/'+lang+'/slot_0'+slot+'.png';
      const entry = inventory.find(item=>item.input===input);
      assert(entry, input);
      const data = verified('input_screenshots/'+input,entry.sourceSha256);
      const web = await sharp(data).webp({lossless:true}).toBuffer();
      const pixels = src => sharp(src).ensureAlpha().raw().toBuffer();
      assert((await pixels(data)).equals(await pixels(web)), input);
      images.set(lang+'/'+name+'.webp',web);
    }
    for (const [name,{file}] of Object.entries(toolScreens)) {
      await toolShot(read('build/sim_audit/all/'+lang+'_360x640_1.0/'+file+'-4_all.png'),lang,name);
    }
    const feature = inventory.find(item=>item.lang===lang && item.variant==='phoneCaption');
    images.set(lang+'/share.png',verified('fastlane/'+feature.output,feature.sha256));
    const media = lang === 'en' ? 'en/' : '';
    images.set(lang+'/line.webp',read('assets/content/media/'+media+'lc12-600-1.webp'));
    const cert = read('build/awards_preview/'+lang+'_certificate_export_light.png');
    images.set(lang+'/certificate.webp',await sharp(cert).resize(864).webp({quality:92}).toBuffer());
  }
  // The other Spanish and Korean images come with their landing pages.
  if (process.argv[4]) for (const lang of ['es','ko']) for (const [name,{file}] of Object.entries(toolScreens)) {
    await toolShot(fs.readFileSync(path.join(process.argv[4],lang+'_360x640_1.0',file+'-4_all.png')),lang,name);
  }
  for (const name of ['test','grades','toss']) {
    images.set('landing/'+name+'.svg',read('assets/images/onboarding/'+name+'.svg'));
  }
  images.set('landing/plane.svg',read('assets/images/badges/exercise3.svg'));
  const icon = read('assets/launcher_icon/icon_10241024.png');
  images.set('landing/icon.png',await sharp(icon).resize(256).png().toBuffer());
  const mascot = read('assets/launcher_icon/android_adaptive_foreground.png');
  images.set('landing/teacher.webp',await sharp(mascot).resize(1024).webp({quality:94,alphaQuality:100}).toBuffer());
}

prepare().then(()=>{
  for (const [name,data] of images) {
    const file = path.join(output,name);
    if (process.argv[3]==='--check') assert(data.equals(fs.readFileSync(file)),name);
    else fs.writeFileSync(file,data);
  }
  console.log(images.size+' assets '+process.argv[3]);
}).catch(error=>{console.error(error);process.exitCode=1});
