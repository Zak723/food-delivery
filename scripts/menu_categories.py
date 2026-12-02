"""Sticky horizontal category navigation with scroll position tracking."""
import html,re
from menu_icons import svg

CSS='''
.catalog-controls{position:sticky;top:0;z-index:3;background:#f3f5f3;padding-top:12px;box-shadow:0 6px 12px #123e3606}
.catalog-controls>.bar{margin-bottom:4px}
.catalog-review-filter{margin:12px 0}
.catalog-controls .category-nav{position:static;margin-top:0}
.category-nav{position:sticky;top:0;z-index:3;display:flex;align-items:center;gap:4px;background:#f3f5f3;border-bottom:1px solid #d5e0da;margin:20px -4px 0;padding:4px 0 0}
.category-tabs{display:flex;gap:8px;align-items:stretch;overflow-x:auto;overscroll-behavior-x:contain;scrollbar-width:none;flex:1;min-width:0;scroll-padding-inline:12px;touch-action:pan-x pan-y pinch-zoom;-webkit-overflow-scrolling:touch;user-select:none;-webkit-user-select:none;cursor:grab}
.category-tabs.is-dragging,.category-tabs.is-dragging .category-tab{cursor:grabbing}
.category-tabs::-webkit-scrollbar{display:none}
.category-tab{display:flex;align-items:center;justify-content:center;position:relative;flex:none;min-height:52px;padding:12px 16px;color:#50655d;font-size:15px;line-height:1.4;font-weight:600;text-decoration:none;white-space:nowrap;border-bottom:3px solid transparent}
.category-tab:hover{color:#234b3a;background:#e8eeea;border-radius:8px 8px 0 0}
.category-tab[aria-current="location"]{color:#234b3a;border-bottom-color:#234b3a}
.category-tab:focus-visible,.category-arrow:focus-visible{outline:3px solid #b0731b;outline-offset:-3px;border-radius:8px}
.category-arrow{display:grid;place-items:center;flex:none;width:44px;height:44px;padding:0;border:0;border-radius:50%;background:#e8eeea;color:#234b3a;cursor:pointer}
.category-arrow svg{width:20px;height:20px}
.category-arrow:disabled{opacity:.3;cursor:default}
.category-section{margin:28px 0 44px;scroll-margin-top:calc(var(--catalog-controls-height,140px) + 16px)}
.category-heading{display:flex;align-items:center;gap:12px;font-size:26px;line-height:1.3;margin:0 0 20px;letter-spacing:-.3px}
.category-heading>.category-icon{width:30px;height:30px;flex:none;color:#386641}
.category-heading>span{min-width:0}
.category-section[hidden],.category-tab[hidden],.category-nav[hidden]{display:none}
@media(max-width:600px){.category-nav{margin-inline:-20px;padding-inline:12px;background:#f3f5f3}.category-tab{padding-inline:12px;min-height:50px;font-size:14px}.category-tabs{gap:4px}.category-arrow{display:none}.category-heading{font-size:23px}.category-section{margin-top:24px;margin-bottom:32px}}
@media(max-width:600px){.catalog-controls{margin-inline:-20px;padding-inline:20px}}
@media print{.catalog-controls{display:none}.category-section{break-inside:auto}.category-heading{break-after:avoid}}
'''

