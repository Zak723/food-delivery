"""Research-assisted estimates. Never turn these into confirmed declarations."""
import re, html, json

TAXONOMY = {
 'gluten':'Глютен', 'crustaceans':'Ракообразные', 'eggs':'Яйца',
 'fish':'Рыба', 'peanuts':'Арахис', 'soy':'Соя', 'milk':'Молоко',
 'nuts':'Орехи', 'celery':'Сельдерей', 'mustard':'Горчица', 'sesame':'Кунжут',
 'sulphites':'Сульфиты', 'lupin':'Люпин', 'molluscs':'Моллюски',
}
SOURCES = [
 {'id':'sulphites','title':'Allergy UK: Sulphites','url':'https://www.allergyuk.org/resources/sulphites-and-airway-symptoms-factsheet/','scope':'Возможные сульфиты в обработанных сухофруктах; концентрация готового блюда неизвестна.'},
 {'id':'soy','title':'Allergy UK: Soya allergy','url':'https://www.allergyuk.org/resources/soya-allergy-factsheet/','scope':'Соя в соусах и лецитине; пшеница в обычном соевом соусе.'},
 {'id':'fsa','title':'Food Standards Agency: справочник 14 аллергенов и работа с рецептурами','url':'https://www.gov.uk/government/publications/allergen-guidance-for-food-businesses/allergen-guidance-for-food-businesses','scope':'Классификация аллергенов и необходимость проверки фактических ингредиентов; не рецепт конкретного продавца.'},
 {'id':'carbonara','title':'Good Food: Spaghetti carbonara','url':'https://www.bbcgoodfood.com/recipes/ultimate-spaghetti-carbonara-recipe','scope':'Пример пасты с яйцами, сыром и маслом.'},
 {'id':'caesar','title':'Good Food: Chicken Caesar salad','url':'https://www.bbcgoodfood.com/recipes/chicken-caesar-salad','scope':'Пример салата с хлебом, сыром, майонезом и анчоусами.'},
 {'id':'hummus','title':'Good Food: Hummus','url':'https://www.bbcgoodfood.com/recipes/hummus','scope':'Пример хумуса с тахини. Хлеб для подачи не включён в оценку самого хумуса.'},
 {'id':'puttanesca','title':'Good Food: Spaghetti puttanesca','url':'https://www.bbcgoodfood.com/recipes/spaghetti-puttanesca','scope':'Пример соуса с анчоусами.'},
 {'id':'pancakes','title':'Good Food: Easy pancakes','url':'https://www.bbcgoodfood.com/recipes/easy-pancakes','scope':'Пример блинного теста с мукой, яйцами и молоком.'},
 {'id':'dumplings','title':'Great British Chefs: Pierogi ruskie','url':'https://www.greatbritishchefs.com/recipes/pierogi-ruskie-recipe','scope':'Пример теста с пшеничной мукой и яйцом; начинка и подача зависят от блюда.'},
 {'id':'salad','title':'Good Food: Easy Russian salad','url':'https://www.bbcgoodfood.com/recipes/easy-russian-salad','scope':'Пример салата с майонезом; состав конкретного майонеза нужно проверить.'},
 {'id':'baklava','title':'Good Food: Baklava','url':'https://www.bbcgoodfood.com/recipes/baklava','scope':'Пример пахлавы с тестом фило, сливочным маслом и орехами.'},
]
DISCLAIMER='Предварительная оценка. Кухня не подтвердила состав и перекрёстный контакт. Список может быть неполным; перед заказом при аллергии уточните состав у продавца.'

