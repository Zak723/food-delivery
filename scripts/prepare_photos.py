"""Create square catalog and basket thumbnails for the dish illustrations."""
import json
from pathlib import Path
from PIL import Image, ImageOps

ROOT = Path(__file__).resolve().parents[1]
local_manifest = ROOT/'source/local_dish_photos.json'
if local_manifest.exists():
    local = json.loads(local_manifest.read_text(encoding='utf-8'))
    local_photos = list(local.get('photos', {}).values())
    prepared = set()
    for photo in local_photos:
        original = ROOT/'output/menu_delivery'/photo['image_url']
        target = ROOT/'output/menu_delivery'/photo['image_small_url']
        if target == original or target in prepared:
            continue
        assert target.suffix == '.webp', target
        target.parent.mkdir(parents=True, exist_ok=True)
        with Image.open(original) as image:
            image = ImageOps.exif_transpose(image).convert('RGB')
            size = photo['image_small_width']
            thumbnail = ImageOps.fit(image, (size, size), method=Image.Resampling.LANCZOS)
            thumbnail.save(target, 'WEBP', quality=85, method=6)
        prepared.add(target)
    print(f'Prepared {len(prepared)} local thumbnails.')
