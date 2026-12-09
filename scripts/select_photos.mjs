// Propose a selection for visual review. Editorial overrides are kept by product ID.
import fs from 'node:fs/promises';
const root=new URL('../',import.meta.url);
const research=JSON.parse(await fs.readFile(new URL('.local/photo-research.json',root)));
Object.assign(research,JSON.parse(await fs.readFile(new URL('.local/photo-extra-files.json',root)).catch(()=>'{}')));
const overrides=JSON.parse(await fs.readFile(new URL('source/photo_overrides.json',root)).catch(()=>'{}'));
const rejected=/stamp|postcard|painting|interior|exterior|restaurant building|label|can of|cans of|canned|advertisement|redbook|package|packet|raw |uncooked|frozen|for .*soup|demьянова|Демьянова|Русская кухня|RUSMARKA|RUSSIAN.CUISINE.BLOCK|portrait|chopping|preparation|preparing|empty |cronica |manuscript|regum|insularum/i;
export function choose(row) {
  if(!row)return;
  const words=row.query.toLowerCase().split(/\W+/).filter(w=>w.length>2);
  const candidates=row.candidates.filter(c=>!rejected.test(c.title+' '+c.description.slice(0,100)) && !/AI.generated|KI.generiert|illustrated|recipe\.png|LCCN|Fleuron|coat of arms|seal, | ad[. ]|representative|sailor|sergeant|captain|chef|marine corps|uss |air force|military|soldier|secretary|mural|oil on canvas|canvas|US Navy/i.test(c.title+' '+c.description) && c.width>=450 && c.height>=350);
  const scored=candidates.map(c=>{
    const title=c.title.toLowerCase(), desc=c.description.toLowerCase();
    const match=(title.includes(row.query)?20:0)+10*words.filter(w=>title.includes(w)).length/words.length+words.filter(w=>desc.includes(w)).length/words.length;
    return {c,match};
  });
  const max=Math.max(...scored.map(x=>x.match));
  return scored.filter(x=>x.match===max).sort((a,b)=>b.c.width*b.c.height-a.c.width*a.c.height || a.c.rank-b.c.rank)[0]?.c;
}
const plan={};
for(const [id,row] of Object.entries(research)) {
  if(!id.startsWith('prd_'))continue;
  const override=overrides[id];
  const chosen=override ? Object.values(research).flatMap(x=>x.candidates).find(c=>c.title===override.title) : choose(row);
  plan[id]={name:row.name,query:row.query,photo:chosen||null};
}
await fs.writeFile(new URL('.local/photo-plan.json',root),JSON.stringify(plan,null,2));
console.log(Object.entries(plan).map(([id,x])=>`${id} ${x.name} => ${x.photo?.title||'MISSING'}`).join('\n'));
