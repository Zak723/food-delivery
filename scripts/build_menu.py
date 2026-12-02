import json, re, html, hashlib, zipfile
from pathlib import Path
from collections import Counter

ROOT=Path(__file__).resolve().parents[1]
OUT=ROOT/'output/menu_delivery'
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
Окрошка|9|l1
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
Блины с начинкой|*|?|Капуста=1.20;Шпинат и сыр=1.50;Банан и шоколад=1.20;Курага и сыр=1.20;Творог с изюмом=1;Курица и грибы=1.50;Грибы=1.20;Мясо=1.50;Яблоко=1;Абрикос=1;Вишня=1;Курица и сыр=1.50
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
    pid='prd_'+hashlib.sha256((str(pg)+':'+name).encode()).hexdigest()[:12]
    variants=[]
    if choices:
        for i,c in enumerate(choices.split(';'),1):
            label,sep,vprice=c.partition('=')
            pricecode=vprice if sep else price
            val,override,overridecode=pricecode.partition('@')
            variants.append({'id':pid+'_v'+str(i),'name':label,'price_minor':money(val),'portion':portion(overridecode if override else code)})
    else:
        variants=[{'id':pid+'_v1','name':'Стандарт','price_minor':money(price),'portion':portion(code)}]
    issues=[]
    if any(v['portion'] is None for v in variants): issues.append('portion_missing')
    if any(v['portion'] and v['portion']['unit']=='serving' for v in variants): issues.append('portion_weight_missing')
    if name=='Котлеты': issues.append('ambiguous_meat_variant')
    if name=='Бешбармак': issues.append('unusual_volume_unit')
    if name in ['Тыквенный кекс','Тыквенный кекс (штучный)']: issues.append('possible_same_product_different_pack')
    if name=='Клубничное тирамису': issues.append('seasonal_availability_unconfirmed')
    products.append({'id':pid,'name':name,'description':desc,'category_ids':[cat], 'source_pages':[pg], 'variants':variants,'selection':{'mode':'single','required':True},'ingredients':None,'allergens':None,'dietary_tags':None,'image_url':None,'availability':None,'publication_status':'draft','review_flags':issues})

pages=[]
source=(ROOT/'source/menu.txt').read_text(encoding='utf-8')
for match in re.finditer(r'--- PAGE (\d+) ---\n(.*?)(?=\n--- PAGE |\Z)',source,re.S):
    pages.append({'page':int(match[1]),'text':match[2].strip()})
menu={'schema_version':'1.0.0','language':'ru','currency':'EUR','price_unit':'minor','source':{'filename':'menu_3.pdf','sha256':hashlib.sha256((ROOT/'source/menu_3.pdf').read_bytes()).hexdigest(),'page_count':17,'menu_effective_date':None,'transcribed_on':'2026-11-30','original_pages':pages},'merchant':{'name':None,'instagram_handle':'infood0501','phone':None},'categories':[{'id':k,'name':v,'sort_order':i} for i,(k,v) in enumerate(CATNAMES.items(),1)],'products':products,'service':{'delivery_zones':[{'city':c,'fee_minor':f,'source_pages':[1]} for c,f in [('Никосия',400),('Ларнака',400),('Лимассол',500),('Пафос',500)]],'summer_delivery':{'after_local_time':'18:00','date_range':None,'source_pages':[2]},'winter_delivery_note':'Время можно согласовать.','timezone':None,'payment_methods':['cash_on_receipt','card_transfer_on_receipt'],'payment_note':'Наличными или на карту после / во время получения. Онлайн-эквайринг не указан.','order_channels':['instagram','facebook','whatsapp'],'minimum_order_minor':None,'preparation_time_minutes':None,'delivery_duration_minutes':None,'holiday_preorders':True,'custom_dishes_on_request':True,'custom_pancake_fillings_on_request':True,'semifinished_products_note':'В заголовке мясных блюд указано наличие полуфабрикатов; применимость к отдельным блюдам и цены не определены.','source_pages':[1,2,7,9]},'editorial_notes':['Категории перераспределены для навигации приложения; исходная группировка доступна в original_pages.','Нормализованы пробелы, пунктуация и очевидные орфографические ошибки; цены сохранены.','Начинки оформлены как обязательный выбор одного варианта; цена варианта — полная цена, а не доплата.','Для единиц и объёма не применялось наследование от соседних строк или вариантов.','Одинаковая сосиска в тесте со страниц 7 и 17 объединена в одну карточку с двумя категориями.','Две позиции тыквенного кекса сохранены раздельно до подтверждения фасовки.','Пирожки и блины с начинками не получили штучную единицу автоматически: она не указана в источнике.','Наличие, рецептуры, аллергены, фото и актуальность цен требуют подтверждения владельца.']}
OUT.mkdir(parents=True,exist_ok=True)
from menu_allergens import enrich, card_html, variant_html, write_research, DISCLAIMER, SOURCES
from menu_icons import category_html, write_icons
write_icons(OUT,CATNAMES)
for category in menu['categories']:category['icon_svg']='icons/'+category['id']+'.svg'
enrich(menu)
from menu_descriptions import add_descriptions
add_descriptions(menu)
write_research(OUT,menu)
(OUT/'menu.json').write_text(json.dumps(menu,ensure_ascii=False,indent=2),encoding='utf-8')

