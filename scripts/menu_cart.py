"""Editable cart and the address/payment step for the local menu prototype."""

CART_CSS='''
#order-sheet [hidden]{display:none}
#order-sheet .sheet-top:has(.cart-back[hidden]){display:none}
#order-sheet>.order-content{padding-top:24px}
.cart-back{position:absolute;left:16px;top:6px;min-height:44px;padding:8px 12px;border:0;border-radius:22px;background:#f0f4f1;color:#294D30;font:600 14px/1.5 system-ui;cursor:pointer}
.cart-back:focus-visible,.cart-stepper button:focus-visible,.cart-return:focus-visible{outline:3px solid #b0731b;outline-offset:2px}
.cart-item{display:grid;grid-template-columns:minmax(0,1fr) auto;gap:12px;padding:20px 0;border-top:1px solid #e4eae6}
.cart-item h3{margin:0;font-size:16px;line-height:1.4;overflow-wrap:anywhere}
.cart-item p{margin:6px 0 0;font-size:14px;color:#50655d;overflow-wrap:anywhere;white-space:pre-wrap}
.cart-item small{margin-top:5px}
.cart-item-right{display:flex;flex-direction:column;align-items:flex-end;justify-content:space-between;gap:14px}
.cart-line-price{font-size:16px;white-space:nowrap;font-variant-numeric:tabular-nums}
.cart-stepper{display:flex;align-items:center;justify-content:space-between;width:120px;min-height:44px;border-radius:24px;background:#f3f5f3}
.cart-stepper button{display:grid;place-items:center;width:44px;height:44px;flex:none;border:0;border-radius:50%;background:transparent;color:#294D30;font:400 23px/1 system-ui;cursor:pointer}
.cart-stepper button:hover{background:#e5ece7}
.cart-stepper output{min-width:24px;text-align:center;font-size:15px;font-weight:600;font-variant-numeric:tabular-nums}
.cart-summary{margin:18px 0 8px;padding:18px;border-radius:12px;background:#f3f5f3}
.cart-summary dl{margin:0}.cart-summary dl>div{display:flex;justify-content:space-between;gap:16px;padding:5px 0}.cart-summary dt{font-size:14px;color:#50655d}.cart-summary dd{margin:0;font-size:14px;font-weight:600;text-align:right;font-variant-numeric:tabular-nums}
.cart-summary .cart-cost{margin-top:8px;padding-top:12px;border-top:1px solid #d5e0da}.cart-summary .cart-cost dt,.cart-summary .cart-cost dd{color:#1e302c;font-size:16px;font-weight:600}
.cart-summary-note{font-size:12px;line-height:1.5;color:#50655d;margin:12px 0 0}
.cart-empty{padding:28px 0 36px;color:#50655d}.cart-empty h3{font-size:20px;color:#1e302c;margin:0 0 8px}.cart-empty p{font-size:14px;margin:0 0 20px}
.cart-return{min-height:44px;border:0;border-radius:24px;padding:10px 20px;background:#386641;color:white;font:600 15px/1.5 system-ui;cursor:pointer}
.checkout-intro{font-size:14px;color:#50655d;margin:8px 0 22px}
.checkout-form{margin:0}.checkout-form>label{display:block;min-height:0;font-size:14px;font-weight:600;margin:18px 0 8px}
.checkout-form>input,.checkout-form>select{display:block;width:100%;min-height:48px;padding:12px;border:1px solid #9baea7;border-radius:10px;background:white;color:#1e302c;font:400 16px/1.5 system-ui}
.checkout-form>input:focus-visible,.checkout-form>select:focus-visible{outline:3px solid #b0731b;outline-offset:2px}
.checkout-form>.checkout-section-title{font-size:20px;line-height:1.35;font-weight:600;margin:24px 0 12px}
.checkout-form>.checkout-section-title:first-child{margin-top:0}
.checkout-form>.checkout-wishes{display:block;width:100%;min-height:96px;padding:12px;border:1px solid #9baea7;border-radius:10px;background:white;color:#1e302c;font:400 16px/1.5 system-ui;resize:vertical}
.checkout-form>.checkout-wishes:focus-visible{outline:3px solid #b0731b;outline-offset:2px}
.address-delivery{display:flex;justify-content:space-between;align-items:center;gap:12px;margin:12px 0 0;font-size:14px;color:#50655d}
.address-delivery-price{font-weight:600;color:#294D30;white-space:nowrap}
.delivery-tariffs{font-size:12px;line-height:1.5;color:#50655d;margin:8px 0 0}
.checkout-form .delivery-date legend,.checkout-form .payment-options legend{font-size:20px;line-height:1.35}
.delivery-period{border:0;padding:0;margin:16px 0 0;min-width:0}
.delivery-period legend{font-size:14px;font-weight:600;padding:0;margin-bottom:10px}
.delivery-period .payment-choice{margin-bottom:8px}
.checkout-message{font-size:14px;line-height:1.5;color:#294D30;margin:18px 0 0;padding:14px;border:1px solid #c5d6b7;border-radius:10px;background:#f3f7ef}
.delivery-date{border:0;padding:0;margin:24px 0 0;min-width:0}.delivery-date legend{font-size:16px;font-weight:600;padding:0;margin-bottom:12px}
.delivery-days{display:grid;grid-template-columns:repeat(5,minmax(0,1fr));gap:8px}
.delivery-day{position:relative;display:flex;flex-direction:column;justify-content:center;align-items:center;gap:2px;min-height:84px;padding:8px 4px;border:1px solid #d5e0da;border-radius:10px;background:white;color:#50655d;cursor:pointer}
.delivery-day:has(input:checked){border-color:#386641;background:#f3f7ef;color:#294D30}
.delivery-day:has(input:focus-visible){outline:3px solid #b0731b;outline-offset:2px}
.delivery-day input{position:absolute;width:1px;height:1px;padding:0;margin:-1px;overflow:hidden;clip-path:inset(50%);white-space:nowrap}
.delivery-day-weekday,.delivery-day-month{font-size:12px;line-height:1.3}
.delivery-day-number{font-size:22px;line-height:1.3;font-weight:600;font-variant-numeric:tabular-nums}
.payment-options{border:0;padding:0;margin:24px 0 16px;min-width:0}.payment-options legend{font-size:16px;font-weight:600;padding:0;margin-bottom:12px}
.payment-choice{display:flex;justify-content:space-between;align-items:center;gap:16px;min-height:56px;padding:14px;border:1px solid #d5e0da;border-radius:10px;margin-bottom:10px;font-size:15px;cursor:pointer}
.payment-choice:has(input:checked){border-color:#386641;background:#f3f7ef}.payment-choice input{width:20px;height:20px;margin:0;accent-color:#386641;flex:none}.payment-choice input:focus-visible{outline:3px solid #b0731b;outline-offset:3px}
.checkout-footer{display:block}.checkout-footer .order-total{min-height:44px}.checkout-footer .sheet-add{width:100%}
@media(max-width:380px){.cart-item{gap:8px}.cart-item h3{font-size:15px}.cart-stepper{width:112px}.cart-summary{padding:14px}}
'''