SCRIPT='''
const q=document.querySelector('#q'),f=document.querySelector('#issues'),cards=[...document.querySelectorAll('.grid>article')];
const categoryNav=document.querySelector('.category-nav'),tabStrip=document.querySelector('.category-tabs'),categoryTabs=[...document.querySelectorAll('.category-tab')],categorySections=[...document.querySelectorAll('.category-section')];
const previousTab=document.querySelector('.category-prev'),nextTab=document.querySelector('.category-next');
const catalogControls=document.querySelector('.catalog-controls');
const reducedMotion=()=>matchMedia('(prefers-reduced-motion: reduce)').matches;
let activeCategory=null,scrollFrame=0;
function updateArrows(){previousTab.disabled=tabStrip.scrollLeft<2;nextTab.disabled=tabStrip.scrollLeft+tabStrip.clientWidth>=tabStrip.scrollWidth-2}
function revealTab(tab){
 const a=tab.getBoundingClientRect(),r=tabStrip.getBoundingClientRect();
 if(a.left<r.left+8)tabStrip.scrollBy({left:a.left-r.left-8,behavior:'instant'});
 else if(a.right>r.right-8)tabStrip.scrollBy({left:a.right-r.right+8,behavior:'instant'});
 updateArrows();
}
function setActiveCategory(id){
 if(id===activeCategory)return;
 activeCategory=id;
 for(const tab of categoryTabs){if(tab.dataset.category===id){tab.setAttribute('aria-current','location');revealTab(tab)}else tab.removeAttribute('aria-current')}
}
function syncCategory(){
 scrollFrame=0;if(document.querySelector('#dish-sheet')?.open)return;
 const visible=categorySections.filter(s=>!s.hidden);
 if(!visible.length){setActiveCategory(null);return}
 const edge=Math.max(0,categoryNav.getBoundingClientRect().bottom)+24;
 let current=visible[0];
 for(const section of visible){if(section.getBoundingClientRect().top<=edge)current=section;else break}
 const last=visible[visible.length-1],lastRect=last.getBoundingClientRect();
 if(innerHeight+scrollY>=document.documentElement.scrollHeight-3&&lastRect.top<innerHeight)current=last;
 setActiveCategory(current.dataset.category);
}
function queueCategorySync(){if(!scrollFrame)scrollFrame=requestAnimationFrame(syncCategory)}
function run(){
 const search=q.value.toLocaleLowerCase('ru').replaceAll('ё','е'),unique=new Set();
 for(const card of cards){
   const show=card.textContent.toLocaleLowerCase('ru').replaceAll('ё','е').includes(search)&&(!f.checked||!!card.querySelector('.flag,.portion-missing'));
   card.hidden=!show;if(show)unique.add(card.dataset.productId);
 }
 for(const section of categorySections){
   section.hidden=![...section.querySelectorAll('article')].some(card=>!card.hidden);
   categoryTabs.find(tab=>tab.dataset.category===section.dataset.category).hidden=section.hidden;
 }
 categoryNav.hidden=unique.size===0;
 document.querySelector('#count').textContent='Показано блюд: '+unique.size+' / '+new Set(cards.map(card=>card.dataset.productId)).size;
 document.querySelector('#empty').hidden=unique.size>0;
 queueCategorySync();requestAnimationFrame(updateArrows);
}
for(const tab of categoryTabs){
 tab.draggable=false;
 tab.addEventListener('click',event=>{
   event.preventDefault();const section=document.getElementById(tab.getAttribute('href').slice(1));
   const top=section.getBoundingClientRect().top+scrollY-catalogControls.offsetHeight-16;
   window.scrollTo({top:Math.max(0,top),behavior:reducedMotion()?'instant':'smooth'});
 });
 // Arrow keys move focus through the scrollable category navigation.
 tab.addEventListener('keydown',event=>{
   const visible=categoryTabs.filter(t=>!t.hidden);let index=visible.indexOf(tab);
   if(event.key==='ArrowRight')index=(index+1)%visible.length;
   else if(event.key==='ArrowLeft')index=(index-1+visible.length)%visible.length;
   else if(event.key==='Home')index=0;
   else if(event.key==='End')index=visible.length-1;
   else return;
   event.preventDefault();visible[index].focus({preventScroll:true});revealTab(visible[index]);
 });
}
previousTab.addEventListener('click',()=>tabStrip.scrollBy({left:-tabStrip.clientWidth*.7,behavior:reducedMotion()?'instant':'smooth'}));
nextTab.addEventListener('click',()=>tabStrip.scrollBy({left:tabStrip.clientWidth*.7,behavior:reducedMotion()?'instant':'smooth'}));
tabStrip.addEventListener('scroll',updateArrows,{passive:true});
// Touch devices use native horizontal scrolling, including inertia and vertical page gestures.
// Mouse dragging provides the same interaction in desktop previews.
let tabDrag=null,suppressTabClickUntil=0;
tabStrip.addEventListener('pointerdown',event=>{
 if(event.pointerType!=='mouse'||event.button!==0)return;
 suppressTabClickUntil=0;
 tabDrag={id:event.pointerId,x:event.clientX,y:event.clientY,left:tabStrip.scrollLeft,dragging:false};
});
tabStrip.addEventListener('pointermove',event=>{
 if(!tabDrag||event.pointerId!==tabDrag.id)return;
 const dx=event.clientX-tabDrag.x,dy=event.clientY-tabDrag.y;
 if(!tabDrag.dragging){
   if(Math.abs(dx)<6||Math.abs(dx)<Math.abs(dy))return;
   tabDrag.dragging=true;tabStrip.setPointerCapture(event.pointerId);tabStrip.classList.add('is-dragging');
 }
 event.preventDefault();tabStrip.scrollLeft=tabDrag.left-dx;
});
function endTabDrag(event){
 if(!tabDrag||event.pointerId!==tabDrag.id)return;
 if(tabDrag.dragging)suppressTabClickUntil=performance.now()+350;
 tabDrag=null;tabStrip.classList.remove('is-dragging');
 if(tabStrip.hasPointerCapture(event.pointerId))tabStrip.releasePointerCapture(event.pointerId);
}
tabStrip.addEventListener('pointerup',endTabDrag);tabStrip.addEventListener('pointercancel',endTabDrag);tabStrip.addEventListener('lostpointercapture',endTabDrag);
tabStrip.addEventListener('click',event=>{
 if(event.detail>0&&performance.now()<suppressTabClickUntil){event.preventDefault();event.stopImmediatePropagation()}
},true);
window.addEventListener('scroll',queueCategorySync,{passive:true});window.addEventListener('resize',()=>{updateArrows();queueCategorySync()});
for(const input of [q,f])input.addEventListener('input',run);
document.fonts.ready.then(queueCategorySync);run();
new ResizeObserver(()=>{document.documentElement.style.setProperty('--catalog-controls-height',catalogControls.offsetHeight+'px');queueCategorySync()}).observe(catalogControls);
'''

