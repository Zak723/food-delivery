"""Build both entry points from the same editable HTML/CSS/JavaScript sources."""
import html
from pathlib import Path
import shutil


def build_frontend(root: Path, out: Path, menu: dict, stats: dict):
    web = root / 'web'
    for directory in ['css', 'js']:
        shutil.copytree(web / directory, out / 'assets' / directory, dirs_exist_ok=True)
    template = (web / 'index.html').read_text(encoding='utf-8')
    sources = menu['allergen_research']['sources']
    values = {
        '__STATS__': f"{stats['products']} блюд · {stats['variants']} вариантов покупки · {stats['categories']} категорий",
        '__ALLERGEN_DISCLAIMER__': html.escape(menu['allergen_research']['disclaimer']),
        '__RESEARCH_SOURCES__': '\n'.join(
            '<li><a href="' + html.escape(source['url'], quote=True)
            + '" target="_blank" rel="noopener noreferrer">' + html.escape(source['title'])
            + '</a><small>' + html.escape(source['scope']) + '</small></li>'
            for source in sources
        ),
    }
    for placeholder, value in values.items():
        template = template.replace(placeholder, value)
    (out / 'catalog.html').write_text(
        template.replace('__ASSETS__', 'assets/').replace('__MENU_URL__', 'menu.json'),
        encoding='utf-8',
    )
    (root / 'index.html').write_text(
        template.replace('__ASSETS__', 'output/menu_delivery/assets/')
        .replace('__MENU_URL__', 'output/menu_delivery/menu.json'),
        encoding='utf-8',
    )
