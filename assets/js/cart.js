export function initCart({ deliveryZones, orderSheet, orderItems, orderButton, menuBasket, moneyLabel, orderTotals, refreshCardBadges, refreshOrderButton }) {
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
     const weekday=document.createElement('span');weekday.className='delivery-day-weekday';weekday.textContent=weekdayFormat.format(day).replace(/\./g,'');
     const number=document.createElement('span');number.className='delivery-day-number';number.textContent=day.getUTCDate();
     const month=document.createElement('span');month.className='delivery-day-month';month.textContent=monthFormat.format(day).replace(/\./g,'');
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
}
