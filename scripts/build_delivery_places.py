"""Build the offline Cyprus settlement gazetteer (GeoNames, CC BY 4.0)."""
import argparse
import io
import json
from pathlib import Path
import urllib.request
import zipfile

ROOT = Path(__file__).resolve().parents[1]
URL = 'https://download.geonames.org/export/dump/CY.zip'
# Common Russian spellings absent from the source; keyed by GeoNames ID.
ALIASES = {
    '146469': ['Кити'], '145987': ['Ороклини', 'Вороклини'],
    '146110': ['Пила', 'Пыла'], '146796': ['Арадиппу', 'Арадипоу'],
    '146183': ['Перволия', 'Перволиа'], '146311': ['Менеу'],
    '11933617': ['Дромолаксия', 'Дромолакша', 'Dromolaxia', 'Dromolaksia', 'Δρομολαξιά'],
    '146040': ['Терсефану'], '146319': ['Мазотос'], '146831': ['Алетрико'],
    '146371': ['Ливадия'], '146372': ['Ливадия'], '146370': ['Ливадия'],
    '146175': ['Пейя', 'Пейа', 'Пегия', 'Peyia'], '146490': ['Хлорака', 'Хлоракас'],
    '11919534': ['Героскипу', 'Ероскипу'], '145959': ['Героскипу', 'Ероскипу'],
    '146472': ['Киссонерга'], '146639': ['Эмба'], '146045': ['Тала'],
    '146632': ['Эпископи'], '146633': ['Эпископи'], '146628': ['Эрими'],
    '146451': ['Колосси'], '145952': ['Ипсонас'], '146107': ['Пиргос'],
    '146204': ['Парекклисия', 'Парекклиша'], '146692': ['Агиос Тихонас', 'Айос Тихонас'],
    '145963': ['Гермасойя', 'Гермасоя'], '146235': ['Палодия'],
    '146054': ['Строволос'], '146619': ['Агланджа', 'Агланция'],
    '146666': ['Дали', 'Идалион'], '145981': ['Тсери', 'Цери'], '145964': ['Гери'],
    '146455': ['Коккинотримития'], '146362': ['Лимпия'], '146768': ['Афиену'],
    '146150': ['Писсури'], '146209': ['Паралимни'], '146748': ['Айя Напа', 'Айя-Напа'],
    '18918': ['Протарас'], '146661': ['Дериния'], '146154': ['Френарос'],
}
CITY_IDS = {'146268': 'Никосия', '146400': 'Ларнака', '146384': 'Лимассол', '146214': 'Пафос'}

parser = argparse.ArgumentParser(description=__doc__)
parser.add_argument('--input', type=Path, help='Previously downloaded CY.txt; otherwise download the country dump')
args = parser.parse_args()
if args.input:
    text = args.input.read_text(encoding='utf-8')
else:
    with urllib.request.urlopen(URL, timeout=30) as response:
        with zipfile.ZipFile(io.BytesIO(response.read())) as archive:
            text = archive.read('CY.txt').decode('utf-8')

cities, places = {}, []
for line in text.splitlines():
    row = line.split('\t')
    identifier, name, ascii_name, alternate = row[:4]
    latitude, longitude = map(float, row[4:6])
    if identifier in CITY_IDS:
        cities[CITY_IDS[identifier]] = [latitude, longitude]
    elif row[6] == 'P' and row[7] in {'PPL', 'PPLA', 'PPLA2', 'PPLA3', 'PPLL', 'PPLX'}:
        names = [name, ascii_name, *alternate.split(','), *ALIASES.get(identifier, [])]
        names = sorted({n for n in names if len(n) >= 3 and not (n.isupper() and len(n) <= 4)})
        places.append({'id': identifier, 'name': ascii_name, 'point': [latitude, longitude], 'aliases': names})
assert len(cities) == 4
assert any(p['id'] == '146469' and 'Кити' in p['aliases'] for p in places)
data = {'source': URL, 'attribution': 'GeoNames — https://www.geonames.org/',
        'license': 'CC BY 4.0 — https://creativecommons.org/licenses/by/4.0/',
        'changes': 'Selected populated places; added common Russian spellings.',
        'cities': cities, 'places': places}
destination = ROOT / 'assets/content/cyprus-places.json'
destination.write_text(json.dumps(data, ensure_ascii=False, separators=(',', ':')) + '\n', encoding='utf-8')
print(f'{len(places)} settlements -> {destination.relative_to(ROOT)}')
