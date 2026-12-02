"""A hand-edited SVG must survive rebuilding and serve both HTML entry points."""
from html.parser import HTMLParser
from pathlib import Path
import os
import json
import shutil
import subprocess
import sys
import tempfile


class IconReferences(HTMLParser):
    def __init__(self):
        super().__init__()
        self.sources = []
        self.menu_url = None
        self.assets = []

    def handle_starttag(self, tag, attrs):
        attributes = dict(attrs)
        if tag == 'body':
            self.menu_url = attributes.get('data-menu-url')
        if tag == 'script':
            assert attributes.get('src'), 'Application JavaScript must be external'
            self.assets.append(attributes['src'])
        if tag == 'link' and attributes.get('rel') == 'stylesheet':
            self.assets.append(attributes['href'])
        if 'category-icon' in attributes.get('class', '').split():
            assert tag == 'img', 'Category icons must not be embedded SVGs'
            self.sources.append(attributes['src'])


root = Path(__file__).resolve().parents[1]
temporary_root = (root / 'tmp').resolve()
temporary_root.mkdir(exist_ok=True)
with tempfile.TemporaryDirectory(prefix='food-delivery-icons-', dir=temporary_root) as name:
    project = Path(name).resolve()
    assert project.is_relative_to(temporary_root)
    shutil.copytree(root / 'scripts', project / 'scripts', ignore=shutil.ignore_patterns('__pycache__'))
    shutil.copytree(root / 'source', project / 'source')
    shutil.copytree(root / 'web', project / 'web')
    icons = project / 'output/menu_delivery/icons'
    shutil.copytree(root / 'output/menu_delivery/icons', icons)
    icon = icons / 'soups.svg'
    custom = icon.read_text(encoding='utf-8').replace('stroke-width="1.5"', 'stroke-width="2.75"') + '\n<!-- hand-edited icon -->\n'
    icon.write_text(custom, encoding='utf-8')
    before = {path.name: path.read_bytes() for path in icons.glob('*.svg')}
    subprocess.run(
        [sys.executable, str(project / 'scripts/build_menu.py')],
        cwd=project, check=True, capture_output=True, env={**os.environ, 'PYTHONIOENCODING': 'utf-8'},
    )
    assert before == {path.name: path.read_bytes() for path in icons.glob('*.svg')}
    for entry in [project / 'index.html', project / 'output/menu_delivery/catalog.html', project / 'output/menu_delivery/icons.html']:
        parser = IconReferences()
        parser.feed(entry.read_text(encoding='utf-8'))
        if parser.menu_url:
            menu_path = entry.parent / parser.menu_url
            data = json.loads(menu_path.read_text(encoding='utf-8'))
            sources = [category['icon_svg'] for category in data['categories']]
            referenced = {(menu_path.parent / source).resolve() for source in sources}
            assert len(parser.assets) == 5
            assert all((entry.parent / asset).is_file() for asset in parser.assets)
        else:
            assert parser.sources
            referenced = {(entry.parent / source).resolve() for source in parser.sources}
        assert referenced == {path.resolve() for path in icons.glob('*.svg')}
        assert (icons / 'soups.svg').read_text(encoding='utf-8') == custom
    for path in (project / 'web').rglob('*'):
        if path.suffix in ['.css', '.js']:
            built = project / 'output/menu_delivery/assets' / path.relative_to(project / 'web')
            assert built.read_bytes() == path.read_bytes()
print('PASS: edited SVG survives rebuild; both catalogs and preview reference the same 14 files')
