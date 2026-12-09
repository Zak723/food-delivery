// Wikimedia Commons originals and metadata; only CC0 / Public Domain are eligible.
import fs from 'node:fs/promises';
const root = new URL('../', import.meta.url);
const products = JSON.parse(await fs.readFile(new URL('output/menu_delivery/menu.json', root))).products;
const queries = JSON.parse(await fs.readFile(new URL('scripts/photo_queries.json', root)));
const cache = new URL('.local/photo-research.json', root);
await fs.mkdir(new URL('.local/', root), {recursive:true});
let results = JSON.parse(await fs.readFile(cache).catch(()=>'{}'));
const plain = s => (s || '').replace(/<[^>]*>/g, '').replace(/&amp;/g, '&').replace(/&#160;/g,' ').trim();
async function search(query) {
  const u = new URL('https://commons.wikimedia.org/w/api.php');
  u.search = new URLSearchParams({action:'query',format:'json',generator:'search',gsrsearch:query+' filetype:bitmap',gsrnamespace:'6',gsrlimit:'40',prop:'imageinfo',iiprop:'url|size|extmetadata|sha1'});
  for(let attempt=0;attempt<6;attempt++) {
    try {
      const r=await fetch(u,{headers:{'User-Agent':'FoodDeliveryPhotoResearch/1.0 (Commons image licensing research)'},signal:AbortSignal.timeout(60000)});
      if(!r.ok) throw Error(`HTTP ${r.status}`);
      const d=await r.json(); if(d.error) throw Error(d.error.info);
      return Object.values(d.query?.pages||{}).flatMap(p=>{
        const i=p.imageinfo?.[0], e=i?.extmetadata;
        if(!i||!e) return [];
        const license=plain(e.LicenseShortName?.value);
        if(!/^(CC0|Public domain)/i.test(license) || e.AttributionRequired?.value==='true' || !/\.(jpe?g|png|webp)(\?|$)/i.test(i.url)) return [];
        if(/(logo|icon|map|drawing|painting|illustration|packaging|menu|poster|book cover|seed packet|ingredients)/i.test(p.title)) return [];
        return [{title:p.title,rank:p.index,width:i.width,height:i.height,size:i.size,sha1:i.sha1,url:i.url.split('?')[0],preview:i.thumburl,source:i.descriptionurl,license,license_url:e.LicenseUrl?.value||'https://commons.wikimedia.org/wiki/Commons:Public_domain',author:plain(e.Artist?.value),description:plain(e.ImageDescription?.value),credit:plain(e.Credit?.value)}];
      });
    } catch(e) { if(attempt===5)throw e; await new Promise(r=>setTimeout(r,5000*(attempt+1))); }
  }
}
const jobs=products.map((p,i)=>({p,q:queries[i]}));
for(const query of ['vinegret','beet salad','shrimp salad','fried chicken','green beans','rice pilaf','fried liver','sea bream','baked fish','orzo pasta','roasted asparagus','cooked artichoke','vegetable fritters','roasted sweet potato','stuffed grape leaves','momo dumplings','buckwheat cooked','millet porridge','cheesecake','cream soup','glass noodles','cheese bread braided','margherita pizza incategory:"CC-zero"','zucchini spread','pomegranate salad','arugula salad','chicken salad','fruit cake','cottage cheese casserole']) {
  jobs.push({p:{id:'extra-'+query.replace(/[^a-z]+/gi,'-'),name:query},q:query});
}
// Research useful base dishes before the remaining rare combinations.
jobs.sort((a,b)=>Number(b.p.id.startsWith('extra-'))-Number(a.p.id.startsWith('extra-')));
let next=0;
await Promise.all(Array.from({length:1},async()=>{
  while(next<jobs.length){
    const {p,q}=jobs[next++]; if(results[p.id]?.query===q) continue; await new Promise(r=>setTimeout(r,7500));
    try {
      let candidates=await search(q.includes('incategory:') ? q : q+' incategory:"CC-zero"');
      if(!candidates.length && !q.includes('incategory:')) candidates=await search(q);
      // Broader analogues are researched separately when no eligible result exists.
      results[p.id]={name:p.name,query:q,candidates};
      await fs.writeFile(cache,JSON.stringify(results,null,2));
      console.log(`${Object.keys(results).length}/${jobs.length} ${p.name}: ${candidates.length}`);
    } catch(e){console.log('ERROR',p.name,e.message);}
  }
}));
console.log('Missing',products.filter(p=>!results[p.id]?.candidates.length).map(p=>p.name));