def fmtport(p):
    if not p:return 'Вес / объём / количество не указаны'
    if p['unit']=='serving':return '1 порция · вес не указан'
    if p['unit']=='ml' and p['min']==p['max']==1000:return '1 л'
    if p['unit']=='g' and p['min']==p['max']==1000:return '1 кг'
    a=str(p['min']) if p['min']==p['max'] else f"{p['min']}–{p['max']}"
    return a+' '+{'g':'г','ml':'мл','piece':'шт.','serving':'порция'}[p['unit']]

flags={'portion_missing':'Не указан вес / объём / количество','portion_weight_missing':'Указана порция, но нет веса','ambiguous_meat_variant':'Уточнить «свинина/свинина»','unusual_volume_unit':'В источнике указан 1 литр: подтвердить','possible_same_product_different_pack':'Уточнить фасовку двух тыквенных кексов','seasonal_availability_unconfirmed':'Проверить сезонную доступность'}
stats={'products':len(products),'variants':sum(len(p['variants']) for p in products),'categories':len(CATNAMES),'products_with_portion_missing':sum('portion_missing' in p['review_flags'] for p in products),'products_with_unweighed_serving':sum('portion_weight_missing' in p['review_flags'] for p in products),'products_with_specific_review_flags':sum(any(f not in ['portion_missing','portion_weight_missing'] for f in p['review_flags']) for p in products)}

cards=[]
for p in products:
    vs=''.join('<li class="variant-row"><span>'+html.escape(v['name'])+('<small class="portion-missing">' if v['portion'] is None or v['portion']['unit']=='serving' else '<small>')+fmtport(v['portion'])+'</small></span><div class="variant-price"><b>'+f"{v['price_minor']/100:.2f}".replace('.',',')+' €</b><span class="cart-badge" data-variant-id="'+v['id']+'" hidden></span></div>'+variant_html(v)+'</li>' for v in p['variants'])
    notes=''.join('<span class="flag">'+flags[f]+'</span>' for f in p['review_flags'] if f not in ['portion_missing','portion_weight_missing'])
    cats=''.join(category_html(c,CATNAMES[c]) for c in p['category_ids'])
    cards.append(f'<article data-product-id="{p["id"]}" data-cats="{" ".join(p["category_ids"])}"><div class="meta">{cats}</div><h2>{html.escape(p["name"])}</h2><p class="dish-description">'+html.escape(p['description'])+f'</p><ul>{vs}</ul><div class="flags">{notes}</div></article>')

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
catalog.html — автономный каталог с поиском, фильтром категории и проблемных карточек.
review.json — список пропусков и неоднозначностей с ID карточек и страницами.
README.txt — эта инструкция и анализ.

МОДЕЛЬ ИНТЕГРАЦИИ
products — блюда; variants — продаваемые SKU внутри блюда.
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

ЧТО ИСПРАВИТЬ ПЕРЕД ПРОДАЖАМИ
1. Подтвердить вес/объём/число штук каждой позиции с portion=null. Нельзя переносить
   1 кг от первого салата на все салаты; вес большинства салатов не указан.
2. Котлеты (стр. 9): «курица — 13; свинина/свинина — 12,50». Повтор сохранён
   буквально. Не заменять догадкой на смесь свинины и говядины.
