import json, re, hashlib, zipfile, textwrap
from pathlib import Path
from collections import Counter

ROOT=Path(__file__).resolve().parents[1]
OUT=ROOT/'output/menu_delivery'
INFORMATION=json.loads((ROOT/'assets/content/information.json').read_text(encoding='utf-8'))
DATA='''
@2|soups
Борщ|9|l1
Солянка|11|l1|Говядина;Свинина
Уха|10|l1
Шурпа|11|l1|Говядина;Баранина
Гороховый крем-суп|9|l1
Чечевичный суп|9|l1
Сырный суп|9|l1
Суп с фрикадельками|8|l1
Окрошка|9|l1|На квасе;На рассоле;На кефире
Гаспачо|9|l1
Фасолевый суп с беконом|9|l1
Рассольник|9|l1
Гречневый суп со свининой|9|l1
Суп с фунчозой и грибами|9|l1
Куриный суп с лапшой|9|l1
Суп с клёцками|9|l1
@3|soups
Суп харчо|9|l1
Куриный суп с рисом|9|l1
Кулеш|10|l1
Лагман|11|l1|Говядина;Баранина
Грибной суп|9|l1
Суп из брокколи|9|l1
Тыквенный суп|9|l1
Куриный крем-суп с тыквой, грибами и брокколи|10|l1
Томатный суп|9|l1
Сливочный суп из лосося|11|l1
Суккоташ|9|l1||Кукурузно-фасолевый суп.
Минестроне с рисом|9|l1
Суп с булгуром и фрикадельками|9|l1
Сливочно-сырный суп с ветчиной|10|l1
Корейский суп|9|l1
Суп из утки с лапшой|9|l1
Суп из белой фасоли|9|l1
Французский луковый суп|8|l1
Бульон с курицей и яйцом|8|l1
Суп-пюре из шпината|8|l1
Бограч|11|l1|Свинина;Баранина;Говядина
Суп-пюре из моркови|9|l1
Суп с охотничьими колбасками и фасолью|9|l1
Кукурузная похлёбка с беконом|9|l1
@4|sides
Пюре|9.50|g1000
Жареная картошка с луком и беконом|8.50|g800-850
Кускус с баклажанами и помидорами|11|g1000
Рататуй|11|?
Киноа с черри|5.50|g500
Чечевица с луком и морковью|8|g1000
Стручковая фасоль с грецкими орехами|8|g500
Тушёная капуста с фасолью|8|?
Тушёная капуста с курицей|10|?
Булгур с овощами|9|g1000
Фунчоза с овощами|9|?
Капуста, тушённая с чечевицей и сосисками|9|?
Грибы в сметанном соусе|8|g600
Нут в соусе|5|?
Рис с яблоками|7|?||Сладкий гарнир для детей.
Кабачки с болгарским перцем|7|g600
Баклажаны с яйцом и луком|8|?
@4|hot
Жульен с курицей и грибами|13.50|g1000
Кабачковая паста с куриным филе|11|g1000
@5|sides
Картофельный гратен|8|?
@5|hot
Мусака|14|g1000
Чкмерули|14|g1000
@5|sides
Картошка по-деревенски|10|g1000
@5|pasta
Паститсио|13.50|g1000||Макароны в греческом стиле.
Карбонара|11|g1000
Паста Альфредо с курицей|11|g800
@5|meat
Печень в сметанном соусе|10|g1000
@5|fish
Рыба ципура|17|g1000
@5|sides
Лобио|6|g500
Меживо из баклажанов и кабачков|9|g700
Овощное рагу|9|g1000
Кабачковая икра|9|g1000
Баклажанная икра|9|g1000
@5|hot
Запеканка из кабачков с сыром|11|?
@5|pasta
Паста с брюссельской капустой и беконом|10|g800
Паста с креветками|9|g800-850
Паста ризони со шпинатом и сыром|8|g800
@5|meat
Горме Сабзи|14|g1000||Говядина и фасоль.
@5|sides
Плов с грибами|10|g1000
@5|fish
Хек в соусе|12|g1000
Тунец в сметанном соусе|15|?
@5|snacks
Бабагануш|8|?
@5|pasta
Лазанья|14|g1000
@6|pasta
Макароны болоньезе|11|g1000
@6|sides
Цветная капуста с сыром|11|g700
@6|meat
Куриное филе с брокколи|12|g700
@6|hot
Голубцы с рисом и грибами|1.70|pc1
Запечённый батат с грибной начинкой|8|?
Запечённый батат с сыром, зеленью и яйцами|7|?
@6|snacks
Печёночный торт|12|g1000
@6|hot
Оладьи по-корейски|1.20|pc1
@6|pasta
Паста путанеска|9|g800
@6|hot
Баклажаны, запечённые с сыром|2.50|pc1
@6|sides
Тушёные кабачки с рисом и овощами|9|g700
@6|hot
Картофельный тарт с помидорами, сыром и зеленью|14|?
Зразы с капустой|1.50|pc1
Кабачковые оладьи|1.10|pc1
Шницель из баклажана|9|pc2
Артишок с картофелем и ветчиной|11|g600
Запечённая спаржа с грибами и чесноком|11|?
@7|bakery
Хачапури по-аджарски с сыром|6|pc1
Хычин|4|pc1|Сыр и картофель;Сыр и зелень
Осетинский пирог с сыром и картофелем|5|?
Хлеб с халлуми|5|?
Кальцоне|7|pc1
Пирожки духовые|1|?|Картошка;Капуста;Печень и картофель;Творог;Рис и зелень;Рис и яйцо
@7|pancakes
Блины с начинкой|*|pc1|Капуста=1.20;Шпинат и сыр=1.50;Банан и шоколад=1.20;Курага и сыр=1.20;Творог с изюмом=1;Курица и грибы=1.50;Грибы=1.20;Мясо=1.50;Яблоко=1;Абрикос=1;Вишня=1;Курица и сыр=1.50
Блины классические|10|g1000
@7|bakery
Косичка с сыром|6|?
Сосиска в тесте|1.50|pc1
Котлета в тесте|2.50|pc1
Эчпочмак|3.50|pc1||С говядиной.
Самса|3|pc1||С говядиной.
Кулебяка|14|?
Чебурек|3.50|pc1|Свинина;Говядина;Свинина, сыр и томат
Беляш|3|pc1
@8|bakery
Курник|17|?
Сочники с творогом|1.30|pc1
Пирог со свежими баклажанами и сыром|11|?
Расстегай с мясом|1.60|pc1
Капустный пирог с яйцом|15|?
Лахмаджун|4|pc1
Киш с грибами|11|?
Фокачча|*|pc1|С травами=3;С помидорами=4
Пампушки с чесноком|0.90|pc1
Ватрушка|1.50|pc1
Луковый пирог|11|?
Плюшки|0.90|pc1
@8|pizza
Пицца с шампиньонами|8|?
Пицца с курицей и ананасами|11|?
Пицца с тунцом|11|?
Пицца пепперони|10|?
Пицца «Маргарита»|7|?
Пицца с беконом и грибами|10|?
@8|bakery
Кабачковый пирог с беконом|14|?
Творожный пирог|11|?
Яворовский пирог|15|?||С гречкой и картофелем.
@8|hot
Драники|7|g500
@8|bakery
Пирог с капустой и грибами|15|?
@9|dumplings
Пельмени|*|?|Свинина=11;Свинина и говядина=12;Говядина=13.50
Вареники|*|g1000|Картофель с грибами=10;Картофель с луком=10;Творог=10;Мясо=11;Печень и грибы=9.50
@9|meat
Котлеты|*|?|Курица=13;Свинина/свинина (как в источнике)=12.50
Гречаники|13|g1000
@9|dumplings
Хинкали|13|g1000||С говядиной.
@9|meat
Тефтели|12|g1000
Голубцы|12|g1000
Долма|15|g1000
Фаршированные перцы|13|g1000
Фаршированные кабачки|13|g1000
Бефстроганов|15|g1000
Шницель|*|?|Курица=14@g1000;Свинина=13@?
Бешбармак|14|l1|Говядина;Баранина
Холодец|*|?|Свинина=12@l1;Курица=14@?
Кюфта|13|g1000
Жаркое по-деревенски|13|g1000
@10|meat
Мясо по-тайски|13|g1000
Плов узбекский|12|g1000
Фрикасе из кролика|14.50|g1000
Утка запечённая|17|g1000
Гусь запечённый|20|g1000
Цыплёнок табака|13.50|g1000
Кубе|15|g1000||Шарики из булгура с говядиной.
Картофельные зразы с мясом|2|pc1||С мясной начинкой.
Рис с куриными ножками в духовке|10|g1000
Курица в кисло-сладком соусе|8|g500
Чашушули|15|g1000
Гречка по-купечески|12|g1000
Мясо по-французски|13|g1000
Классический чахохбили|13.50|g1000
Гуляш|11|g1000
Тушёная говядина с кабачками|16|g1000
Чанахи с бараниной|16|g1000
@11|salads
Винегрет|9|g1000
Оливье|10|?
Шуба|10|?
Крабовый салат|10|?
Грибная поляна|11|?
Подсолнух|11|?
Салат с фасолью и болгарским перцем|9|?
Салат Маричка|11|?
Салат Мимоза|11|?
Салат Гнездо глухаря|11|?
Салат Гранатовый браслет|11|?
Салат Изумруд|11|?
Салат Снежная королева|11|?
Салат с курицей и ананасами|11|?
Салат Граф|11|?
Салат с кальмарами|13|?
Салат Министерский|12|?
Салат Табуле|7|?
Салат Тбилиси|12|?
Салат День и Ночь|10|?||С печенью.
Салат Цезарь|11|?
Салат греческий|13|g1000
Салат с тёплыми баклажанами|11|?
Салат с грушей, хамоном и сыром|13|?
Салат с тунцом|9|?
Салат с авокадо и курицей|12|?
@12|salads
Салат с курицей, черносливом и грибами|11|?
Салат с фасолью и копчёной колбаской|10|?
Салат с зелёным горошком и куриными сердечками|9|?
Салат со свёклой и чесноком|5|?
Тёплый салат с курицей и болгарским перцем|11|?
Салат с пекинской капустой и сыром|9|?
Салат с гранатом и говядиной|12|?
Тёплый салат с халлуми и апельсинами|11|?
Салат с яблоком и курицей|11|?
Салат с печенью, морковью и свёклой|9|?
Салат Красное море|10|?
Салат с тунцом и авокадо|12|?
Салат с курицей, болгарским перцем, моцареллой и мандариновой заправкой|14|?
Салат с рукколой, свёклой и козьим сыром|13|?
Салат с курицей и морковью по-корейски|14|?
Салат с рукколой, помидорами и креветками|15|?
Салат Тиффани|14|?
Салат с рукколой, хурмой и грецким орехом|13|?
@13|snacks
Баклажановые лодочки с овощами и фаршем|2.50|pc1
Рулетики из баклажанов|0.90|pc1
Рулетики из баклажанов по-грузински|1|pc1
Бутерброды|0.80|pc1|Колбаса и помидор;Шпроты и огурец
Горячие бутерброды|1.80|pc1
Печёночные оладьи|11|g1000
Картошка в беконе|1.50|pc1
Фаршированные грибы с сыром|12|g1000
Помидоры, фаршированные овощами и сыром|2|pc1
Луковые кольца|5|serv1
Рулетики из кабачков со сливочным сыром|0.60|pc1
Рафаэлло|0.40|pc1
Канапе с колбасой и сыром|0.90|pc1
Гренки с тунцом|1.20|pc1
Закуска из лаваша|0.80|pc1
Фаршированные бублики|1.30|pc1
Закуска к шашлыку|6|?
Сырные крокеты|0.80|pc1
@14|snacks
Кростини с томатом и моцареллой|0.80|pc1
Классический хумус|6|?
Форшмак|8|?
Запечённые овощи с сыром фета|13|?
@14|desserts
Сырники с шоколадом|1.30|pc1
Сырники с курагой|1.20|pc1
Творожная запеканка|11|g1000
Банановый пирог|11|?
Брауни|10|?
Штоллен|15|?
Цитрусовый кекс|11.50|?|Лимонный;Апельсиновый;Мандариновый;Грейпфрутовый
Штрудель с яблоком|12|?
Медовик|25|g1000
Наполеон|25|g1000
Синнабоны|13|g1000
Пахлава|2|pc1
Сырники|0.90|pc1
Оладьи с бананом|0.90|pc1
Шарлотка|11|?
@15|desserts
Меренговый рулет|24|?|Клубника;Черника;Ежевика;Малина
Вишнёвый пирог|15|?
Тирамису|14|?
Манник|12|?
Бельгийские вафли|1.50|pc1
Запеканка с бананом и творогом|15|?
Королевская ватрушка|13|?
Сахарные ушки|5|g500
Маамуль|1|pc1||Печенье с финиками.
Клубничное тирамису|15|?||В сезон клубники.
Печенье Баунти|0.50|pc1
Творожные булочки с джемом|0.80|pc1
Маковый рулет|15|?
Басбуса|2.50|pc1||Манник с кокосом.
Тыквенный кекс (штучный)|2|pc1
Вафельные трубочки со сгущёнкой|1.60|pc1
Сладкая колбаса|4.50|pc1
Лимонные пирожные|2|pc1
Пирог Зебра|11|?
Банановое парфе|2|pc1
@16|desserts
Панфорте|16|?
Клафути с яблоками и корицей|11|?
Сырники с морковью и грушей|1.20|pc1
Морковная запеканка с изюмом|11|?
Тыквенный кекс|11|?
Тыквенный пирог с орехами|14|?
Шоколадно-банановый кекс|12|?
Галета с ягодами|13|?
Пирог с ореховой начинкой и корицей|13|?
Апельсиновый маффин|2|pc1
Кекс с изюмом|11|?
Яблочные вафли|2|pc1
Морковный кекс с финиками и орехами|14|?
Медовый кекс с грецкими орехами|12|?
Манник с малиной|13|?
Пряный кекс с черносливом|12|?
Апельсиновый кекс с курагой|12|?
Яблочные оладьи|0.90|pc1
Грушевая шарлотка|11|?
Пирог с инжиром|12|?
Мандариновый пирог|13|?
Ленивый медовик с вишней|27|g1000
Пирог со сливой|12|?
Лимонный тарт|15|?
@17|kids
Наггетсы|5|serv1
Рисовая каша|8|l1
Мини-пицца|5|?
Сосиска в тесте|1.50|pc1
Рыбные палочки|0.50|pc1
Бургеры|4.50|pc1
Каша из тыквы|9|l1
Молочный суп с вермишелью|8|l1
'''

