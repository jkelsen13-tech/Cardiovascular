/* Shared browser checks for the linked lessons. SwiftShader is the portable
   default for CI. NATIVE_WEBGL=1 uses the browser's normal graphics choice. */
'use strict';
const assert=require('node:assert/strict');
const graphicsArgs=process.env.NATIVE_WEBGL==='1'?['--mute-audio']:
  ['--use-angle=swiftshader','--enable-unsafe-swiftshader','--disable-gpu-compositing','--mute-audio'];

// Check the actual theme after the main styles and module-specific styles load.
// Only controls with opaque backgrounds are eligible for this simple check.
async function checkContrast(page,selector){
  const failures=await page.locator(selector).evaluateAll(nodes=>{
    function luminance(rgb){
      const c=rgb.match(/[\d.]+/g).map(Number);
      if(c.length>3&&c[3]!==1)return null;
      const [r,g,b]=c.map(n=>n/255).map(v=>v<=.04045?v/12.92:Math.pow((v+.055)/1.055,2.4));
      return .2126*r+.7152*g+.0722*b;
    }
    const failed=[];
    for(const node of nodes){
      if(!node.getClientRects().length||node.disabled)continue;
      const s=getComputedStyle(node);
      const fg=luminance(s.color),bg=luminance(s.backgroundColor);
      if(fg==null||bg==null)continue;
      const ratio=(Math.max(fg,bg)+.05)/(Math.min(fg,bg)+.05);
      if(ratio<4.5)failed.push([node.textContent.trim().slice(0,56),s.color,s.backgroundColor,ratio.toFixed(2)]);
    }
    return failed;
  });
  assert.deepEqual(failures,[],'Low contrast in '+selector+' '+JSON.stringify(failures));
}
module.exports={graphicsArgs,checkContrast};
