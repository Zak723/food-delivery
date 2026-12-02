"""Bottom sheet interaction for the standalone menu preview."""
import json
from menu_cart import CART_CSS, CART_MARKUP, CART_SCRIPT

CSS='''
.grid>article{cursor:pointer;transition:border-color .15s,box-shadow .15s}
.grid>article:hover{border-color:#9bb5a7;box-shadow:0 3px 14px #123e360a}
.grid>article:focus-visible{outline:3px solid #b0731b;outline-offset:3px}
.variant-price{display:flex;flex-direction:column;align-items:flex-end;gap:2px;grid-column:2;grid-row:1}
.cart-badge{display:inline-block;padding:0 6px;border-radius:6px;background:#A7C957;color:#294D30;font-size:12px;line-height:16px;font-weight:600;white-space:nowrap;font-variant-numeric:tabular-nums}
.cart-badge[hidden]{display:none}
html.sheet-open,html.sheet-open body{overflow:hidden}
html{scrollbar-gutter:stable}
.dish-sheet{position:fixed;inset:auto 0 0;margin:0 auto;width:min(100%,640px);max-width:100%;max-height:90vh;max-height:90dvh;padding:0;border:0;border-radius:22px 22px 0 0;background:#fff;color:#1e302c;box-shadow:0 -10px 60px #123e3626;overflow:hidden}
.dish-sheet[open]{display:flex;flex-direction:column;animation:sheet-in .2s ease-out}
.dish-sheet::backdrop{background:#0b211b80}
.sheet-top{display:flex;justify-content:center;align-items:center;position:relative;min-height:56px;flex-shrink:0}
.sheet-handle{height:4px;width:40px;border-radius:3px;background:#d5e0da}
.sheet-close{position:absolute;right:12px;top:6px;display:grid;place-items:center;width:44px;height:44px;border:0;border-radius:50%;background:#f0f4f1;color:#345349;cursor:pointer}
.sheet-close svg{width:20px;height:20px}
.sheet-body{padding:0 24px 12px;overflow-y:auto;overscroll-behavior:contain;min-height:0}
#dish-sheet>.sheet-body{padding-top:24px}
.sheet-body h2{font-size:24px;line-height:1.3;margin:10px 0 0;padding-right:8px}
.sheet-body .meta{padding-top:2px}
.sheet-body .flags{margin-bottom:4px}
.sheet-options{border:0;margin:0;padding:0;min-width:0}
.sheet-options legend{font-size:14px;font-weight:600;margin:6px 0 4px;padding:0}
.sheet-options ul{margin:8px 0 0}
.sheet-options .variant-row{display:block;padding:0}
.variant-choice{display:grid;grid-template-columns:minmax(0,1fr) auto 22px;column-gap:12px;row-gap:0;align-items:start;padding:14px 0;cursor:pointer}
.variant-choice>span{min-width:0;overflow-wrap:anywhere}
.variant-choice>.variant-price{font-size:15px;grid-column:2;grid-row:1}
.variant-choice>input{grid-column:3;grid-row:1;width:20px;height:20px;margin:2px 0 0;accent-color:#234b3a;cursor:pointer}
.variant-choice>.allergen-text{grid-column:1 / -1;min-width:0;overflow-wrap:anywhere}
.variant-choice:has(input:checked)>span{color:#234b3a}
.dish-notes{margin:20px 0 8px}
.dish-notes label{display:block;min-height:0;margin-bottom:8px;font-size:14px;font-weight:600}
.dish-notes textarea{display:block;width:100%;min-height:92px;padding:12px;border:1px solid #9baea7;border-radius:10px;background:#fff;color:#1e302c;font:400 16px/1.5 system-ui;resize:vertical}
.dish-notes textarea::placeholder{color:#767676}
.dish-notes textarea:focus-visible{outline:3px solid #b0731b;outline-offset:3px}
.sheet-footer{display:flex;align-items:center;gap:12px;flex-shrink:0;padding:16px 24px max(16px,env(safe-area-inset-bottom));border-top:1px solid #e4eae6;background:#fff}
.sheet-add{display:flex;flex:1;min-width:0;justify-content:space-between;align-items:center;gap:12px;min-height:54px;padding:14px 20px;border:0;border-radius:27px;background:#386641;color:#fff;font:600 16px/1.5 system-ui;cursor:pointer}
.sheet-quantity{flex:none;height:54px;border-radius:27px;background:#f3f5f3;box-shadow:0 2px 8px #123e360a;color:#1e302c}
.sheet-quantity [hidden]{display:none}
.quantity-compact{display:grid;place-items:center;width:54px;height:54px;border:0;border-radius:50%;background:transparent;color:inherit;font:600 16px/1 system-ui;cursor:pointer}
.quantity-expanded{display:flex;align-items:center;justify-content:space-between;width:128px;height:54px;padding:0 2px}
.quantity-expanded button{display:grid;place-items:center;flex:none;width:44px;height:44px;padding:0;border:0;border-radius:50%;background:transparent;color:inherit;font:400 23px/1 system-ui;cursor:pointer}
.quantity-expanded button:hover:not(:disabled),.quantity-compact:hover{background:#e5ece7}
.quantity-expanded button:disabled{color:#bdc7c1;cursor:default}
.quantity-expanded output{min-width:24px;text-align:center;font-size:16px;font-weight:600;font-variant-numeric:tabular-nums}
.sheet-quantity button:focus-visible{outline:3px solid #b0731b;outline-offset:1px}
.quantity-status{position:absolute;width:1px;height:1px;padding:0;margin:-1px;overflow:hidden;clip-path:inset(50%);white-space:nowrap}
.sheet-add:hover{background:#193e2e}.sheet-add:active{background:#123426}
.sheet-close:focus-visible,.sheet-add:focus-visible,.variant-choice input:focus-visible{outline:3px solid #b0731b;outline-offset:3px}
.order-button{position:fixed;left:50%;bottom:max(20px,env(safe-area-inset-bottom));transform:translateX(-50%);z-index:4;display:grid;grid-template-columns:auto minmax(0,1fr) auto;align-items:center;gap:12px;width:min(640px,calc(100% - 32px));min-height:60px;padding:12px 18px;border:0;border-radius:16px;background:#A7C957;color:#294D30;font:600 16px/1.5 system-ui;box-shadow:0 8px 22px #2e54353d;cursor:pointer}
.order-button[hidden]{display:none}
.order-button:hover{box-shadow:0 10px 26px #2e54354d}
.order-button:focus-visible{outline:3px solid #2E5435;outline-offset:3px}
.order-button-count{position:relative;display:grid;place-items:center;min-width:32px;min-height:32px;padding:2px 6px;border-radius:10px;background:#ffffff40;font-variant-numeric:tabular-nums}
.order-count-value{display:block}
.order-count-previous{position:absolute;inset:0;display:grid;place-items:center;pointer-events:none}
.order-button-price{white-space:nowrap;font-variant-numeric:tabular-nums}
html.has-order main{padding-bottom:120px}
html.sheet-open .order-button{visibility:hidden}
.order-content>h2{margin-bottom:20px}
.order-item{display:grid;grid-template-columns:minmax(0,1fr) auto;align-items:start;gap:8px 14px;padding:18px 0;border-top:1px solid #e4eae6}
.order-item h3{margin:0;font-size:16px;line-height:1.4}
.order-item p{margin:5px 0 0;font-size:14px;color:#50655d;overflow-wrap:anywhere;white-space:pre-wrap}
.order-item small{margin-top:5px}
.order-total{display:flex;justify-content:space-between;align-items:center;gap:16px;width:100%;font-size:16px}
@media(max-width:380px){.order-button{font-size:14px;padding-inline:14px;gap:8px}}
@keyframes sheet-in{from{transform:translateY(40px);opacity:0}to{transform:translateY(0);opacity:1}}
@media(max-width:600px){.sheet-body{padding-inline:20px}.sheet-footer{padding-inline:20px}.dish-sheet{max-height:92dvh}.sheet-body h2{font-size:22px}}
@keyframes sheet-from-right{from{transform:translateX(40px);opacity:0}to{transform:translateX(0);opacity:1}}
@media(min-width:1024px){
 .dish-sheet{inset:0 0 0 auto;margin:0;width:520px;max-width:100vw;height:100vh;height:100dvh;max-height:100vh;max-height:100dvh;border-radius:20px 0 0 20px;box-shadow:-10px 0 60px #123e3626}
 .dish-sheet[open]{animation:sheet-from-right .2s ease-out}
 .sheet-body{flex:1}
 .sheet-handle{display:none}
}
@media(max-width:380px){.sheet-footer{padding-inline:16px;gap:8px}.quantity-expanded{width:116px}.sheet-add{font-size:15px;padding-inline:12px;gap:8px}}
@media(prefers-reduced-motion:reduce){.dish-sheet[open]{animation:none}.grid>article{transition:none}}
@media print{.dish-sheet,.order-button{display:none!important}}
'''