CATNAMES={'soups':'Супы','sides':'Гарниры и овощи','hot':'Горячие блюда','pasta':'Паста и лазанья','fish':'Рыба','bakery':'Выпечка','pancakes':'Блины','pizza':'Пицца','dumplings':'Пельмени, вареники и хинкали','meat':'Мясо и птица','salads':'Салаты','snacks':'Закуски','desserts':'Десерты и торты','kids':'Детское меню'}

# Keep the original identity and editorial references when renaming a dish.
SOURCE_NAMES={}
# Keep the previous brine option's identity when adding other soup bases.
VARIANT_ID_SUFFIXES={'Окрошка':{'На рассоле':'_v1','На квасе':'_v2','На кефире':'_v3'}}

def portion(code):
    if code=='?': return None
    unit='g' if code.startswith('g') else 'ml' if code.startswith('l') else 'piece' if code.startswith('pc') else 'serving'
    n=re.sub(r'^[a-z]+','',code)
    low,*high=n.split('-'); low=int(low); hi=int(high[0]) if high else low
    if unit=='ml': low*=1000; hi*=1000
    return {'min':low,'max':hi,'unit':unit}

def money(s):
    from decimal import Decimal
    return int(Decimal(s)*100)

products=[]
for line in DATA.strip().splitlines():
    if line.startswith('@'):
        pg,cat=line[1:].split('|'); pg=int(pg); continue
    cols=line.split('|'); name,price,code=cols[:3]
    choices=cols[3] if len(cols)>3 else ''
    desc=cols[4] if len(cols)>4 else None
    if name=='Сосиска в тесте' and pg==17:
        p=next(p for p in products if p['name']==name)
        p['category_ids'].append(cat); p['source_pages'].append(pg); continue
    source_name=SOURCE_NAMES.get(name,name)
    pid='prd_'+hashlib.sha256((str(pg)+':'+source_name).encode()).hexdigest()[:12]
    variants=[]
    if choices:
        for i,c in enumerate(choices.split(';'),1):
            label,sep,vprice=c.partition('=')
            pricecode=vprice if sep else price
            val,override,overridecode=pricecode.partition('@')
            suffix=VARIANT_ID_SUFFIXES.get(source_name,{}).get(label,'_v'+str(i))
            variants.append({'id':pid+suffix,'name':label,'price_minor':money(val),'portion':portion(overridecode if override else code)})
    else:
        variants=[{'id':pid+'_v1','name':'Порция','price_minor':money(price),'portion':portion(code)}]
    issues=[]
    if any(v['portion'] is None for v in variants): issues.append('portion_missing')
    if any(v['portion'] and v['portion']['unit']=='serving' for v in variants): issues.append('portion_weight_missing')
    if name=='Котлеты': issues.append('ambiguous_meat_variant')
    if name=='Бешбармак': issues.append('unusual_volume_unit')
    if name in ['Тыквенный кекс','Тыквенный кекс (штучный)']: issues.append('possible_same_product_different_pack')
    if name=='Клубничное тирамису': issues.append('seasonal_availability_unconfirmed')
    products.append({'id':pid,'name':name,'description':desc,'category_ids':[cat], 'source_pages':[pg], 'variants':variants,'selection':{'mode':'single','required':True},'ingredients':None,'allergens':None,'dietary_tags':None,'image_url':None,'availability':None,'publication_status':'draft','review_flags':issues})

    if source_name!=name: products[-1]['source_name']=source_name