def add_categories(page,products,cards,categories):
    sections=''.join('<section class="category-section" id="category-'+key+'" data-category="'+key+'" aria-labelledby="category-title-'+key+'"><h2 class="category-heading" id="category-title-'+key+'">'+svg(key,True)+'<span>'+html.escape(name)+'</span></h2><div class="grid">'+''.join(card for p,card in zip(products,cards) if key in p['category_ids'])+'</div></section>' for key,name in categories.items())
    tabs=''.join('<a class="category-tab" data-category="'+key+'" href="#category-'+key+'">'+html.escape(name)+'</a>' for key,name in categories.items())
    arrow=lambda direction,label:'<button type="button" class="category-arrow category-'+direction+'" aria-label="'+label+'"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="'+('m14 6-6 6 6 6' if direction=='prev' else 'm10 6 6 6-6 6')+'"/></svg></button>'
    navigation='<nav class="category-nav" aria-label="Категории блюд">'+arrow('prev','Прокрутить категории влево')+'<div class="category-tabs">'+tabs+'</div>'+arrow('next','Прокрутить категории вправо')+'</nav>'
    page=re.sub(r'<select id="cat".*?</select>','',page,flags=re.S)
    page=page.replace('<div id="count"',navigation+'<div id="count"')
    page=re.sub(r'(<div class="bar">.*?</div>)',lambda match:'<div class="catalog-controls">'+match[1],page,count=1,flags=re.S)
    page=page.replace(navigation,navigation+'</div>')
    review_filter='<label><input id="issues" type="checkbox">С вопросами к данным</label>'
    page=page.replace(review_filter,'')
    page=page.replace('<div class="catalog-controls">','<div class="catalog-review-filter">'+review_filter+'</div><div class="catalog-controls">',1)
    page=page.replace('<div class="grid">'+''.join(cards)+'</div>',sections)
    page=re.sub(r'<script>.*?</script>',lambda _: '<script>'+SCRIPT+'</script>',page,count=1,flags=re.S)
    return page.replace('</style>',CSS+'</style>')