CSS+=CART_CSS

MARKUP='''
<dialog id="dish-sheet" class="dish-sheet" aria-labelledby="sheet-title">
  <div class="sheet-body"></div>
  <div class="sheet-footer">
    <div class="sheet-quantity" role="group" aria-label="Количество блюда">
      <button type="button" class="quantity-compact" aria-label="Изменить количество, сейчас 1" aria-expanded="false" aria-controls="quantity-expanded">1×</button>
      <div class="quantity-expanded" id="quantity-expanded" hidden>
        <button type="button" class="quantity-minus" aria-label="Уменьшить количество" disabled><span aria-hidden="true">−</span></button>
        <output id="dish-quantity" aria-label="Количество">1</output>
        <button type="button" class="quantity-plus" aria-label="Увеличить количество"><span aria-hidden="true">+</span></button>
      </div>
      <span class="quantity-status" role="status" aria-live="polite" aria-atomic="true"></span>
    </div>
    <button type="button" class="sheet-add"><span>Добавить</span><span id="sheet-price"></span></button>
  </div>
</dialog>
<button type="button" class="order-button" hidden aria-haspopup="dialog"><span class="order-button-count"><span class="order-count-value">0</span></span><span>ПОСМОТРЕТЬ ЗАКАЗ</span><span class="order-button-price"></span></button>
__CART_MARKUP__
'''

