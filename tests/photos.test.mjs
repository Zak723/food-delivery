import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';

const root=fileURLToPath(new URL('../',import.meta.url));
test('Only the drawn illustrations are dish pictures; other dishes get the theme placeholder',()=>{
  const menu=JSON.parse(fs.readFileSync(path.join(root,'output/menu_delivery/menu.json'),'utf8'));
  const manifest=JSON.parse(fs.readFileSync(path.join(root,'source/local_dish_photos.json'),'utf8'));
  assert.equal(manifest.without_own_photo,'placeholder');
  assert.equal(manifest.default_photo,undefined);
  const illustrated=menu.products.filter(p=>p.image_url);
  assert.ok(illustrated.length>0);
  assert.deepEqual(Object.keys(manifest.photos).sort(),illustrated.map(p=>p.id).sort());
  const used=new Set();
  for(const product of illustrated){
    const photo=manifest.photos[product.id];
    for(const key of ['image_url','image_small_url']){
      assert.equal(product[key],photo[key],product.name);
      assert.match(photo[key],/^photos\/[^/]+\.webp$/);
      const file=fs.readFileSync(path.join(root,'output/menu_delivery',photo[key]));
      assert.equal(file.toString('ascii',0,4),'RIFF',photo[key]);
      assert.equal(file.toString('ascii',8,12),'WEBP',photo[key]);
      used.add(path.basename(photo[key]));
    }
    assert.equal(product.image_width,photo.image_width);
    assert.equal(product.image_small_width,photo.image_small_width);
  }
  for(const product of menu.products.filter(p=>!p.image_url)) assert.equal(product.image_small_url,undefined,product.name);
  // No stray pictures: the photos folder holds exactly the illustrations in use.
  assert.deepEqual(fs.readdirSync(path.join(root,'output/menu_delivery/photos')).sort(),[...used].sort());
});

test('Every dish photo has a separate lightweight catalog and basket preview',()=>{
  const manifest=JSON.parse(fs.readFileSync(path.join(root,'source/local_dish_photos.json'),'utf8'));
  const photos=Object.values(manifest.photos);
  assert.ok(photos.length>0);
  const folder=path.join(root,'output/menu_delivery');
  for(const photo of photos){
    assert.notEqual(photo.image_small_url,photo.image_url);
    assert.ok(photo.image_small_width<photo.image_width);
    assert.ok(fs.statSync(path.join(folder,photo.image_small_url)).size<fs.statSync(path.join(folder,photo.image_url)).size,photo.image_url);
  }
});
