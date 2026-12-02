"""Original menu category line icons, drawn on a shared 32px grid."""
from pathlib import Path
import html

SHAPES={
 'soups': '<path d="M4 17h24c-.7 6.5-5 10-12 10S4.7 23.5 4 17Z"/><path d="M9 29h14M11 5c-3 3 3 4 0 7m6-9c-3 3 3 4 0 7m6-5c-3 3 3 4 0 7"/>',
 'sides': '<path d="m9 12 11 7C15 26 6 29 4 28c-1-2 0-11 5-16Z"/><path d="m12 18 2 2m-6 2 2 1m11-6c-1-4 1-8 5-9 1 4-1 7-5 9Zm0-1c-4-1-5-5-3-9 3 2 4 5 3 9Z"/><path d="M23 20c4-3 7 0 5 4-2 3-6 2-6 0"/>',
 'hot': '<path d="M4 23h24M3 27h26M6 23a10 10 0 0 1 20 0M16 9v4"/><circle cx="16" cy="7" r="2"/><path d="M10 17a6 6 0 0 1 4-2"/>',
 'pasta': '<path d="M4 22h24c-1 5-5 7-12 7S5 27 4 22ZM11 3v7m4-7v7m4-7v7M11 7h8m-8 3c0 3 8 3 8 6s-8 1-8 4m4-10c0 4 8 3 8 6s-5 2-5 4M15 10v10"/>',
 'fish': '<path d="M5 16C10 5 22 5 28 16c-6 11-18 11-23 0Z"/><path d="m5 16-3-6v12l3-6m15-8c-3 5-3 11 0 16M12 8l3-4 4 4m-7 16 3 4 4-4M13 14l-3 2 3 2"/><circle cx="24" cy="14" r=".65" fill="currentColor" stroke="none"/>',
 'bakery': '<path d="M5 22c-4-4-2-9 3-11m16 0c5 2 7 7 3 11M8 11l5-4h6l5 4-3 13H11L8 11Z"/><path d="m13 7 1 17m5-17-1 17M8 11l-2 6 5 7m13-13 2 6-5 7M5 22l6 2m16-2-6 2"/>',
 'pancakes': '<ellipse cx="16" cy="12" rx="12" ry="4"/><path d="M4 12v4c0 5 24 5 24 0v-4M4 17v4c0 5 24 5 24 0v-4M4 22v3c0 5 24 5 24 0v-3"/><path d="m12 10 4-2 4 2-4 2-4-2ZM20 12v5c0 2 3 2 3 0v-4"/>',
 'pizza': '<path d="M6 7c7-5 14-4 21 2L8 29 6 7Z"/><path d="M6 11c7-5 11-3 18 1M9 5l-3 2"/><circle cx="14" cy="15" r="2"/><circle cx="12" cy="23" r="1.5"/><path d="m18 18 2-1M9 16v2"/>',
 'dumplings': '<path d="M3 21a13 13 0 0 1 26 0c-6 6-20 6-26 0Z"/><path d="M6 20a10 10 0 0 1 20 0M6 13l3 2m2-6 2 4m7-4-1 4m7 0-3 2M4 21l3 3m4-1 1 3m5-3v3m5-4-1 3m7-4-3 3"/>',
 'meat': '<path d="M16 7c5-5 13-2 13 4 0 5-5 10-10 10-3 0-5-1-6-4s0-7 3-10Z"/><path d="m14 18-6 6c-2-2-5-1-5 1 0 2 2 3 3 2 0 3 4 4 5 1 0-1 0-2-1-3l6-6M20 8c3-1 6 1 6 3"/>',
 'salads': '<path d="M4 19h24c-1 7-5 10-12 10S5 26 4 19ZM10 19C3 18 2 11 6 7c5 0 9 5 7 12m3 0c-2-8 2-14 8-15 4 6 0 13-5 15"/><path d="m7 11 5 8m5 0 6-10m-3 4 4 1M10 26h12"/><circle cx="25" cy="17" r="2"/>',
 'snacks': '<path d="m5 27 23-23M6 15l4-4 6 6-4 4-6-6ZM17 9l4-4 5 5-4 4-5-5Z"/><circle cx="9" cy="24" r="3"/><path d="m9 14 2 2m9-7 2 2M3 29l2-2"/>',
 'desserts': '<path d="M5 15h22v13H5V15Zm0 0 15-6 7 6M5 21c3-4 4 4 7 0s4 4 7 0 5 4 8 0M5 28h23"/><circle cx="19" cy="6" r="3"/><path d="M19 3c0-2 2-2 3-2"/>',
 'kids': '<circle cx="16" cy="18" r="10"/><path d="M7 13C1 12 2 4 7 4c3 0 5 2 5 5m8 0c0-3 2-5 5-5 5 0 6 8 0 9"/><ellipse cx="16" cy="21" rx="4" ry="3"/><path d="M14 20h4l-2 2-2-2Zm2 2v2"/><circle cx="12" cy="16" r=".65" fill="currentColor" stroke="none"/><circle cx="20" cy="16" r=".65" fill="currentColor" stroke="none"/>',
}

def svg(category,inline=False):
    accessibility=' aria-hidden="true" focusable="false" class="category-icon"' if inline else ''
    return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32" width="32" height="32" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"'+accessibility+'>'+SHAPES[category]+'</svg>'

def category_html(category,name):
    return '<span class="category-label">'+svg(category,True)+'<span>'+html.escape(name)+'</span></span>'

def write_icons(out,categories):
    assert set(categories)==set(SHAPES)
    dest=out/'icons';dest.mkdir(exist_ok=True)
    for k in categories:(dest/(k+'.svg')).write_text(svg(k),encoding='utf-8')
    tiles=''.join('<div>'+svg(k)+'<p>'+html.escape(v)+'</p><small>'+k+'.svg</small></div>' for k,v in categories.items())
    preview='<!doctype html><html lang="ru"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>Иконки категорий</title><style>body{font:16px/1.5 system-ui;color:#234b3a;background:#f3f5f3;margin:40px}main{display:grid;grid-template-columns:repeat(auto-fit,minmax(170px,1fr));gap:16px;max-width:1000px}main>div{background:white;border:1px solid #dce5df;border-radius:12px;padding:24px;text-align:center}svg{width:64px;height:64px}small{color:#63776a}h1{font-size:28px}</style><h1>Иконки категорий меню</h1><p>14 оригинальных SVG · линейный стиль · сетка 32 × 32 · толщина 1,5</p><main>'+tiles+'</main></html>'
    (out/'icons.html').write_text(preview,encoding='utf-8')