3. Шницель: 1 кг явно указан только для курицы; для свинины фасовка неизвестна.
   Холодец: 1 л явно указан только для свинины; для курицы объём неизвестен.
   Пельмени: фасовка отсутствует у всех трёх вариантов.
4. Бешбармак: в PDF 1 литр. Не исправлялся на килограмм автоматически.
5. Тыквенный кекс: 2 EUR/шт. (стр. 15) и 11 EUR без фасовки (стр. 16).
   Сохранены две карточки, требуется подтвердить разную упаковку или ошибку.
6. Уточнить рецептуры, полный состав, аллергены и перекрёстный контакт для всех блюд.
   Уточнить содержимое Рафаэлло, горячих бутербродов, закуски из лаваша и других
   позиций, название которых не раскрывает состав.
7. Получить актуальные цены, наличие, фотографии, имя продавца и контакты.
   Instagram infood0501 указан в источнике; телефонов и ссылок Facebook/WhatsApp нет.
8. Для полуфабрикатов определить отдельные SKU, состояние (готовое/замороженное),
   фасовку и цену. Сам заголовок раздела не доказывает наличие каждого блюда замороженным.
9. Установить минимальную сумму, срок предзаказа, время приготовления, график,
   срок доставки, границы зон, часовой пояс и правила оплаты/упаковки.
10. Летом доставка после 18:00, зимой время согласуется. Даты сезонов, дни недели
    и точные интервалы неизвестны, автоматический календарь не создан.
11. Клубничное тирамису доступно в сезон клубники; даты сезона неизвестны.
12. Произвольные блюда, начинки блинов и праздничные заказы оформлять как запрос
    с последующим согласованием цены; неопределённых SKU с нулевой ценой нет.

ДОСТАВКА И ОПЛАТА ИЗ ИСТОЧНИКА
Никосия 4 EUR; Ларнака 4 EUR; Лимассол 5 EUR; Пафос 5 EUR.
Сбор за доставку начисляется один раз на заказ по выбранной зоне, отдельно от SKU.
Наличные или перевод на карту при/после получения. Наличие эквайринга не заявлено.
Каналы заказа: Instagram, Facebook, WhatsApp. Праздничные предзаказы принимаются.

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
report+='\nОБНОВЛЕНИЕ 01.12.2026: АЛЛЕРГЕНЫ\nДобавлены предварительные оценки для каждого SKU и отображение в каталоге.\nПодробности: ALLERGENS.txt и allergen_research.json.\nПоле allergens остаётся null: кухня состав не подтвердила. Оценки в allergen_estimate.\nВсе оценки unconfirmed, complete=false; cross_contact=null.\nПустой список оценок не означает отсутствие аллергенов.\n'
(OUT/'README.txt').write_text(report,encoding='utf-8-sig')
(OUT/'review.json').write_text(json.dumps({'summary':stats,'global_missing':['ingredients','allergens','availability','images','merchant_name','confirmed_price_date'],'items':[{'product_id':p['id'],'name':p['name'],'source_pages':p['source_pages'],'flags':p['review_flags']} for p in products if p['review_flags']]},ensure_ascii=False,indent=2),encoding='utf-8')