pages=[]
source=(ROOT/'source/menu.txt').read_text(encoding='utf-8')
for match in re.finditer(r'--- PAGE (\d+) ---\n(.*?)(?=\n--- PAGE |\Z)',source,re.S):
    pages.append({'page':int(match[1]),'text':match[2].strip()})
menu={'schema_version':'1.0.0','language':'ru','currency':'EUR','price_unit':'minor','source':{'filename':'menu_3.pdf','sha256':hashlib.sha256((ROOT/'source/menu_3.pdf').read_bytes()).hexdigest(),'page_count':17,'menu_effective_date':None,'transcribed_on':'2026-11-30','original_pages':pages},'merchant':{'name':None,'instagram_handle':'infood0501','phone':None},'categories':[{'id':k,'name':v,'sort_order':i} for i,(k,v) in enumerate(CATNAMES.items(),1)],'products':products,'service':{'delivery_zones':[{'city':c,'fee_minor':f,'source_pages':[1]} for c,f in [('Никосия',400),('Ларнака',400),('Лимассол',500),('Пафос',500)]],'summer_delivery':{'after_local_time':'18:00','date_range':None,'source_pages':[2]},'winter_delivery_note':'Время можно согласовать.','timezone':None,'payment_methods':['cash_on_receipt','card_transfer_on_receipt'],'payment_note':'Наличными или на карту после / во время получения. Онлайн-эквайринг не указан.','order_channels':['instagram','facebook','whatsapp'],'minimum_order_minor':None,'preparation_time_minutes':None,'delivery_duration_minutes':None,'holiday_preorders':True,'custom_dishes_on_request':True,'custom_pancake_fillings_on_request':True,'semifinished_products_note':'В заголовке мясных блюд указано наличие полуфабрикатов; применимость к отдельным блюдам и цены не определены.','source_pages':[1,2,7,9]},'editorial_notes':['Категории перераспределены для навигации приложения; исходная группировка доступна в original_pages.','Нормализованы пробелы, пунктуация и очевидные орфографические ошибки; цены сохранены.','Начинки оформлены как обязательный выбор одного варианта; цена варианта — полная цена, а не доплата.','Для единиц и объёма не применялось наследование от соседних строк или вариантов.','Одинаковая сосиска в тесте со страниц 7 и 17 объединена в одну карточку с двумя категориями.','Две позиции тыквенного кекса сохранены раздельно до подтверждения фасовки.','Пирожки с начинками не получили штучную единицу автоматически: она не указана в источнике. Блинам с начинкой единица 1 шт. указана владельцем.','Наличие, рецептуры, аллергены, фото и актуальность цен требуют подтверждения владельца.']}
OUT.mkdir(parents=True,exist_ok=True)
from menu_allergens import enrich, write_research
from menu_icons import build_icon_preview
build_icon_preview(OUT,CATNAMES)
for category in menu['categories']:category['icon_svg']='icons/'+category['id']+'.svg'
enrich(menu)
from menu_descriptions import add_descriptions
add_descriptions(menu)
from menu_ingredients import add_ingredients
add_ingredients(menu, OUT)
photo_manifest = ROOT/'source/dish_photos.json'
if photo_manifest.exists():
    photos = json.loads(photo_manifest.read_text(encoding='utf-8'))['photos']
    for product in products:
        photo = photos.get(product['id'])
        if photo:
            assert photo['license'] in ['CC0', 'Public domain'], photo['license']
            for key in ['image_url', 'image_small_url']:
                assert (OUT/photo[key]).is_file(), photo[key]
                product[key] = photo[key]
            product['image_alt'] = product['name'] + ' — пример подачи'
            product['image_width'] = photo['image_width']
            product['image_small_width'] = photo['image_small_width']
