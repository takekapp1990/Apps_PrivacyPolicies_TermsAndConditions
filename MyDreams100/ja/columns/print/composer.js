// Printed coordinates are in mm from the upper left of the published blank PDFs.
const portrait = p => p.kind === 'by-category' || p.limit < 100;
const size = p => portrait(p) ? [210,297] : [297,210];
// One transparent strip per printed line. Use the same rendering for preview and PDF.
const resolution=15;
const measure=document.createElement('canvas').getContext('2d');
const jpFont=pt=>'500 '+(pt*resolution*25.4/72)+'px "Hiragino Sans","Yu Gothic",sans-serif';
// A single ruled cell can hold two compact lines when needed.
// Try a single line first. For two lines prefer a word boundary.
function twoLines(text,lines) {
  const [x,base,width]=lines[0], w=Math.floor((width-.8)*resolution);
  const part=(phrase,pt,y)=>({x:x+.25,y:y-5,w,phrase,pt});
  for(let pt=9.5;pt>=7.5;pt-=.25) {
    measure.font=jpFont(pt);
    if(measure.measureText(text).width<=w)return [part(text,pt,base)];
  }
  const chars=splitter?Array.from(splitter.segment(text),v=>v.segment):Array.from(text);
  const breaks=[];
  for(let i=1;i<chars.length;i++){
    if(/[（「『【]/.test(chars[i-1])||/[、。！？」』）】,.!?]/.test(chars[i]))continue;
    if(/\s/.test(chars[i])||/[ぁ-ヿ一-鿿]/.test(chars[i])||chars[i-1]==='-')breaks.push(i);
  }
  const middle=chars.length/2;
  breaks.sort((a,b)=>Math.abs(a-middle)-Math.abs(b-middle));
  for(let pt=8;pt>=7;pt-=.25){
    measure.font=jpFont(pt);
    const room=w*(pt===7?1.11:1);
    for(const i of breaks){
      const first=chars.slice(0,i).join('').trim(),second=chars.slice(i).join('').trim();
      if(first && second && measure.measureText(first).width<=room && measure.measureText(second).width<=room)
        return [part(first,pt,base-2.45),part(second,pt,base+.49)];
    }
  }
  return null;
}
const splitter=typeof Intl.Segmenter==='function'?new Intl.Segmenter('ja',{granularity:'grapheme'}):null;
export function lettering(row){
  if(!row.text || row.text.length>240)return null;
  if(row.lines.length===1)return twoLines(row.text,row.lines);
  const chars=splitter?Array.from(splitter.segment(row.text),v=>v.segment):Array.from(row.text);
  // Try one line at a comfortable size before starting another line.
  for(let limit=1;limit<=row.lines.length;limit++){
    const min=limit===row.lines.length?7.25:8.5;
    for(let pt=9.5;pt>=min;pt-=.25){
      const parts=[];let i=0;
      measure.font=jpFont(pt);
      const open=/[（「『【]/, close=/[、。！？」』）】ーゃゅょぁぇぉぃぅっ]/;
      for(const [x,base,width] of row.lines.slice(0,limit)){
        if(i===chars.length)break;
        const w=Math.floor((width-.8)*resolution),start=i;
        const available=w*(pt===7.25?1.15:1);
        while(i<chars.length && measure.measureText(chars.slice(start,i+1).join('')).width<=available)i++;
        if(i<chars.length && limit>1){
          // Prefer a space for words on narrow cut-out cards.
          const space=chars.lastIndexOf(' ',i);
          if(space>start+2 && row.lines.length===3 && space>=i-10 && i<chars.length-1)i=space+1;
          // Prefer a pause, then a particle. Do not strand one character on the next line.
          if(chars.length-i===1 && i-start>4)i-=2;
          for(let k=i;k>=Math.max(start+4,i-3);k--){
            if(/[、。をでにとがはへも]/.test(chars[k-1]) && !close.test(chars[k])){i=k;break}
          }
          while(i>start && (open.test(chars[i-1])||close.test(chars[i])))i--;
        }
        if(i===start)break;
        parts.push({x:x+.25,y:base-5,w,phrase:chars.slice(start,i).join(''),pt});
      }
      if(i===chars.length)return parts;
    }
  }
  return null;
}
const canvas=document.createElement('canvas');
function strip(line){
  canvas.width=line.w;canvas.height=Math.floor(5.2*resolution);
  const ctx=canvas.getContext('2d');
  ctx.font=jpFont(line.pt);ctx.fillStyle='#312923';ctx.textBaseline='middle';
  ctx.fillText(line.phrase,0,2.9*resolution,line.w);
  return canvas;
}

const imgs=new Map();
function imageFor(p,pg){
  const src='print/'+p.stem+'-'+(pg+1)+'.jpg';
  if(!imgs.has(src)){
    const img=new Image();img.src=src;imgs.set(src,img);
    if(imgs.size>3)imgs.delete(imgs.keys().next().value);
  }
  return imgs.get(src);
}
let previewId=0;
export async function draw(canvas,p,rows,pg,exporting=false){
  const id=exporting ? 0 : ++previewId;
  const img=imageFor(p,pg);
  try { await img.decode(); } catch(e) { if(!exporting && id!==previewId)return;throw e; }
  if(!exporting && id!==previewId)return;
  const [w,h]=size(p);
  canvas.width=img.naturalWidth;canvas.height=img.naturalHeight;
  canvas.classList.toggle('portrait',portrait(p));
  const ctx=canvas.getContext('2d');
  ctx.drawImage(img,0,0);ctx.scale(canvas.width/w,canvas.height/h);
  for(const r of rows)if(r.page===pg && r.parts)for(const line of r.parts){
    const ink=strip(line);
    ctx.drawImage(ink,line.x,line.y,ink.width/resolution,ink.height/resolution);
  }
}

export async function image(p,rows,pg){
  const output=document.createElement('canvas');
  await draw(output,p,rows,pg,true);
  return new Promise((resolve,reject)=>output.toBlob(blob=>{
    if(blob)resolve(blob);
    else reject(Error('image'));
  },'image/png'));
}

export async function writePDF(p,rows){
  if(rows.some(v=>!v.parts))throw Error('overflow');
  const [{PDFDocument},data]=await Promise.all([
    import('./vendor/pdf-lib.min.js'),
    fetch(p.link.href,{mode:'same-origin'}).then(response=>{
      if (!response.ok) throw Error('template');
      return response.arrayBuffer();
    })
  ]);
  const doc=await PDFDocument.load(data);
  if(doc.getPageCount()!==p.pages.length) throw Error('pages');
  const [w,h]=size(p);
  for(const row of rows){
    const pg=doc.getPage(row.page),sx=pg.getWidth()/w,sy=pg.getHeight()/h;
    for(const line of row.parts){
      const ink=strip(line);
      const png=await doc.embedPng(ink.toDataURL('image/png'));
      pg.drawImage(png,{x:line.x*sx,y:(h-line.y-ink.height/resolution)*sy,width:ink.width/resolution*sx,height:ink.height/resolution*sy});
    }
  }
  return doc.save();
}