page='''<!doctype html><html lang="ru"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>Меню доставки — каталог для проверки</title><style>
*{box-sizing:border-box}body{margin:0;background:#f3f5f3;color:#1e302c;font:16px/1.5 system-ui,sans-serif}header{padding:40px max(20px,calc((100vw - 1280px)/2));background:#123e36;color:white}h1{font-size:clamp(26px,4vw,42px);margin:0 0 12px}header p{max-width:850px;color:#daebe4}main{max-width:1320px;margin:auto;padding:24px 20px}.bar{display:flex;flex-wrap:wrap;gap:12px;margin-bottom:12px}input[type=search],select{font:inherit;padding:12px;border:1px solid #9baea7;border-radius:8px;background:white;max-width:100%}input[type=search]{flex:1;min-width:220px}label{display:flex;align-items:center;gap:8px}.grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,340px),1fr));gap:18px}article{background:white;border:1px solid #dde5e0;border-radius:12px;padding:22px}article[hidden]{display:none}h2{font-size:20px;line-height:1.3;margin:10px 0 16px}.meta,small,code{font-size:12px;color:#50655d}ul{padding:0;list-style:none}li{display:flex;justify-content:space-between;gap:16px;padding:8px 0;border-top:1px solid #eef1ee}small{display:block}b{white-space:nowrap}.flag{display:block;color:#78450e;background:#fff2db;padding:6px 10px;border-radius:5px;font-size:13px;margin:6px 0}.flags{margin:14px 0}details{background:#e4ece6;padding:16px;border-radius:8px;margin:20px 0}summary{cursor:pointer;font-weight:600}#count{color:#50655d;margin:14px 0}.pill{display:inline-block;border:1px solid #71968b;border-radius:20px;padding:4px 12px}a{color:inherit} @media print{.bar{display:none}header{padding:20px;background:white;color:black}.grid{display:block}article{break-inside:avoid;margin:10px 0}header p{color:black}}
</style><header><span class="pill">Черновик · источник: 17 страниц PDF</span><h1>Меню для службы доставки</h1><p>__STATS__</p><p>Цены перенесены из исходника. Дата их действия неизвестна. Фасовка, состав, аллергены и наличие требуют подтверждения. Каталог предназначен для подготовки импорта.</p></header><main><details><summary>Условия доставки и вопросы перед публикацией</summary><p>Никосия и Ларнака — 4 €. Лимассол и Пафос — 5 €. Летом после 18:00; зимой время согласуется. Наличные или перевод на карту при / после получения.</p><p>Котлеты: в PDF «свинина/свинина». Бешбармак: 1 литр. Два тыквенных кекса: 2 €/шт. и 11 € без фасовки. Полуфабрикаты и произвольные начинки требуют согласования. Подробности в README.txt и review.json.</p><p>Фото и полные рецептуры отсутствуют. Пустое описание не означает отсутствие ингредиентов или аллергенов.</p></details><div class="bar"><input id="q" type="search" aria-label="Поиск блюда" placeholder="Найти блюдо или начинку"><select id="cat" aria-label="Категория"><option value="">Все категории</option>__OPTIONS__</select><label><input id="issues" type="checkbox">С вопросами к данным</label></div><div id="count" aria-live="polite"></div><div class="grid">__CARDS__</div><p id="empty" hidden>По запросу ничего не найдено.</p></main><script>
const q=document.querySelector('#q'),c=document.querySelector('#cat'),f=document.querySelector('#issues'),cards=[...document.querySelectorAll('article')];function run(){let n=0;for(const a of cards){const show=a.textContent.toLocaleLowerCase('ru').replaceAll('ё','е').includes(q.value.toLocaleLowerCase('ru').replaceAll('ё','е'))&&(!c.value||a.dataset.cats.split(' ').includes(c.value))&&(!f.checked||a.querySelector('.flag'));a.hidden=!show;if(show)n++}document.querySelector('#count').textContent='Показано карточек: '+n+' / '+cards.length;document.querySelector('#empty').hidden=n>0}for(const el of [q,c,f])el.addEventListener('input',run);run();</script></html>'''
page=page.replace('__STATS__',f"{stats['products']} блюд · {stats['variants']} вариантов покупки · {stats['categories']} категорий").replace('__OPTIONS__',''.join(f'<option value="{k}">{v}</option>' for k,v in CATNAMES.items())).replace('__CARDS__',''.join(cards))
page=page.replace('</style>','label,summary{min-height:44px}summary{padding-block:8px}li>span{min-width:0;overflow-wrap:anywhere}input:focus-visible,select:focus-visible,summary:focus-visible{outline:3px solid #b0731b;outline-offset:3px}</style>')
allergen_css='''
.allergen-panel{border-top:1px solid #d5e0dc;padding-top:14px;margin-top:12px}.allergen-panel h3{font-size:15px;line-height:1.4;margin:0 0 10px;color:#744512}.allergen-label{font-size:13px;margin:12px 0 6px}.allergen-chips{display:flex;flex-wrap:wrap;gap:6px}.allergen-chip{display:inline-block;background:#e8f0eb;border:1px solid #b1c6b8;color:#234b3a;border-radius:20px;padding:4px 9px;font-size:12px;white-space:nowrap}.allergen-help{font-size:12px;color:#50655d;margin:12px 0}.allergen-details{padding:10px;margin:12px 0 0;background:#f4f6f3}.allergen-details summary{font-size:13px}.allergen-details p{font-size:13px}.allergen-details a{overflow-wrap:anywhere}.allergen-details h4{font-size:14px}.variant-allergens{margin-top:5px;color:#744512;line-height:1.45}.allergen-notice{background:#fff2db;border:1px solid #cfb17d;padding:18px;border-radius:10px;margin-bottom:20px}.allergen-notice p{margin:6px 0;font-size:14px}.research-sources{margin-top:28px}.research-sources li{display:block;font-size:14px}.research-sources a{overflow-wrap:anywhere}
'''
page=page.replace('</style>',allergen_css+'</style>')
notice='<aside class="allergen-notice"><strong>Аллергены: предварительная оценка по меню и типичным рецептам</strong><p>'+DISCLAIMER+'</p><p>В попапах блюд указан список аллергенов по тексту меню и типичным рецептам. Все отметки требуют проверки кухни. Рыба, ракообразные и моллюски показаны отдельно.</p><p><a href="#research-sources">Источники и метод оценки</a> · Обновлено 01.12.2026</p></aside>'
page=page.replace('<main><details>','<main>'+notice+'<details>')
source_html='<details id="research-sources" class="research-sources"><summary>Источники и метод оценки аллергенов</summary><p>Внешние рецепты — примеры, а не рецептуры продавца. Для остальных позиций применены предположения по типу блюда и словам в меню; каждое блюдо не проверялось по отдельному внешнему рецепту. Перекрёстный контакт неизвестен. Сульфиты в обработанном сырье требуют проверки концентрации в готовом блюде. Другие продукты вне справочника 14 аллергенов тоже могут вызывать реакцию.</p><ul>'+''.join('<li><a href="'+s['url']+'" target="_blank" rel="noopener noreferrer">'+html.escape(s['title'])+'</a><small>'+html.escape(s['scope'])+'</small></li>' for s in SOURCES)+'</ul></details>'
page=page.replace('</main>',source_html+'</main>')
page=page.replace('</style>','.allergen-text{display:block;font-size:12px;line-height:1.5;font-weight:400;color:#767676;margin:6px 0 0}</style>')
page=page.replace('Фасовка, состав, аллергены и наличие','Фасовка, состав<span class="allergen-full-inline">, аллергены</span> и наличие')
page=page.replace('<p>Фото и полные рецептуры отсутствуют.','<p class="allergen-full">Фото и полные рецептуры отсутствуют.')
page=page.replace("a.querySelector('.flag')","a.querySelector('.flag,.portion-missing')")
page=page.replace('</style>','.portion-missing{color:#946024}.flags:empty{display:none}</style>')
page=page.replace('Пустое описание не означает отсутствие ингредиентов или аллергенов.','Краткое описание блюда не является полным составом.')
page=page.replace('</style>','.dish-description{font-size:13px;line-height:1.5;color:#50655d;margin:8px 0 16px}.grid>article .dish-description,.grid>article .allergen-text,.grid>article .meta{display:none}article h2{margin-bottom:0}</style>')
page=page.replace('</style>','.variant-row{display:grid;grid-template-columns:minmax(0,1fr) auto;column-gap:16px;row-gap:0;align-items:start}.variant-row>.allergen-text{grid-column:1 / -1;min-width:0;overflow-wrap:anywhere}</style>')
page=page.replace('</style>','.meta{display:flex;flex-wrap:wrap;gap:8px 14px;align-items:center}.category-label{display:inline-flex;align-items:center;gap:7px;min-width:0;max-width:100%}.category-label>span{min-width:0}.category-icon{width:22px;height:22px;flex:none;color:currentColor}</style>')
from menu_sheet import add_sheet
from menu_categories import add_categories
page=page.replace('</style>','.grid>article>ul{margin-bottom:0}.grid>article>h2{margin-top:0}</style>')
page=add_categories(page,products,cards,CATNAMES)
page=add_sheet(page,products,menu['service']['delivery_zones'])
(OUT/'catalog.html').write_text(page,encoding='utf-8')
(ROOT/'index.html').write_text(page,encoding='utf-8')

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
    for f in OUT.rglob('*'):
        if f.is_file(): z.write(f,f.relative_to(OUT))
print(json.dumps(stats,ensure_ascii=False))
print('Products by source page:',dict(sorted(Counter(p['source_pages'][0] for p in products).items())))