CART_MARKUP='''
<dialog id="order-sheet" class="dish-sheet order-sheet" aria-labelledby="order-title">
  <div class="sheet-top"><button class="cart-back" type="button" hidden>← В корзину</button></div>
  <div class="sheet-body order-content" tabindex="0" aria-label="Корзина и доставка">
    <h2 id="order-title" tabindex="-1">Корзина</h2>
    <div class="cart-view">
      <div class="order-items"></div>
      <div class="cart-empty" hidden><h3>Корзина пуста</h3><p>Выберите что-нибудь вкусное из меню.</p><button type="button" class="cart-return">К меню</button></div>
      <div class="cart-summary">
        <dl><div><dt>Суммарный вес</dt><dd class="cart-weight">—</dd></div><div><dt>Суммарный объём</dt><dd class="cart-volume">—</dd></div><div class="cart-pieces-row" hidden><dt>Штучные блюда</dt><dd class="cart-pieces"></dd></div><div class="cart-cost"><dt>Стоимость блюд</dt><dd class="cart-subtotal"></dd></div></dl>
        <p class="cart-summary-note"></p>
      </div>
    </div>
    <div class="checkout-view" hidden>
      <p class="checkout-intro">Укажите адрес доставки и выберите, как вам удобнее оплатить заказ.</p>
      <form class="checkout-form" id="checkout-form">
        <label class="checkout-section-title" for="delivery-address">Куда доставить</label><input id="delivery-address" name="address" type="text" autocomplete="street-address" placeholder="Город, улица, дом, квартира" list="delivery-address-suggestions" aria-describedby="delivery-tariffs" required><datalist id="delivery-address-suggestions"></datalist>
        <div class="address-delivery"><span class="address-delivery-label">Стоимость доставки</span><strong class="address-delivery-price">—</strong></div><p class="delivery-tariffs" id="delivery-tariffs"></p>
        <label class="checkout-section-title" for="courier-instructions">Инструкции для курьера</label><input id="courier-instructions" name="courier-instructions" type="text" placeholder="Например, код домофона или как найти вход">
        <fieldset class="delivery-date"><legend>Когда доставить</legend><div class="delivery-days"></div></fieldset>
        <fieldset class="delivery-period"><legend>Время доставки</legend><label class="payment-choice"><span>Первая половина дня</span><input type="radio" name="delivery-period" value="first_half" required></label><label class="payment-choice"><span>Вторая половина дня</span><input type="radio" name="delivery-period" value="second_half" required></label></fieldset>
        <fieldset class="payment-options"><legend>Способ оплаты</legend><label class="payment-choice"><span>Револют</span><input type="radio" name="payment" value="revolut" required></label><label class="payment-choice"><span>Наличные курьеру</span><input type="radio" name="payment" value="cash" required></label></fieldset>
        <label class="checkout-section-title" for="checkout-wishes">Пожелания</label><textarea class="checkout-wishes" id="checkout-wishes" name="wishes" rows="3" placeholder="Например, позвоните перед доставкой"></textarea>
      </form>
      <p class="checkout-message" role="status" hidden></p>
      <div class="cart-summary"><dl><div><dt>Блюда</dt><dd class="checkout-subtotal"></dd></div><div><dt>Доставка</dt><dd class="checkout-delivery">Выберите город</dd></div><div class="cart-cost"><dt>Итого с доставкой</dt><dd class="checkout-total">—</dd></div></dl></div>
    </div>
  </div>
  <div class="sheet-footer cart-footer"><button type="button" class="sheet-add cart-continue"><span>Продолжить</span><span class="cart-continue-price"></span></button></div>
  <div class="sheet-footer checkout-footer" hidden><button type="submit" form="checkout-form" class="sheet-add checkout-submit"><span>Оформить заказ</span><span class="checkout-total">—</span></button></div>
</dialog>
'''