local_photo_manifest = ROOT/'source/local_dish_photos.json'
if local_photo_manifest.exists():
    local_photo_data = json.loads(local_photo_manifest.read_text(encoding='utf-8'))
    local_photos = local_photo_data['photos']
    for product in products:
        photo = local_photo_data.get('default_photo') or local_photos.get(product['id'])
        if photo:
            for key in ['image_url', 'image_small_url']:
                assert (OUT/photo[key]).is_file(), photo[key]
                product[key] = photo[key]
            product['image_width'] = photo['image_width']
            product['image_small_width'] = photo['image_small_width']
            product['image_alt'] = photo.get('image_alt', product['name'] + ' — пример подачи')
write_research(OUT,menu)
(OUT/'menu.json').write_text(json.dumps(menu,ensure_ascii=False,indent=2),encoding='utf-8')

stats={'products':len(products),'variants':sum(len(p['variants']) for p in products),'categories':len(CATNAMES),'products_with_portion_missing':sum('portion_missing' in p['review_flags'] for p in products),'products_with_unweighed_serving':sum('portion_weight_missing' in p['review_flags'] for p in products),'products_with_specific_review_flags':sum(any(f not in ['portion_missing','portion_weight_missing'] for f in p['review_flags']) for p in products)}

checklist_text='\n'.join(textwrap.fill(item,width=88,initial_indent=f'{index}. ',subsequent_indent='   ') for index,item in enumerate(INFORMATION['questions']['items'],1))
delivery_text='\n\n'.join(INFORMATION['delivery']['paragraphs'])
research_date='.'.join(reversed(INFORMATION['allergens']['updated_on'].split('-')))

