import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

const read=path=>JSON.parse(fs.readFileSync(new URL(path,import.meta.url),'utf8'));
const menu=read('../output/menu_delivery/menu.json');
const english=read('../assets/content/menu.en.json');

test('Every dish and menu word has an English text',()=>{
  const latin=(text,label)=>{
    assert.ok(text?.trim(),'No English text: '+label);
    assert.doesNotMatch(text,/[а-яё]/i,label);
  };
  for(const product of menu.products){
    latin(english.dishes[product.id]?.name,product.name);
    latin(english.dishes[product.id]?.description,product.name);
    for(const word of [...product.variants.map(variant=>variant.name),...(product.ingredient_estimate?.items||[])])
      latin(english.words[word],word);
  }
  for(const {name} of [...menu.categories,...menu.allergen_taxonomy])latin(english.words[name],name);
  for(const {city} of menu.service.delivery_zones)latin(english.words[city],city);
});

test('English texts do not outlive their dishes',()=>{
  const ids=new Set(menu.products.map(product=>product.id));
  assert.deepEqual(Object.keys(english.dishes).filter(id=>!ids.has(id)),[]);
});
