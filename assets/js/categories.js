export function initCategories() {
  const q=document.querySelector('#q'),f=document.querySelector('#issues'),cards=[...document.querySelectorAll('.grid>article')];
  const categoryNav=document.querySelector('.category-nav'),tabStrip=document.querySelector('.category-tabs'),categoryTabs=[...document.querySelectorAll('.category-tab')],categorySections=[...document.querySelectorAll('.category-section')];
  const previousTab=document.querySelector('.category-prev'),nextTab=document.querySelector('.category-next');
  const catalogControls=document.querySelector('.catalog-controls');
  const reducedMotion=()=>matchMedia('(prefers-reduced-motion: reduce)').matches;
  let activeCategory=null,scrollFrame=0;
  function updateArrows(){
   const firstTab=categoryTabs.find(tab=>!tab.hidden);
   const firstTabVisible=firstTab&&firstTab.getBoundingClientRect().right>tabStrip.getBoundingClientRect().left;
   previousTab.disabled=!firstTab||firstTabVisible;
   nextTab.disabled=tabStrip.scrollLeft+tabStrip.clientWidth>=tabStrip.scrollWidth-2;
  }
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
   scrollFrame=0;if(document.querySelector('#dish-sheet')?.open||!catalogControls.getClientRects().length)return;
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
   const search=q.value.trim().toLocaleLowerCase('ru').replaceAll('ё','е'),unique=new Set();
   for(const card of cards){
     const show=card.textContent.toLocaleLowerCase('ru').replaceAll('ё','е').includes(search)&&(!f?.checked||!!card.querySelector('.flag,.portion-missing'));
     card.hidden=!show;if(show)unique.add(card.dataset.productId);
   }
   for(const section of categorySections){
     section.hidden=![...section.querySelectorAll('article')].some(card=>!card.hidden);
     categoryTabs.find(tab=>tab.dataset.category===section.dataset.category).hidden=section.hidden;
   }
   categoryNav.hidden=unique.size===0;
   const count=document.querySelector('#count');
   count.hidden=search.length===0;
   count.textContent=search?'Найдено: '+unique.size+' / '+new Set(cards.map(card=>card.dataset.productId)).size:'';
   document.querySelector('#empty').hidden=unique.size>0;
   queueCategorySync();requestAnimationFrame(updateArrows);
  }
  for(const tab of categoryTabs){
   tab.draggable=false;
   tab.addEventListener('click',event=>{
     event.preventDefault();const section=document.getElementById(tab.getAttribute('href').slice(1));
     const rootStyle=getComputedStyle(document.documentElement);
     const headerHeight=parseFloat(rootStyle.getPropertyValue('--site-header-height'))||0;
     const currentOffset=parseFloat(rootStyle.getPropertyValue('--site-header-offset'))||0;
     const baseTop=section.getBoundingClientRect().top+scrollY-catalogControls.offsetHeight-16;
     const headerOffset=baseTop<scrollY-8?headerHeight:baseTop>scrollY+8?0:currentOffset;
     const top=baseTop-headerOffset;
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
  for(const input of [q,f])input?.addEventListener('input',run);
  document.fonts.ready.then(queueCategorySync);run();
  new ResizeObserver(()=>{if(!catalogControls.offsetHeight)return;document.documentElement.style.setProperty('--catalog-controls-height',catalogControls.offsetHeight+'px');updateArrows();queueCategorySync()}).observe(catalogControls);
}
