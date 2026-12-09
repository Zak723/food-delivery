import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';

const root=fileURLToPath(new URL('../',import.meta.url));
test('Assigned photographs exist locally; Commons photographs require no attribution',()=>{
  const menu=JSON.parse(fs.readFileSync(path.join(root,'output/menu_delivery/menu.json'),'utf8'));
  const manifest=JSON.parse(fs.readFileSync(path.join(root,'source/dish_photos.json'),'utf8'));
  const localManifest=JSON.parse(fs.readFileSync(path.join(root,'source/local_dish_photos.json'),'utf8'));
  const localPhotos=localManifest.photos;
  const illustrated=menu.products.filter(p=>p.image_url);
  assert.ok(illustrated.length>0);
  const expectedIds=localManifest.default_photo ? menu.products.map(p=>p.id) : [...new Set([...Object.keys(manifest.photos),...Object.keys(localPhotos)])];
  assert.deepEqual(expectedIds.sort(),illustrated.map(p=>p.id).sort());
  for(const product of illustrated){
    if(localManifest.default_photo || localPhotos[product.id]) {
      const photo=localManifest.default_photo || localPhotos[product.id];
      assert.equal(photo.origin,'user-provided');
      for(const key of ['image_url','image_small_url']) {
        assert.equal(product[key],photo[key]);
        assert.match(photo[key],/^photos\/[^/]+\.(jpg|webp)$/);
        const file=fs.readFileSync(path.join(root,'output/menu_delivery',photo[key]));
        if(photo[key].endsWith('.webp')) {
          assert.equal(file.toString('ascii',0,4),'RIFF');
          assert.equal(file.toString('ascii',8,12),'WEBP');
        } else assert.equal(file.readUInt16BE(0),0xffd8);
      }
      assert.equal(product.image_width,photo.image_width);
      assert.equal(product.image_small_width,photo.image_small_width);
      continue;
    }
    const photo=manifest.photos[product.id];
    assert.ok(['CC0','Public domain'].includes(photo.license),product.name);
    assert.equal(photo.attribution_required,false,product.name);
    assert.equal(new URL(photo.source_url).hostname,'commons.wikimedia.org');
    assert.equal(new URL(photo.original_url).hostname,'upload.wikimedia.org');
    assert.match(photo.sha1,/^[a-f0-9]{40}$/);
    assert.ok(photo.width>0 && photo.height>0);
    assert.match(product.image_alt,/пример подачи/);
    for(const key of ['image_url','image_small_url']){
      assert.equal(product[key],photo[key],product.name);
      assert.match(photo[key],/^photos\/dish-[a-f0-9]{12}-(480|1200)\.webp$/);
      const file=fs.readFileSync(path.join(root,'output/menu_delivery',photo[key]));
      assert.equal(file.toString('ascii',0,4),'RIFF',photo[key]);
      assert.equal(file.toString('ascii',8,12),'WEBP',photo[key]);
    }
  }
});

test('Shared dish photo has a separate lightweight catalog and basket preview',()=>{
  const manifest=JSON.parse(fs.readFileSync(path.join(root,'source/local_dish_photos.json'),'utf8'));
  const photo=manifest.default_photo;
  assert.ok(photo);
  assert.notEqual(photo.image_small_url,photo.image_url);
  assert.ok(photo.image_small_width<photo.image_width);
  const folder=path.join(root,'output/menu_delivery');
  assert.ok(fs.statSync(path.join(folder,photo.image_small_url)).size<fs.statSync(path.join(folder,photo.image_url)).size);
});
