import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

const menu=JSON.parse(fs.readFileSync(new URL('../output/menu_delivery/menu.json',import.meta.url),'utf8'));
const research=JSON.parse(fs.readFileSync(new URL('../output/menu_delivery/ingredients_research.json',import.meta.url),'utf8'));

test('Ingredient estimates cover single-variant dishes without claiming kitchen confirmation',()=>{
  const sourceIds=new Set(research.sources.map(source=>source.id));
  const unresolved=new Set(research.unresolved.map(product=>product.id));
  for(const product of menu.products){
    assert.equal(product.ingredients,null,product.name);
    if(product.variants.length>1)continue;
    const estimate=product.ingredient_estimate;
    assert.ok(estimate,product.name);
    assert.equal(estimate.status,'unconfirmed');
    assert.equal(estimate.complete,false);
    assert.ok(estimate.source_ids.every(id=>sourceIds.has(id)),product.name);
    assert.equal(estimate.items.length===0,unresolved.has(product.id),product.name);
    assert.ok(estimate.items.every(item=>typeof item==='string' && item.trim().length>0));
  }
});

test('Verified recipe examples retain their source links',()=>{
  for(const [name,sourceId] of [['Борщ','borscht'],['Карбонара','carbonara'],['Классический хумус','hummus']]){
    const estimate=menu.products.find(product=>product.name===name).ingredient_estimate;
    assert.equal(estimate.basis,'typical_recipe');
    assert.ok(estimate.source_ids.includes(sourceId));
    assert.match(research.sources.find(source=>source.id===sourceId).url,/^https:\/\//);
  }
});
