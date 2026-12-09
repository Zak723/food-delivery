// Download the reviewed selection at original resolution, with stable local names.
import fs from 'node:fs/promises';
import { createHash } from 'node:crypto';
const root=new URL('../',import.meta.url);
const manifestPath=new URL('source/dish_photos.json',root);
const manifest=JSON.parse(await fs.readFile(manifestPath).catch(()=>JSON.stringify({provider:'Wikimedia Commons',attribution_required:false,note:'Only CC0 / Public Domain. Originals stay local; responsive WebP copies are used on the site. All photos illustrate serving suggestions.',photos:{}})));
const plan=process.argv[2]
  ? JSON.parse(await fs.readFile(new URL(process.argv[2],root)))
  : Object.fromEntries(Object.entries(manifest.photos).map(([id,p])=>[id,{name:p.name,photo:{...p,url:p.original_url,source:p.source_url,size:p.bytes}}]));
const cooldown=Number(process.argv[3]||0);
if(cooldown) {
  console.log(`Respecting Wikimedia Retry-After: waiting ${cooldown}s before downloading.`);
  await new Promise(resolve=>setTimeout(resolve,cooldown*1000));
}
await fs.mkdir(new URL('.local/dish-photo-originals/',root),{recursive:true});
const downloaded=new Map();
for(const p of Object.values(manifest.photos)) {
  if((await fs.stat(new URL(p.original_path,root)).catch(()=>null))?.size===p.bytes) downloaded.set(p.sha1,p.original_path);
}
for(const [id,row] of Object.entries(plan)) {
  const c=row.photo; if(!c)continue;
  if(!['CC0','Public domain'].includes(c.license))throw Error('Attribution-requiring license: '+c.license);
  if(manifest.photos[id]?.sha1===c.sha1 && downloaded.get(c.sha1)===manifest.photos[id].original_path)continue;
  const ext=new URL(c.url).pathname.match(/\.(jpe?g|png|webp)$/i)?.[1]?.toLowerCase().replace('jpeg','jpg');
  if(!ext||new URL(c.url).hostname!=='upload.wikimedia.org')throw Error('Unexpected image URL');
  const original_path=`.local/dish-photo-originals/dish-${id.slice(4)}.${ext}`;
  const dest=new URL(original_path,root);
  const identical=downloaded.get(c.sha1);
  if(identical && identical!==original_path) {
    await fs.unlink(dest).catch(()=>{});
    await fs.link(new URL(identical,root),dest);
  } else {
    let data;
    for(let attempt=0;attempt<5;attempt++) {
      try {
        const r=await fetch(c.url,{headers:{'User-Agent':'FoodDeliveryPhotoResearch/1.0'},signal:AbortSignal.timeout(120000)});
        if(r.status===429) {
          const delay=Math.max(60,Number(r.headers.get('retry-after'))||600);
          console.log(`Wikimedia rate limit: pausing downloads for ${delay}s.`);
          await new Promise(resolve=>setTimeout(resolve,delay*1000));
          throw Error('Rate limit pause completed; retrying');
        }
        if(!r.ok)throw Error(`HTTP ${r.status}`);
        data=Buffer.from(await r.arrayBuffer());
        if(data.length!==c.size || createHash('sha1').update(data).digest('hex')!==c.sha1)throw Error('Original checksum mismatch');
        break;
      }catch(e){console.log(row.name,e.message);if(attempt===4)throw e;await new Promise(r=>setTimeout(r,5000*(attempt+1)));}
    }
    await fs.writeFile(dest,data);
    // Do not burst original-file downloads; Commons throttles large transfers.
    await new Promise(resolve=>setTimeout(resolve,8000));
  }
  manifest.photos[id]={name:row.name,title:c.title,source_url:c.source,original_url:c.url,original_path,license:c.license,license_url:c.license_url,attribution_required:false,width:c.width,height:c.height,bytes:c.size,sha1:c.sha1,image_url:`photos/dish-${id.slice(4)}-1200.webp`,image_small_url:`photos/dish-${id.slice(4)}-480.webp`,image_width:Math.min(1200,c.width),image_small_width:Math.min(480,c.width),illustrative:true};
  downloaded.set(c.sha1,original_path);
  await fs.writeFile(manifestPath,JSON.stringify(manifest,null,2)+'\n');
  console.log(Object.keys(manifest.photos).length,row.name,`${c.width}×${c.height}`,c.license);
}
