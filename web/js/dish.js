import { initCart } from './cart.js';
import { moneyLabel } from './format.js';

export function initDishSheet(sheetProducts, deliveryZones) {
  const sheet=document.querySelector('#dish-sheet'),sheetBody=sheet.querySelector('.sheet-body'),sheetPrice=sheet.querySelector('#sheet-price');
  const menuBasket=new Map();let activeProduct=null,activeVariant=null,activeQuantity=1,openingCard=null;
  const quantityCompact=sheet.querySelector('.quantity-compact'),quantityExpanded=sheet.querySelector('.quantity-expanded'),quantityMinus=sheet.querySelector('.quantity-minus'),quantityPlus=sheet.querySelector('.quantity-plus'),quantityOutput=sheet.querySelector('#dish-quantity');

  const orderButton=document.querySelector('.order-button'),orderSheet=document.querySelector('#order-sheet'),orderItems=orderSheet.querySelector('.order-items');
  function orderTotals(){return [...menuBasket.values()].reduce((total,item)=>({quantity:total.quantity+item.quantity,price:total.price+item.price_minor*item.quantity}),{quantity:0,price:0})}
  function refreshCardBadges(){
   const quantities=new Map();
   for(const item of menuBasket.values())quantities.set(item.variant_id,(quantities.get(item.variant_id)||0)+item.quantity);
   document.querySelectorAll('.grid .cart-badge').forEach(badge=>{
     const quantity=quantities.get(badge.dataset.variantId)||0;
     badge.hidden=quantity===0;badge.textContent=quantity?String(quantity):'';badge.setAttribute('aria-label','В корзине: '+quantity);
   });
  }
  function animateOrderCount(quantity,showPrevious){
   const badge=orderButton.querySelector('.order-button-count'),value=badge.querySelector('.order-count-value'),old=value.textContent;
   value.getAnimations().forEach(animation=>animation.cancel());
   badge.querySelectorAll('.order-count-previous').forEach(node=>{node.getAnimations().forEach(animation=>animation.cancel());node.remove()});
   value.textContent=quantity;
   if(matchMedia('(prefers-reduced-motion: reduce)').matches||old===String(quantity))return;
   if(showPrevious){
     const previous=document.createElement('span');previous.className='order-count-previous';previous.textContent=old;previous.setAttribute('aria-hidden','true');badge.append(previous);
     const animation=previous.animate([
       {transform:'translateX(0) rotate(0deg)',opacity:1,offset:0},
       {transform:'translateX(-2px) rotate(-7deg)',opacity:1,offset:.12},
       {transform:'translateX(2px) rotate(7deg)',opacity:1,offset:.24},
       {transform:'translateX(-1px) rotate(-3deg)',opacity:1,offset:.34},
       {transform:'translateY(-3px)',opacity:0,offset:.48},
       {transform:'translateY(-3px)',opacity:0,offset:1}
     ],{duration:340,easing:'ease-out'});
     animation.finished.then(()=>previous.remove()).catch(()=>previous.remove());
     value.animate([{opacity:0,transform:'translateY(5px) scale(.9)',offset:0},{opacity:0,transform:'translateY(5px) scale(.9)',offset:.38},{opacity:1,transform:'translateY(-1px) scale(1.12)',offset:.72},{opacity:1,transform:'translateY(0) scale(1)',offset:1}],{duration:340,easing:'ease-out'});
   }else value.animate([{transform:'scale(.85)',opacity:.5},{transform:'scale(1.15)',opacity:1},{transform:'scale(1)',opacity:1}],{duration:240,easing:'ease-out'});
  }
  function refreshOrderButton(){
   const totals=orderTotals(),wasHidden=orderButton.hidden;orderButton.hidden=totals.quantity===0;
   document.documentElement.classList.toggle('has-order',totals.quantity>0);
   animateOrderCount(totals.quantity,!wasHidden);
   orderButton.querySelector('.order-button-price').textContent=moneyLabel(totals.price);
   orderButton.setAttribute('aria-label','Посмотреть заказ. Количество: '+totals.quantity+'. Стоимость блюд: '+moneyLabel(totals.price));
  }
  initCart({ deliveryZones, orderSheet, orderItems, orderButton, menuBasket, moneyLabel, orderTotals, refreshCardBadges, refreshOrderButton });
  function updateSheetPrice(){if(activeVariant)sheetPrice.textContent=moneyLabel(activeVariant.price_minor*activeQuantity)}
  function selectSheetVariant(index){activeVariant=activeProduct.variants[index];updateSheetPrice()}
  function setSheetQuantity(value){
   activeQuantity=Math.max(1,value);quantityOutput.textContent=activeQuantity;quantityMinus.disabled=activeQuantity===1;
   sheet.querySelector('.quantity-status').textContent='Количество: '+activeQuantity;updateSheetPrice();
   if(quantityMinus.disabled&&document.activeElement===quantityMinus)quantityPlus.focus({preventScroll:true});
  }
  quantityCompact.addEventListener('click',()=>{quantityCompact.hidden=true;quantityCompact.setAttribute('aria-expanded','true');quantityExpanded.hidden=false;quantityPlus.focus({preventScroll:true})});
  quantityMinus.addEventListener('click',()=>setSheetQuantity(activeQuantity-1));
  quantityPlus.addEventListener('click',()=>setSheetQuantity(activeQuantity+1));
  function openDish(card,index){
   activeProduct=sheetProducts[index];openingCard=card;
   activeQuantity=1;quantityOutput.textContent='1';quantityMinus.disabled=true;quantityCompact.hidden=false;quantityCompact.setAttribute('aria-expanded','false');quantityExpanded.hidden=true;sheet.querySelector('.quantity-status').textContent='';
   sheetBody.innerHTML=card.innerHTML;
   sheetBody.querySelectorAll('.cart-badge').forEach(badge=>badge.remove());
   sheetBody.querySelector('h2').id='sheet-title';
   sheetBody.querySelector('h2').tabIndex=-1;
   const list=sheetBody.querySelector('ul');
   if(activeProduct.variants.length>1){
     const fieldset=document.createElement('fieldset');fieldset.className='sheet-options';
     const legend=document.createElement('legend');legend.textContent='Выберите вариант';fieldset.append(legend);list.replaceWith(fieldset);fieldset.append(list);
     list.querySelectorAll('.variant-row').forEach((row,i)=>{
       const label=document.createElement('label');label.className='variant-choice';
       label.append(...row.childNodes);
       const radio=document.createElement('input');radio.type='radio';radio.name='dish-variant';radio.value=activeProduct.variants[i].id;radio.checked=i===0;
       radio.setAttribute('aria-label',activeProduct.variants[i].name+' — '+moneyLabel(activeProduct.variants[i].price_minor));
       radio.addEventListener('change',()=>selectSheetVariant(i));label.append(radio);row.append(label);
     });
   }
   const notesField=document.createElement('div');notesField.className='dish-notes';
   const notesLabel=document.createElement('label');notesLabel.htmlFor='dish-notes';notesLabel.textContent='Пожелания к блюду';
   const notesInput=document.createElement('textarea');notesInput.id='dish-notes';notesInput.name='dish-notes';notesInput.rows=3;notesInput.placeholder='Например, соус отдельно';
   notesField.append(notesLabel,notesInput);sheetBody.append(notesField);
   selectSheetVariant(0);
   document.documentElement.classList.add('sheet-open');sheet.showModal();sheetBody.querySelector('h2').focus({preventScroll:true});sheetBody.scrollTop=0;
  }
  document.querySelectorAll('.grid>article').forEach(card=>{
   const index=sheetProducts.findIndex(p=>p.id===card.dataset.productId);
   card.tabIndex=0;card.setAttribute('role','button');card.setAttribute('aria-haspopup','dialog');card.setAttribute('aria-label','Открыть блюдо: '+sheetProducts[index].name);
   card.addEventListener('click',()=>openDish(card,index));
   card.addEventListener('keydown',e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();openDish(card,index)}});
  });
  sheet.addEventListener('keydown',e=>{
   if(e.key!=='Tab')return;
   const controls=[...sheet.querySelectorAll('button:not([disabled]),input:checked,textarea:not([disabled])')].filter(n=>n.getClientRects().length);
   const first=controls[0],last=controls[controls.length-1];
   if(e.shiftKey&&document.activeElement===first){e.preventDefault();last.focus()}
   else if(!e.shiftKey&&document.activeElement===last){e.preventDefault();first.focus()}
  });
  let pressedOutside=false;
  function outsideSheet(event){const r=sheet.getBoundingClientRect();return event.clientX<r.left||event.clientX>r.right||event.clientY<r.top||event.clientY>r.bottom}
  sheet.addEventListener('pointerdown',e=>{pressedOutside=e.target===sheet&&outsideSheet(e)});
  sheet.addEventListener('click',e=>{if(pressedOutside&&e.target===sheet&&outsideSheet(e))sheet.close();pressedOutside=false});
  sheet.addEventListener('close',()=>{document.documentElement.classList.remove('sheet-open');if(openingCard)openingCard.focus({preventScroll:true})});
  sheet.querySelector('.sheet-add').addEventListener('click',()=>{
   if(!activeVariant)return;
   const notes=sheet.querySelector('#dish-notes').value.trim();
   const itemKey=JSON.stringify([activeVariant.id,notes]);
   const previous=menuBasket.get(itemKey);
   const item={product_id:activeProduct.id,product_name:activeProduct.name,variant_id:activeVariant.id,variant_name:activeVariant.name,price_minor:activeVariant.price_minor,portion:activeVariant.portion,notes,quantity:(previous?.quantity||0)+activeQuantity,added_quantity:activeQuantity};
   menuBasket.set(itemKey,item);refreshCardBadges();refreshOrderButton();window.dispatchEvent(new CustomEvent('menu:add',{detail:{...item}}));
   sheet.close();
  });
}