SCRIPT='''
const sheetProducts=__PRODUCTS__;
const sheet=document.querySelector('#dish-sheet'),sheetBody=sheet.querySelector('.sheet-body'),sheetPrice=sheet.querySelector('#sheet-price');
const menuBasket=new Map();let activeProduct=null,activeVariant=null,activeQuantity=1,openingCard=null;
const quantityCompact=sheet.querySelector('.quantity-compact'),quantityExpanded=sheet.querySelector('.quantity-expanded'),quantityMinus=sheet.querySelector('.quantity-minus'),quantityPlus=sheet.querySelector('.quantity-plus'),quantityOutput=sheet.querySelector('#dish-quantity');
const moneyLabel=amount=>new Intl.NumberFormat('ru-RU',{style:'currency',currency:'EUR'}).format(amount/100);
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
__CART_SCRIPT__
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
'''

def add_sheet(page,products,delivery_zones):
    payload=[{'id':p['id'],'name':p['name'],'variants':[{'id':v['id'],'name':v['name'],'price_minor':v['price_minor'],'portion':v['portion']} for v in p['variants']]} for p in products]
    script=SCRIPT.replace('__CART_SCRIPT__',CART_SCRIPT).replace('__DELIVERY_ZONES__',json.dumps(delivery_zones,ensure_ascii=False)).replace('__PRODUCTS__',json.dumps(payload,ensure_ascii=False,separators=(',',':')).replace('<','\\u003c'))
    page=page.replace('</style>',CSS+'</style>')
    # Place the dialog before scripts so all controls exist when handlers are attached.
    page=page.replace('</main><script>','</main>'+MARKUP.replace('__CART_MARKUP__',CART_MARKUP)+'<script>')
    page=page.replace('</script>',script+'</script>')
    return page
