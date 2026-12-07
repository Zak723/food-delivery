"""Data builds must preserve the editable index, styles, scripts and SVGs."""
from html.parser import HTMLParser
from pathlib import Path
import os
import json
import shutil
import subprocess
import sys
import tempfile
import zipfile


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
    shutil.copy2(root / 'index.html', project / 'index.html')
    for name in ['package.json', 'package-lock.json', 'components.json', 'tsconfig.json', 'vite.config.ts', 'wrangler.jsonc', '.dev.vars.example', 'README.md']:
        shutil.copy2(root / name, project / name)
    shutil.copytree(root / 'assets', project / 'assets')
    shutil.copytree(root / 'server', project / 'server')
    shutil.copytree(root / 'tests', project / 'tests')
    (project / '.dev.vars').write_text('TELEGRAM_BOT_TOKEN="must-not-ship"', encoding='utf-8')
    (project / '.local').mkdir()
    (project / '.local/orders.sqlite').write_text('must-not-ship', encoding='utf-8')
    icons = project / 'output/menu_delivery/icons'
    shutil.copytree(root / 'output/menu_delivery/icons', icons)
    icon = icons / 'soups.svg'
    custom = icon.read_text(encoding='utf-8').replace('stroke-width="1.5"', 'stroke-width="2.75"') + '\n<!-- hand-edited icon -->\n'
    icon.write_text(custom, encoding='utf-8')
    edits = {
        project / 'index.html': '\n<!-- hand-edited catalog -->\n',
        project / 'assets/css/base.css': '\n/* hand-edited style */\n',
        project / 'assets/main.tsx': '\n// hand-edited React entry\n',
    }
    for path, addition in edits.items():
        with path.open('a', encoding='utf-8') as file:
            file.write(addition)
    # One edit to shared copy must reach both generated documents and research data.
    content_path = project / 'assets/content/information.json'
    information = json.loads(content_path.read_text(encoding='utf-8'))
    information['questions']['items'][0] += ' Проверка общего текста вопроса.'
    information['delivery']['paragraphs'][0] += ' Проверка общего текста доставки.'
    information['allergens']['disclaimer'] += ' Проверка общего пояснения.'
    information['allergens']['sources'][0]['scope'] += ' Проверка общего источника.'
    content_path.write_text(json.dumps(information, ensure_ascii=False, indent=2), encoding='utf-8')
    editable = [project / 'index.html', *icons.glob('*.svg'), *[path for folder in ['assets', 'server'] for path in (project / folder).rglob('*') if path.is_file()]]
    before = {path: path.read_bytes() for path in editable}
    subprocess.run(
        [sys.executable, str(project / 'scripts/build_menu.py')],
        cwd=project, check=True, capture_output=True, env={**os.environ, 'PYTHONIOENCODING': 'utf-8'},
    )
    assert before == {path: path.read_bytes() for path in editable}
    assert not (project / 'web').exists()
    assert not (project / 'output/menu_delivery/catalog.html').exists()
    assert not (project / 'output/menu_delivery/assets').exists()
    data = json.loads((project / 'output/menu_delivery/menu.json').read_text(encoding='utf-8'))
    normalize = lambda value: ' '.join(value.split())
    readme = normalize((project / 'output/menu_delivery/README.txt').read_text(encoding='utf-8-sig'))
    for item in information['questions']['items'] + information['delivery']['paragraphs']:
        assert normalize(item) in readme
    allergens = (project / 'output/menu_delivery/ALLERGENS.txt').read_text(encoding='utf-8-sig')
    assert information['allergens']['disclaimer'] in allergens
    assert information['allergens']['sources_intro'] in allergens
    assert information['allergens']['sources'][0]['scope'] in allergens
    assert data['allergen_research']['disclaimer'] == information['allergens']['disclaimer']
    assert data['allergen_research']['sources'] == information['allergens']['sources']
    category_icons = {(icons / (category['id'] + '.svg')).resolve() for category in data['categories']}
    for entry in [project / 'index.html', project / 'output/menu_delivery/icons.html']:
        parser = IconReferences()
        parser.feed(entry.read_text(encoding='utf-8'))
        if parser.menu_url:
            menu_path = entry.parent / parser.menu_url
            data = json.loads(menu_path.read_text(encoding='utf-8'))
            sources = [category['icon_svg'] for category in data['categories']]
            referenced = {(menu_path.parent / source).resolve() for source in sources}
            assert parser.assets == ['/assets/main.tsx']
            assert all((entry.parent / asset.split('?', 1)[0].lstrip('/')).is_file() for asset in parser.assets)
        else:
            assert parser.sources
            referenced = {(entry.parent / source).resolve() for source in parser.sources}
        assert referenced == category_icons
        assert (icons / 'soups.svg').read_text(encoding='utf-8') == custom
    with zipfile.ZipFile(project / 'output/menu_delivery.zip') as archive:
        for path, content in before.items():
            assert archive.read(path.relative_to(project).as_posix()) == content
        assert archive.read('output/menu_delivery/menu.json') == (project / 'output/menu_delivery/menu.json').read_bytes()
        assert 'catalog.html' not in archive.namelist()
        assert 'web/index.html' not in archive.namelist()
        assert 'vite.config.ts' in archive.namelist()
        assert 'package-lock.json' in archive.namelist()
        assert 'wrangler.jsonc' in archive.namelist()
        assert 'server/worker.ts' in archive.namelist()
        assert 'server/schema.sql' in archive.namelist()
        assert 'tests/orders.test.mjs' in archive.namelist()
        assert 'assets/content/information.json' in archive.namelist()
        assert '.dev.vars.example' in archive.namelist()
        assert '.dev.vars' not in archive.namelist()
        assert not any(name.startswith(('node_modules/', 'dist/', '.local/', '.wrangler/')) for name in archive.namelist())
print('PASS: data build preserves edited HTML/CSS/JS/SVG, one icon source, archive contains the same editable files')