report=f'''КАТАЛОГ ДОСТАВКИ — ПОДГОТОВКА К ИМПОРТУ
Источник: menu_3.pdf, 17 страниц. Дата подготовки: 30.11.2026.
Дата действия исходного меню неизвестна; цены перенесены, но не подтверждены на сегодня.

РЕЗУЛЬТАТ
{stats['products']} карточек; {stats['variants']} вариантов покупки; {stats['categories']} категорий.
{stats['products_with_portion_missing']} карточек имеют хотя бы один вариант без указанной фасовки.
Ещё {stats['products_with_unweighed_serving']} карточки продаются за порцию без веса.
Все карточки имеют статус draft. Это подготовленные данные, а не опубликованное меню.

ФАЙЛЫ
menu.json — основной импортируемый каталог, UTF-8.
index.html в корне проекта / архива — единственная HTML-точка входа приложения.
assets/ в корне — исходники React, компонентов shadcn/ui, TypeScript и CSS.
Скрипт подготовки данных не перезаписывает index.html, React, CSS, JavaScript и SVG.
menu.json в output/menu_delivery/ — источник данных интерфейса.
Для просмотра нужны Node.js 22.12+ и npm: npm ci, затем npm run dev.
Откройте http://127.0.0.1:8080/ из корня проекта или распакованного архива.
ZIP содержит исходники. Для публикации выполните npm run build и используйте dist/.
review.json — список пропусков и неоднозначностей с ID карточек и страницами.
README.txt — эта инструкция и анализ.

МОДЕЛЬ ИНТЕГРАЦИИ
products — блюда; variants — продаваемые позиции внутри блюда.
Покупатель выбирает ровно один вариант, затем количество упаковок.
price_minor — полная цена в евроцентах (950 = 9,50 EUR); никогда не доплата.
Не складывайте цены блюда и варианта. Базовой цены блюда нет.
Для диапазона веса хранится min/max: 800–850 г не заменено средним значением.
portion.unit: g — граммы, ml — миллилитры, piece — штуки, serving — порция без веса.
portion=null означает неизвестную единицу продажи, а не 1 кг и не 1 штуку.
Цена при g1000 перенесена как цена указанного 1 кг; допустимость заказа дробного
веса и окончательный расчёт по фактическому весу требуют решения владельца.
selection задаёт выбор варианта; число упаковок задаётся в корзине приложения.
ID детерминированы по исходной странице и нормализованному имени. При дальнейших
редакциях сохраняйте выданные ID; изменение имени не должно создавать новый товар.
category_ids допускает несколько категорий для одного товара; это не дубликаты.
source_pages — страницы PDF для сверки, нумерация от 1.
source.original_pages содержит полный извлечённый текст для аудита, не для UI.
null — неизвестно. allergens=null не означает отсутствие аллергенов.
description — редакционное описание до 120 символов для каждой карточки.
description_origin=editorial; исходные описания из PDF сохранены в source_description.
Краткий текст не является полным рецептом. Не выводите из него состав и диетические отметки.
Название «Цитрусовый кекс» — редакционная группировка четырёх исходных вкусов.
На страницах 8, 13–17 некоторые цены без слова «евро»; EUR принят по контексту меню.

{INFORMATION['questions']['checklist_heading']}
{checklist_text}

{INFORMATION['delivery']['heading'].upper()}
{delivery_text}
Сбор за доставку начисляется один раз на заказ по выбранной зоне, отдельно от позиций.

РЕКОМЕНДУЕМЫЙ ЭКРАН КАРТОЧКИ
Название → фото → подтверждённое описание → вариант → фасовка → цена → количество.
До подтверждения обязательных данных не переводить draft в published.
В приложении фильтр «Детское меню» показывает общую сосиску в тесте с тем же ID.
Салаты Маричка, Мимоза, Гнездо глухаря, Гранатовый браслет, Изумруд разделены
на самостоятельные блюда, так как это разные салаты с общей ценой, а не добавки.

ПРОВЕРКА
Каталог проверен на уникальность ID, ссылки на категории, положительные цены,
корректность диапазонов и единиц порций, наличие ссылок на исходные страницы.
Все 16 страниц с блюдами включены. Полный текст PDF сохранён внутри menu.json.
'''
report+=f'\nОБНОВЛЕНИЕ {research_date}: АЛЛЕРГЕНЫ\nДобавлены предварительные оценки для каждой позиции и отображение в каталоге.\nПодробности: ALLERGENS.txt и allergen_research.json.\nПоле allergens остаётся null: кухня состав не подтвердила. Оценки в allergen_estimate.\nВсе оценки unconfirmed, complete=false; cross_contact=null.\nПустой список оценок не означает отсутствие аллергенов.\n'
(OUT/'README.txt').write_text(report,encoding='utf-8-sig')
global_missing=['ingredients','allergens','availability','merchant_name','confirmed_price_date']
if any(not product['image_url'] for product in products): global_missing.append('images')
(OUT/'review.json').write_text(json.dumps({'summary':stats,'global_missing':global_missing,'items':[{'product_id':p['id'],'name':p['name'],'source_pages':p['source_pages'],'flags':p['review_flags']} for p in products if p['review_flags']]},ensure_ascii=False,indent=2),encoding='utf-8')