def estimate(p,v):
    n=p['name'].lower().replace('ё','е'); variant=v['name'].lower().replace('ё','е')
    t=n+' '+(p['description'] or '').lower().replace('ё','е')+' '+variant
    found={}
    def add(ids, reason, basis='typical_recipe', source=None, ingredient=None):
        for aid in ids.split():
            evidence={'basis':basis,'reason':reason,'source_ids':[source] if source else [],'classification_source_ids':['fsa']}
            if not source and basis=='typical_recipe':evidence['method']='editorial_inference_by_dish_type'
            if ingredient: evidence['ingredient']=ingredient
            if aid not in found: found[aid]={'allergen_id':aid,'evidence':[]}
            if evidence not in found[aid]['evidence']:found[aid]['evidence'].append(evidence)
    # Explicit menu terms: evidence of the word, not kitchen verification.
    for pattern,aid,label in [
        (r'сыр(?!ник)|творог|сметан|сливоч|моцарелл|халлу?ми|фета|молочн|сгущен','milk','Молочный продукт в названии / описании / начинке'),
        (r'яйц|яиц','eggs','Яйцо в названии / описании / начинке'),
        (r'лосос|тунец|тунцом|шпрот|ципура|хек|рыбн|рыба','fish','Рыба в названии / описании / начинке'),
        (r'кревет','crustaceans','Креветки в названии'),
        (r'кальмар','molluscs','Кальмар в названии'),
        (r'орех','nuts','Орехи в названии; вид нужно подтвердить'),
        (r'булгур|кускус|вермишель','gluten','Булгур / кускус / вермишель в меню; уточнить вид злака'),
    ]:
        if re.search(pattern,t): add(aid,label,'menu_text',ingredient='грецкий орех' if aid=='nuts' and 'грецк' in t else None)
    if p['category_ids'][0]=='bakery':
        add('gluten','Для такой выпечки обычно используют пшеничную муку.')
        add('eggs milk','Яйцо и молоко / масло возможны в тесте, смазке или начинке; рецептуры различаются.')
    if 'pizza' in p['category_ids'] or 'пицца' in n:
        add('gluten milk','Обычная пицца готовится на пшеничном тесте с сыром; подтвердить рецепт.')
    if 'pancakes' in p['category_ids']:
        add('gluten eggs milk','Типичное блинное тесто: пшеничная мука, яйца, молоко.',source='pancakes')
    if 'dumplings' in p['category_ids']:
        add('gluten eggs','Обычно пшеничное тесто; яйцо зависит от рецепта. Источник — аналог теста, не рецепт продавца.',source='dumplings')
        if variant=='творог':add('milk','Творожная начинка указана в меню.','menu_text')
    if 'pasta' in p['category_ids']:
        add('gluten','Паста обычно из пшеничной муки; уточнить состав макарон.')
        add('eggs','Возможна яичная паста; проверить состав используемых макарон.')
    if 'desserts' in p['category_ids']:
        if not any(w in n for w in ['меренговый','парфе','панфорте']):
            add('gluten eggs milk','Для этого типа десертов обычно используют муку / печенье / манку, яйца и молочные продукты; это предположение по типу блюда.')
        if 'меренговый' in n: add('eggs milk','Типичный рулет: меренга на белках и молочный крем; состав крема проверить.')
        if 'парфе' in n: add('milk eggs','Типичное парфе может включать сливки и яйца; бывают другие рецептуры.')
        if 'панфорте' in n: add('gluten nuts sulphites','Обычно содержит орехи, муку и сухофрукты; проверить вид орехов и обработку сухофруктов.')
    # Dish-specific recipe hypotheses, grouped only when the ingredient basis is shared.
    groups=[
      ('milk','Пюре;Картофельный гратен;Чкмерули;Паста Альфредо с курицей;Жульен с курицей и грибами;Сырный суп;Куриный крем-суп с тыквой, грибами и брокколи;Гороховый крем-суп;Тыквенный суп;Суп-пюре из шпината;Суп-пюре из моркови;Суп из брокколи;Французский луковый суп;Бефстроганов;Фрикасе из кролика;Рисовая каша;Каша из тыквы', 'Возможны молоко, сливки, сметана, сыр или сливочное масло; подтвердить используемую рецептуру.'),
      ('gluten eggs milk','Мусака;Паститсио;Лазанья','В типичной версии возможны пшеничная мука, молочный соус и яйца; проверить соус и слои.'),
      ('gluten','Рассольник','В типичной рецептуре возможна перловка (ячмень); встречаются версии с рисом.'),
      ('gluten eggs','Куриный суп с лапшой;Суп из утки с лапшой;Суп с клёцками;Бешбармак;Лагман','Возможны пшеничная лапша / клёцки и яйцо в тесте.'),
      ('gluten','Гаспачо','В традиционных вариантах бывает пшеничный хлеб; уточнить рецепт.'),
      ('gluten','Французский луковый суп','Возможна подача с хлебными гренками; проверить комплектность.'),
      ('gluten eggs','Котлеты;Тефтели;Гречаники;Шницель;Картофельные зразы с мясом;Зразы с капустой;Шницель из баклажана;Печёночные оладьи;Печёночный торт;Драники;Кабачковые оладьи;Оладьи по-корейски;Наггетсы;Рыбные палочки;Луковые кольца','Возможны пшеничная мука / хлеб / панировка и яйца в массе или кляре.'),
      ('milk','Котлеты;Печёночные оладьи;Печёночный торт;Наггетсы;Рыбные палочки','Возможны молоко в массе / панировке либо молочная добавка; проверить рецепт и этикетки.'),
      ('eggs mustard','Печёночный торт','Прослойка может включать майонез с яйцом и горчицей; проверить соус.'),
      ('gluten','Гуляш;Бефстроганов;Печень в сметанном соусе;Грибы в сметанном соусе;Хек в соусе;Тунец в сметанном соусе;Фрикасе из кролика','В соусе возможна пшеничная мука как загуститель.'),
      ('soy gluten','Мясо по-тайски;Курица в кисло-сладком соусе;Фунчоза с овощами;Суп с фунчозой и грибами;Корейский суп','Возможен соевый соус; обычный соевый соус может содержать пшеницу. Фунчоза сама по себе не доказывает наличие глютена.'),
      ('nuts','Суп харчо;Лобио;Салат Тбилиси;Рулетики из баклажанов по-грузински','В распространённых вариантах встречаются грецкие орехи; подтвердить рецепт.'),
      ('sesame','Бабагануш','Возможна тахини (кунжутная паста); рецепт зависит от кухни.'),
      ('gluten','Салат Табуле;Кубе','Обычно используется булгур — пшеничная крупа.'),
      ('fish','Уха;Шуба;Салат Мимоза;Форшмак','Обычно используются рыба / сельдь / рыбные консервы; подтвердить конкретное сырьё.'),
      ('eggs mustard','Оливье;Шуба;Крабовый салат;Грибная поляна;Подсолнух;Салат Маричка;Салат Мимоза;Салат Гнездо глухаря;Салат Гранатовый браслет;Салат Изумруд;Салат Снежная королева;Салат с курицей и ананасами;Салат Граф;Салат с кальмарами;Салат Министерский;Салат День и Ночь;Салат с курицей, черносливом и грибами;Салат со свёклой и чесноком;Салат с яблоком и курицей;Салат Красное море;Салат Тиффани;Салат с курицей и морковью по-корейски','Возможна майонезная заправка с яйцом и горчицей; название не подтверждает её наличие.'),
      ('fish gluten eggs soy','Крабовый салат;Салат Красное море','Если используются крабовые палочки / сурими: обычно рыбное сырьё, возможны пшеница, яйцо и соя. Нужна этикетка поставщика.'),
      ('milk','Салат греческий;Салат Изумруд;Салат Снежная королева;Салат Красное море','В распространённых версиях используется сыр; подтвердить состав.'),
      ('nuts','Салат Гранатовый браслет;Салат Граф;Салат Тиффани;Салат с курицей, черносливом и грибами','В распространённых версиях используются орехи; вид и наличие подтвердить.'),
      ('gluten eggs mustard sesame milk','Бургеры','Возможны пшеничная булочка, кунжут, яичный / горчичный соус и сыр. Состав бургера в меню не раскрыт.'),
      ('gluten','Бутерброды;Горячие бутерброды;Канапе с колбасой и сыром;Гренки с тунцом;Закуска из лаваша;Фаршированные бублики;Кростини с томатом и моцареллой','Обычно используется пшеничный хлеб / лаваш / бублики.'),
      ('eggs mustard','Горячие бутерброды;Рулетики из баклажанов;Рафаэлло;Гренки с тунцом;Закуска из лаваша;Фаршированные бублики;Форшмак','В некоторых рецептах есть яйцо или майонез с горчицей; уточнить состав.'),
      ('milk','Рафаэлло;Рулетики из баклажанов;Горячие бутерброды','Возможны сыр или молочный соус; для закуски Рафаэлло состав особенно неоднозначен.'),
      ('gluten eggs','Сырные крокеты','Возможны мука / сухари и яйцо в панировке.'),
      ('eggs','Фаршированные бублики','Возможны яйцо в фарше или заливке.'),
      ('nuts','Штоллен;Пирог с ореховой начинкой и корицей','Орехи встречаются в типичных рецептах; уточнить вид.'),
    ]
    for ids,names,reason in groups:
        if n in [x.lower().replace('ё','е') for x in names.split(';')]:add(ids,reason,source='soy' if ids=='soy gluten' else None)
    # Concentrated stock and seasoning mixes can introduce celery; never mark it confirmed.
    if p['category_ids'][0]=='soups' and n not in ['гаспачо','окрошка']:
        add('celery','Сельдерей возможен в бульоне / бульонной смеси; проверить рецепт и этикетку смеси.')
    if n=='окрошка':
        add('eggs milk gluten mustard','Возможны яйцо, кефир / сметана, хлебный квас и горчица. Набор зависит от выбранной основы.')
    if n=='карбонара':add('gluten eggs milk','В примере рецептуры: спагетти, яйца, сыр, сливочное масло.',source='carbonara')
    if n=='паста путанеска':add('fish','В типичном соусе есть анчоусы.',source='puttanesca')
    if n=='салат цезарь':
        add('gluten milk eggs fish','В примере рецептуры: сухарики, сыр, майонез и анчоусы.',source='caesar')
        add('mustard','Возможна горчица в составе майонеза / заправки; проверить этикетку.')
    if n=='классический хумус':add('sesame','В примере рецептуры используется тахини (кунжутная паста).',source='hummus')
    if n=='крабовый салат':add('crustaceans','Если вместо сурими используется настоящий краб или крабовые добавки, возможны ракообразные; проверить сырьё.')
    if 'кревет' in n:add('sulphites','Креветки могут обрабатываться сульфитами; проверить этикетку сырья и концентрацию в блюде.',source='sulphites')
    if n=='пахлава':add('gluten milk nuts','В примере рецептуры: фило, сливочное масло, фисташки, грецкие орехи и пекан; у продавца набор может отличаться.',source='baklava')
    if n=='оливье':add('eggs mustard','В примере похожего салата есть майонез; яйцо и горчица зависят от состава майонеза.',source='salad')
    if 'шоколад' in t or 'баунти' in n or n=='сладкая колбаса':
        add('milk soy','Шоколад / глазурь могут включать молоко и соевый лецитин; проверить этикетку.',source='soy')
    if any(w in t for w in ['кураг','изюм','чернослив','финик','штоллен']):
        add('sulphites','Возможна обработка сухофруктов сульфитами; проверить этикетку и итоговую концентрацию, наличие не подтверждено.',source='sulphites')
    # Name-only opaque products remain unknown rather than receiving a made-up recipe.
    return {'status':'unconfirmed','reviewed_on':'2026-12-01','items':sort_allergens(found.values()),'cross_contact':None,'complete':False}