CART_SCRIPT='''
const deliveryZones=__DELIVERY_ZONES__;
const cartView=orderSheet.querySelector('.cart-view'),checkoutView=orderSheet.querySelector('.checkout-view'),cartFooter=orderSheet.querySelector('.cart-footer'),checkoutFooter=orderSheet.querySelector('.checkout-footer'),cartBack=orderSheet.querySelector('.cart-back'),orderTitle=orderSheet.querySelector('#order-title'),orderContent=orderSheet.querySelector('.order-content');
const deliveryAddress=orderSheet.querySelector('#delivery-address');let orderStep='cart';
const cityAliases={'Никосия':['nicosia','lefkosia'],'Ларнака':['larnaca','larnaka'],'Лимассол':['limassol','lemesos'],'Пафос':['paphos','pafos']};
for(const zone of deliveryZones){const option=document.createElement('option');option.value=zone.city+', ';orderSheet.querySelector('#delivery-address-suggestions').append(option)}
const tariffs=new Map();for(const zone of deliveryZones){if(!tariffs.has(zone.fee_minor))tariffs.set(zone.fee_minor,[]);tariffs.get(zone.fee_minor).push(zone.city)}
orderSheet.querySelector('.delivery-tariffs').textContent=[...tariffs].map(([fee,cities])=>cities.join(', ')+' — '+moneyLabel(fee)).join(' · ');
function addressWords(){return deliveryAddress.value.toLocaleLowerCase('ru').match(/[a-zа-яё]+/giu)||[]}
function zoneAliases(zone){return [zone.city.toLocaleLowerCase('ru'),...(cityAliases[zone.city]||[])]}
function resolveDeliveryZone(){const words=addressWords(),matches=deliveryZones.filter(zone=>zoneAliases(zone).some(alias=>words.includes(alias)));return matches.length===1?matches[0]:null}
function renderDeliveryDays(){
 const container=orderSheet.querySelector('.delivery-days'),previous=container.querySelector('input:checked')?.value;
 const parts=new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Nicosia',year:'numeric',month:'2-digit',day:'2-digit'}).formatToParts(new Date());
 const dateParts=Object.fromEntries(parts.map(part=>[part.type,part.value]));
 const weekdayFormat=new Intl.DateTimeFormat('ru-RU',{timeZone:'UTC',weekday:'short'}),monthFormat=new Intl.DateTimeFormat('ru-RU',{timeZone:'UTC',month:'short'}),fullFormat=new Intl.DateTimeFormat('ru-RU',{timeZone:'UTC',weekday:'long',year:'numeric',month:'long',day:'numeric'});
 container.replaceChildren();
 for(let offset=1;offset<=5;offset++){
   const day=new Date(Date.UTC(Number(dateParts.year),Number(dateParts.month)-1,Number(dateParts.day)+offset)),value=day.toISOString().slice(0,10);
   const label=document.createElement('label');label.className='delivery-day';
   const input=document.createElement('input');input.type='radio';input.name='delivery-date';input.value=value;input.required=true;input.checked=value===previous;input.setAttribute('aria-label',fullFormat.format(day));
   const weekday=document.createElement('span');weekday.className='delivery-day-weekday';weekday.textContent=weekdayFormat.format(day).replace(/\\./g,'');
   const number=document.createElement('span');number.className='delivery-day-number';number.textContent=day.getUTCDate();
   const month=document.createElement('span');month.className='delivery-day-month';month.textContent=monthFormat.format(day).replace(/\\./g,'');
   label.append(input,weekday,number,month);container.append(label);
 }
 if(!container.querySelector('input:checked'))container.querySelector('input').checked=true;
}
const shortNumber=value=>new Intl.NumberFormat('ru-RU',{maximumFractionDigits:3}).format(value);
function amountRange(min,max,unit){
 const large=(unit==='g'||unit==='ml')&&max>=1000,scale=large?1000:1;
 const label=unit==='g'?(large?'кг':'г'):unit==='ml'?(large?'л':'мл'):unit==='piece'?'шт.':'порция';
 return shortNumber(min/scale)+(min===max?'':'–'+shortNumber(max/scale))+' '+label;
}
function cartMeasures(){
 const sums={g:{min:0,max:0},ml:{min:0,max:0},piece:{min:0,max:0}};let incomplete=false;
 for(const item of menuBasket.values()){
   const portion=item.portion;
   if(!portion||portion.unit==='serving'){incomplete=true;continue}
   const sum=sums[portion.unit];if(sum){sum.min+=portion.min*item.quantity;sum.max+=portion.max*item.quantity}
   if(portion.unit==='piece')incomplete=true;
 }
 return {sums,incomplete};
}
function itemPortion(portion){return portion?amountRange(portion.min,portion.max,portion.unit):'Фасовка не указана'}
function renderCart(){
 const scroll=orderContent.scrollTop;orderItems.replaceChildren();
 for(const [key,item] of menuBasket){
   const row=document.createElement('div');row.className='cart-item';row.dataset.cartKey=key;
   const info=document.createElement('div'),title=document.createElement('h3');title.textContent=item.product_name;info.append(title);
   if(item.variant_name!=='Стандарт'){const variant=document.createElement('p');variant.textContent=item.variant_name;info.append(variant)}
   const unitPrice=document.createElement('small');unitPrice.textContent=moneyLabel(item.price_minor)+' / '+itemPortion(item.portion);info.append(unitPrice);
   if(item.notes){const notes=document.createElement('p');notes.textContent='Пожелания: '+item.notes;info.append(notes)}
   const right=document.createElement('div');right.className='cart-item-right';
   const cost=document.createElement('b');cost.className='cart-line-price';cost.textContent=moneyLabel(item.price_minor*item.quantity);cost.setAttribute('aria-label','Стоимость позиции: '+moneyLabel(item.price_minor*item.quantity));
   const stepper=document.createElement('div');stepper.className='cart-stepper';stepper.setAttribute('role','group');stepper.setAttribute('aria-label','Количество: '+item.product_name+(item.variant_name==='Стандарт'?'':' · '+item.variant_name));
   const minus=document.createElement('button');minus.type='button';minus.dataset.delta='-1';minus.textContent='−';minus.setAttribute('aria-label','Уменьшить количество: '+item.product_name);
   const count=document.createElement('output');count.textContent=item.quantity;count.setAttribute('aria-label','Количество');
   const plus=document.createElement('button');plus.type='button';plus.dataset.delta='1';plus.textContent='+';plus.setAttribute('aria-label','Увеличить количество: '+item.product_name);
   stepper.append(minus,count,plus);right.append(cost,stepper);row.append(info,right);orderItems.append(row);
 }
 const empty=menuBasket.size===0;orderSheet.querySelector('.cart-empty').hidden=!empty;orderSheet.querySelector('.cart-summary').hidden=empty;cartFooter.hidden=empty;
 const totals=orderTotals(),{sums,incomplete}=cartMeasures();
 for(const [unit,selector] of [['g','.cart-weight'],['ml','.cart-volume'],['piece','.cart-pieces']]){const value=sums[unit];orderSheet.querySelector(selector).textContent=value.max?amountRange(value.min,value.max,unit):'—'}
 orderSheet.querySelector('.cart-pieces-row').hidden=!sums.piece.max;
 orderSheet.querySelector('.cart-subtotal').textContent=moneyLabel(totals.price);orderSheet.querySelector('.cart-continue-price').textContent=moneyLabel(totals.price);
 orderSheet.querySelector('.cart-continue').disabled=empty;
 orderSheet.querySelector('.cart-summary-note').textContent=incomplete?'Суммы рассчитаны по известной фасовке. У части блюд вес или объём не указан.':'Вес и объём рассчитаны по указанной в меню фасовке.';
 orderContent.scrollTop=scroll;
}
function renderCheckoutSummary(){
 const subtotal=orderTotals().price,zone=resolveDeliveryZone();
 orderSheet.querySelector('.address-delivery-label').textContent=zone?'Доставка · '+zone.city:'Стоимость доставки';
 orderSheet.querySelector('.address-delivery-price').textContent=zone?moneyLabel(zone.fee_minor):'—';
 orderSheet.querySelector('.checkout-subtotal').textContent=moneyLabel(subtotal);
 orderSheet.querySelector('.checkout-delivery').textContent=zone?moneyLabel(zone.fee_minor):'Укажите город в адресе';
 orderSheet.querySelectorAll('.checkout-total').forEach(node=>node.textContent=zone?moneyLabel(subtotal+zone.fee_minor):'—');
}
function showOrderStep(step){
 orderStep=step;const checkout=step==='checkout';cartView.hidden=checkout;checkoutView.hidden=!checkout;cartBack.hidden=!checkout;cartFooter.hidden=checkout||menuBasket.size===0;checkoutFooter.hidden=!checkout;
 orderTitle.textContent=checkout?'Адрес и оплата':'Корзина';
 if(checkout){renderDeliveryDays();renderCheckoutSummary();orderSheet.querySelector('.checkout-message').hidden=true}else renderCart();
 orderContent.scrollTop=0;orderTitle.focus({preventScroll:true});
}
orderButton.addEventListener('click',()=>{
 showOrderStep('cart');document.documentElement.classList.add('sheet-open');orderSheet.showModal();orderTitle.focus({preventScroll:true});orderContent.scrollTop=0;
});
orderItems.addEventListener('click',event=>{
 const button=event.target.closest('button[data-delta]');if(!button)return;
 const row=button.closest('.cart-item'),key=row.dataset.cartKey,item=menuBasket.get(key);if(!item)return;
 const next=item.quantity+Number(button.dataset.delta);
 if(next<=0)menuBasket.delete(key);else menuBasket.set(key,{...item,quantity:next});
 refreshCardBadges();refreshOrderButton();renderCart();
 const newRow=[...orderItems.children].find(node=>node.dataset.cartKey===key);
 const focusTarget=newRow?.querySelector('button[data-delta="'+button.dataset.delta+'"]')||orderItems.querySelector('button')||orderSheet.querySelector('.cart-return');focusTarget?.focus({preventScroll:true});
});
orderSheet.querySelector('.cart-continue').addEventListener('click',()=>{if(menuBasket.size)showOrderStep('checkout')});
cartBack.addEventListener('click',()=>showOrderStep('cart'));
deliveryAddress.addEventListener('input',()=>{deliveryAddress.setCustomValidity('');orderSheet.querySelector('.checkout-message').hidden=true;renderCheckoutSummary()});
orderSheet.querySelector('.checkout-form').addEventListener('input',()=>{orderSheet.querySelector('.checkout-message').hidden=true});
orderSheet.querySelector('.checkout-form').addEventListener('submit',event=>{
 event.preventDefault();const zone=resolveDeliveryZone();
 if(!zone){deliveryAddress.setCustomValidity('Укажите один город доставки: Никосия, Ларнака, Лимассол или Пафос.');deliveryAddress.reportValidity();return}
 const details=addressWords().filter(word=>!zoneAliases(zone).includes(word)&&!['г','город'].includes(word));
 if(!details.length){deliveryAddress.setCustomValidity('Добавьте к городу улицу, дом и при необходимости квартиру.');deliveryAddress.reportValidity();return}
 const form=event.currentTarget;if(!form.reportValidity()||!menuBasket.size)return;
 const request={items:[...menuBasket.values()].map(item=>({...item})),address:deliveryAddress.value.trim(),city:zone.city,delivery_date:form.querySelector('input[name="delivery-date"]:checked').value,delivery_period:form.querySelector('input[name="delivery-period"]:checked').value,courier_instructions:form.querySelector('#courier-instructions').value.trim(),payment:form.querySelector('input[name="payment"]:checked').value,wishes:form.querySelector('#checkout-wishes').value.trim(),subtotal_minor:orderTotals().price,delivery_fee_minor:zone.fee_minor,total_minor:orderTotals().price+zone.fee_minor,currency:'EUR'};
 window.dispatchEvent(new CustomEvent('menu:checkout',{detail:request}));
 const message=orderSheet.querySelector('.checkout-message');message.textContent='Данные заказа подготовлены. Адрес, дата, оплата и пожелания сохранены в текущем заказе.';message.hidden=false;message.scrollIntoView({block:'nearest',behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'instant':'smooth'});
});
orderSheet.querySelector('.cart-return').addEventListener('click',()=>orderSheet.close());
orderSheet.addEventListener('close',()=>{
 document.documentElement.classList.remove('sheet-open');
 const target=menuBasket.size?orderButton:document.querySelector('.grid>article:not([hidden])');target?.focus({preventScroll:true});
});
orderSheet.addEventListener('keydown',event=>{
 if(event.key!=='Tab')return;
 const controls=[...orderSheet.querySelectorAll('button:not([disabled]),input:not([disabled]),textarea:not([disabled]),select:not([disabled]),[tabindex="0"]')].filter(node=>{
   if(!node.getClientRects().length)return false;
   if(node.type!=='radio')return true;
   const group=[...orderSheet.querySelectorAll('input[type="radio"]')].filter(radio=>radio.name===node.name);
   return group.some(radio=>radio.checked)?node.checked:node===group[0];
 });
 const first=controls[0],last=controls[controls.length-1];
 if(event.shiftKey&&document.activeElement===first){event.preventDefault();last.focus()}
 else if(!event.shiftKey&&document.activeElement===last){event.preventDefault();first.focus()}
});
let orderPressedOutside=false;
function outsideOrder(event){const r=orderSheet.getBoundingClientRect();return event.clientX<r.left||event.clientX>r.right||event.clientY<r.top||event.clientY>r.bottom}
orderSheet.addEventListener('pointerdown',event=>{orderPressedOutside=event.target===orderSheet&&outsideOrder(event)});
orderSheet.addEventListener('click',event=>{if(orderPressedOutside&&event.target===orderSheet&&outsideOrder(event))orderSheet.close();orderPressedOutside=false});
'''
