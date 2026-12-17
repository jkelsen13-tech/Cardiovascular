/* Test navigation prerequisite for native presentation disclosures.
   Selects the matching tool and opens ancestor <details> before interaction. Does not alter
   styles, model state, media, selectors or assertions; missing controls fail. */
const prepared=new WeakSet();
function presentationControls(page){
 if(prepared.has(page))return;prepared.add(page);
 const open=async locator=>{
  const panel=await locator.evaluate(node=>{
   const host=node.closest('[data-study-panel]');
   if(!host||node.getClientRects().length)return null;
   for(const [key,selector] of [
    ['practice','.h3-practice,.airway-reference,.airway-math'],
    ['more','.heart-options,.airway-more'],
    ['readings','.heart-readings'],['inspect','.h3-live-panel'],
    ['breath','.airway-breath'],['anatomy','.airway-guide,.lung-sidebar']
   ])if(node.closest(selector)&&host.dataset.studyPanel!==key){
    return '#'+host.closest('section[id]').id+' [data-study-tool='+key+']';
   }
  });
  if(panel)await locate(panel).click();
  await locator.evaluate(node=>{for(let p=node.parentElement;p;p=p.parentElement)if(p.tagName==='DETAILS')p.open=true;});
 };
 const locate=page.locator.bind(page);
 page.locator=(selector,...rest)=>{const locator=locate(selector,...rest);if(typeof selector==='string'&&/data-(h3-|breath-|load-|unload-|tab|text-size|structure|isolate|resp-phase|ventilation|play|speed|clock)/.test(selector))for(const action of ['click','tap','check','uncheck','selectOption','fill']){const invoke=locator[action].bind(locator);locator[action]=async(...args)=>{await open(locator);return invoke(...args);};}return locator;};
 for(const action of ['click','tap','check','uncheck','selectOption','fill']){const invoke=page[action].bind(page);page[action]=async(selector,...args)=>{if(typeof selector==='string'&&/data-(h3-|breath-|load-|unload-|tab|text-size|structure|isolate|resp-phase|ventilation|play|speed|clock)/.test(selector))await open(locate(selector));return invoke(selector,...args);};}
}
module.exports={presentationControls};
