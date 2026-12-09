"""Create local thumbnails and responsive copies of downloaded Commons photos."""
import json, sys
from pathlib import Path
from PIL import Image, ImageOps

ROOT = Path(__file__).resolve().parents[1]
local_manifest = ROOT/'source/local_dish_photos.json'
if local_manifest.exists():
    local = json.loads(local_manifest.read_text(encoding='utf-8'))
    local_photos = list(local.get('photos', {}).values())
    if local.get('default_photo'):
        local_photos.append(local['default_photo'])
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
if '--local-only' in sys.argv:
    raise SystemExit(0)
manifest = json.loads((ROOT/'source/dish_photos.json').read_text(encoding='utf-8'))
for pid, photo in manifest['photos'].items():
    original = ROOT/photo['original_path']
    with Image.open(original) as image:
        image = ImageOps.exif_transpose(image).convert('RGB')
        for width, key in [(1200, 'image_url'), (480, 'image_small_url')]:
            target = ROOT/'output/menu_delivery'/photo[key]
            target.parent.mkdir(parents=True, exist_ok=True)
            if target.exists() and target.stat().st_mtime >= original.stat().st_mtime:
                continue
            resized = image.copy()
            resized.thumbnail((width, 100000), Image.Resampling.LANCZOS)
            resized.save(target, 'WEBP', quality=85, method=6)
print(f"Prepared {len(manifest['photos'])} dish photos in two responsive sizes.")
