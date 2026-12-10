/* Cabo Walk-In Clinic - reviews v1 (V23): previous / next for the review list. The list scrolls by touch without this file. No autoplay. */
(function(){
  var l=document.getElementById('rvx-l'), n=document.querySelector('.rvx-n'); if(!l||!n) return;
  var it=[].slice.call(l.children), p=n.querySelector('[data-rvp]'), b=n.querySelectorAll('[data-rv]');
  var still=window.matchMedia&&matchMedia('(prefers-reduced-motion: reduce)').matches;
  function max(){ return l.scrollWidth-l.clientWidth; }
  function left(i){ return it[i].offsetLeft-it[0].offsetLeft; }
  function at(){ if(l.scrollLeft>=max()-4) return it.length-1; var k=0,d=1e9; it.forEach(function(e,i){ var x=Math.abs(left(i)-l.scrollLeft); if(x<d){d=x;k=i;} }); return k; }
  function first(){ var k=0,d=1e9; it.forEach(function(e,i){ var x=Math.abs(left(i)-l.scrollLeft); if(x<d){d=x;k=i;} }); return k; }
  function show(){ var t=(at()+1)+' '+p.getAttribute('data-of')+' '+it.length; if(p.textContent!==t) p.textContent=t; b[0].setAttribute('aria-disabled',l.scrollLeft<=4); b[1].setAttribute('aria-disabled',l.scrollLeft>=max()-4); }
  [].forEach.call(b,function(x){ x.addEventListener('click',function(){
    if(x.getAttribute('aria-disabled')==='true') return;
    var i=Math.max(0,Math.min(it.length-1,first()+(+x.getAttribute('data-rv'))));
    l.scrollTo({left:left(i),behavior:still?'auto':'smooth'});
  }); });
  var w; l.addEventListener('scroll',function(){ clearTimeout(w); w=setTimeout(show,90); },{passive:true});
  window.addEventListener('resize',function(){ n.hidden=max()<8; show(); });
  n.hidden=max()<8; show();
})();