def enrich(menu):
    menu['schema_version']='1.1.0'
    menu['updated_on']='2026-12-01'
    menu['allergen_taxonomy']=[{'id':k,'name':v} for k,v in sorted(TAXONOMY.items(),key=lambda x:x[1].casefold().replace('ё','е'))]
    menu['allergen_research']={'researched_on':'2026-12-01','disclaimer':DISCLAIMER,'sources':SOURCES,'method':'Слова в меню + оценка по типам рецептур. Внешние рецепты — аналоги, а не рецептуры продавца. Не все типы блюд исследованы по отдельному рецепту.','sulphites_note':'Для сульфитов проверить концентрацию более 10 мг/кг или 10 мг/л, выраженную как SO2; обработка сырья не доказывает порог в готовом блюде.','not_inferred':['Нет сведений о перекрёстном контакте.','Арахис, люпин и другие аллергены не добавлены всем блюдам без основания.','Пустой список оценок не означает отсутствие аллергенов.','Другие продукты вне справочника 14 аллергенов также могут вызывать реакцию.']}
    for p in menu['products']:
        for v in p['variants']:v['allergen_estimate']=estimate(p,v)
        combined={}
        for v in p['variants']:
            for item in v['allergen_estimate']['items']:
                aid=item['allergen_id']
                if aid not in combined:combined[aid]={'allergen_id':aid,'variant_ids':[]}
                combined[aid]['variant_ids'].append(v['id'])
        p['allergen_estimate']={'status':'unconfirmed','scope':'union_of_variants','items':sort_allergens(combined.values()),'complete':False,'cross_contact':None}
        # Existing allergens remains null: reserved for kitchen-confirmed declarations.
    return menu