# Structural validation independent of the viewer.
saved=json.loads((OUT/'menu.json').read_text(encoding='utf-8'))
assert len(saved['source']['original_pages'])==17
ids=[p['id'] for p in products]; assert len(ids)==len(set(ids))
vids=[v['id'] for p in products for v in p['variants']]; assert len(vids)==len(set(vids))
assert set(pg for p in products for pg in p['source_pages'])==set(range(2,18))
for p in products:
    assert set(p['category_ids'])<=set(CATNAMES)
    assert p['variants']
    for v in p['variants']:
        assert type(v['price_minor'])==int and v['price_minor']>0
        if v['portion']: assert 0<v['portion']['min']<=v['portion']['max'] and v['portion']['unit'] in ['g','ml','piece','serving']
assert next(p for p in products if p['name']=='Сосиска в тесте')['category_ids']==['bakery','kids']
assert [v['price_minor'] for p in products if p['name']=='Блины с начинкой' for v in p['variants']]==[120,150,120,120,100,150,120,150,100,100,100,150]
with zipfile.ZipFile(ROOT/'output/menu_delivery.zip','w',zipfile.ZIP_DEFLATED) as z:
    # Source archive: no compiled HTML copy, dependencies or temporary files.
    for name in ['index.html','package.json','package-lock.json','components.json','tsconfig.json','vite.config.ts','wrangler.jsonc','.dev.vars.example','README.md']:
        file=ROOT/name
        if file.is_file(): z.write(file,name)
    for folder in [ROOT/'assets',ROOT/'server',ROOT/'tests',ROOT/'scripts',ROOT/'source',OUT]:
        for f in folder.rglob('*'):
            if f.is_file() and '__pycache__' not in f.parts: z.write(f,f.relative_to(ROOT))
print(json.dumps(stats,ensure_ascii=False))
print('Products by source page:',dict(sorted(Counter(p['source_pages'][0] for p in products).items())))
