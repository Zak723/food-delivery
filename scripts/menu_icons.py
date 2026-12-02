"""Reference the editable SVG files; never generate or overwrite their contents."""
import html
import xml.etree.ElementTree as ET


def icon_html(category):
    return '<img src="icons/'+html.escape(category,quote=True)+'.svg" class="category-icon" width="32" height="32" alt="" aria-hidden="true">'


def build_icon_preview(out,categories):
    for key in categories:
        path=out/'icons'/(key+'.svg')
        if not path.is_file():
            raise FileNotFoundError(f'Missing category icon: {path}')
        if ET.parse(path).getroot().tag!='{http://www.w3.org/2000/svg}svg':
            raise ValueError(f'Invalid SVG root: {path}')
    tiles=''.join('<div>'+icon_html(key)+'<p>'+html.escape(name)+'</p><small>'+key+'.svg</small></div>' for key,name in categories.items())
    preview='<!doctype html><html lang="ru"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>Иконки категорий</title><style>body{font:16px/1.5 system-ui;color:#234b3a;background:#f3f5f3;margin:40px}main{display:grid;grid-template-columns:repeat(auto-fit,minmax(170px,1fr));gap:16px;max-width:1000px}main>div{background:white;border:1px solid #dce5df;border-radius:12px;padding:24px;text-align:center}img{width:64px;height:64px}small{color:#63776a}h1{font-size:28px}</style><h1>Иконки категорий меню</h1><p>SVG загружаются напрямую из папки icons. После правки файла обновите страницу.</p><main>'+tiles+'</main></html>'
    (out/'icons.html').write_text(preview,encoding='utf-8')