def sort_allergens(items):
    return sorted(items,key=lambda x:TAXONOMY[x['allergen_id']].casefold().replace('ё','е'))

def names(items):
    return ', '.join(TAXONOMY[x['allergen_id']] for x in sort_allergens(items))

def variant_html(v):
    text=names(v['allergen_estimate']['items'])
    return '<small class="allergen-text">Аллергены: '+html.escape(text or 'состав нужно уточнить')+'</small>'

def card_html(p):
    # Variants already show their own line; do not repeat a combined list.
    return variant_html(p['variants'][0]) if len(p['variants'])==1 else ''

def write_research(out,menu):
    report={'researched_on':'2026-12-01','taxonomy':menu['allergen_taxonomy'],**menu['allergen_research'],'products':[{'id':p['id'],'name':p['name'],'source_pages':p['source_pages'],'variants':[{'id':v['id'],'name':v['name'],**v['allergen_estimate']} for v in p['variants']]} for p in menu['products']]}
    (out/'allergen_research.json').write_text(json.dumps(report,ensure_ascii=False,indent=2),encoding='utf-8')
    txt='АЛЛЕРГЕНЫ — ИССЛЕДОВАНИЕ И ОГРАНИЧЕНИЯ\n01.12.2026\n\n'+DISCLAIMER+'\n\n'
    txt+='Справочник включает 14 групп. Это не полный список всех возможных пищевых аллергий.\n'
    txt+='Молоко обозначает молочные белки, а не только лактозу. Рыба, ракообразные и моллюски разделены.\n'
    txt+='Гречка, киноа, рис и нут не приравнены автоматически к глютену; кунжут и арахис не смешаны с орехами.\n'
    txt+='Сульфиты у сухофруктов — только гипотеза; проверить сырьё и концентрацию в готовом продукте.\n\n'
    txt+='МЕТОД\n'+menu['allergen_research']['method']+'\n'
    txt+='Каждый вариант оценён отдельно. Явный ингредиент отмечен как menu_text, предположение — typical_recipe.\n'
    txt+='Все оценки unconfirmed, complete=false. Поле allergens осталось null для будущих подтверждённых данных.\n'
    txt+='В продукте allergen_estimate — объединение вариантов; при заказе читать оценку выбранного SKU.\n'
    txt+='Не использовать эти оценки для фильтра «без аллергенов» или обещаний безопасности.\n'
    txt+='Перед публикацией нужны рецептуры, этикетки полуфабрикатов/соусов и оценка кухни.\n\nИСТОЧНИКИ\n'
    for s in SOURCES:txt+=s['title']+'\n'+s['url']+'\n'+s['scope']+'\n\n'
    (out/'ALLERGENS.txt').write_text(txt,encoding='utf-8-sig')
