/* Put in <head>, BEFORE the main body script. Stops mobile URL-bar show/hide
   (height-only resize) from re-measuring and making the travelling can jump. */
(function(){
  var lw=innerWidth;
  addEventListener('resize',function(e){
    if(e.__ok)return;
    if(innerWidth===lw&&matchMedia('(hover:none)').matches){e.stopImmediatePropagation();return;}
    lw=innerWidth;
  },true);
  addEventListener('orientationchange',function(){
    setTimeout(function(){lw=-1;var ev=new Event('resize');ev.__ok=true;dispatchEvent(ev);lw=innerWidth;},350);
  });
  document.addEventListener('DOMContentLoaded',function(){
    var nav=document.getElementById('nav'),b=document.getElementById('burger');
    if(!nav||!b)return;
    function shut(){nav.classList.remove('open');b.setAttribute('aria-expanded','false');}
    addEventListener('keydown',function(e){if(e.key==='Escape')shut();});
    document.addEventListener('click',function(e){if(!e.target.closest('#nav,#burger'))shut();});
    addEventListener('resize',function(){if(innerWidth>1180)shut();});
  });
})();
