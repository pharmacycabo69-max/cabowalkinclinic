/* Cabo Walk-In Clinic - shared UI v6 (V28.1: navigation panel = mobile sheet + desktop mega menu; V19: the phone booking bar appears only when no booking button is on screen): clinic-hours status, gentle reveal. */
(function(){
  var root=document.documentElement; root.classList.add('js');

  /* V20: first page of this visit (path only), kept in this tab and sent only to our own register with a booking */
  try{if(!sessionStorage.getItem('cwc_entry'))sessionStorage.setItem('cwc_entry',location.pathname.slice(0,100));}catch(e){}

  /* V28.1 navigation panel (#mm): mobile sheet under the header with its own scroll; desktop mega menu from "Services".
     Opening it locks the page scroll; Escape, a second tap, a link, Clara or a booking button close it. */
  var hdr=document.querySelector('header.top'), mm=document.getElementById('mm');
  var tg=[].slice.call(document.querySelectorAll('[aria-controls="mm"]')), nt=hdr&&hdr.querySelector('.nav-toggle');
  function place(){ if(hdr&&mm){ var r=hdr.getBoundingClientRect(); mm.style.setProperty('--mm-top',Math.max(0,Math.round(r.bottom))+'px'); } }
  function isOpen(){ return !!(hdr&&hdr.classList.contains('nav-open')); }
  function set(open){
    if(!hdr||!mm) return;
    if(open) place();
    hdr.classList.toggle('nav-open',open); root.classList.toggle('mm-on',open);
    tg.forEach(function(b){ b.setAttribute('aria-expanded',open?'true':'false'); });
    var l=nt&&nt.querySelector('.nt-label'); if(l) l.textContent=open?(root.lang==='es'?'Cerrar':'Close'):(root.lang==='es'?'Menú':'Menu');
    if(nt) nt.setAttribute('aria-label',open?(root.lang==='es'?'Cerrar menú':'Close menu'):(root.lang==='es'?'Menú':'Menu'));
  }
  if(hdr&&mm&&tg.length){
    tg.forEach(function(b){ b.addEventListener('click',function(e){ e.stopPropagation(); var o=!isOpen(); set(o); if(o){ var f=mm.querySelector('.mm-card'); if(f) try{ f.focus({preventScroll:true}); }catch(x){} } }); });
    document.addEventListener('click',function(e){ if(isOpen()&&!mm.contains(e.target)) set(false); });
    mm.addEventListener('click',function(e){
      var g=e.target.closest('.mm-gh');
      if(g){ var p=g.parentNode, o=!p.classList.contains('open'); p.classList.toggle('open',o); g.setAttribute('aria-expanded',o?'true':'false'); return; }
      if(e.target.closest('a,[data-clara],[data-book]')) set(false);
    });
    window.addEventListener('resize',function(){ if(isOpen()) place(); });
    window.addEventListener('scroll',function(){ if(isOpen()) place(); },{passive:true});
  }
  document.addEventListener('keydown',function(e){
    if(e.key!=='Escape'||!isOpen()) return;
    set(false); var f=window.innerWidth>1000?hdr.querySelector('.mm-btn'):nt; f&&f.focus();
  });

  /* Clinic hours status: posted hours only (9:00-23:00 daily, Cabo time). Not a live availability signal. */
  try{
    var now=new Date(new Date().toLocaleString('en-US',{timeZone:'America/Mazatlan'}));
    var m=now.getHours()*60+now.getMinutes(), open=m>=540&&m<1380, es=root.lang==='es';
    var txt=open?(es?'Abierto · hasta 11 PM':'Open now · until 11 PM'):(es?'Cerrado · abre 9 AM':'Closed now · opens 9 AM');
    document.querySelectorAll('[data-open-status]').forEach(function(el){ el.classList.toggle('is-open',open); var t=el.querySelector('.st'); if(t) t.textContent=txt; });
  }catch(e){}

  /* Gentle reveal on scroll */
  var els=document.querySelectorAll('.rise');
  if('IntersectionObserver' in window&&els.length){
    var io=new IntersectionObserver(function(es){ es.forEach(function(x){ if(x.isIntersecting){ x.target.classList.add('in'); io.unobserve(x.target); } }); },{rootMargin:'0px 0px -8% 0px'});
    els.forEach(function(el){ io.observe(el); });
  } else { els.forEach(function(el){ el.classList.add('in'); }); }

  /* Phone booking bar: shown only while no booking button, price list or form is on screen, so two booking buttons
     are never visible together and the bar never covers the last card of a list. */
  var bar=document.querySelector('.stickybar');
  if(bar){
    var tg=[].slice.call(document.querySelectorAll('main a.btn[data-book],main .ctas,#iv-menu,#group-builder,#group-calc,#cwcb-inline,footer.site'));
    if(!('IntersectionObserver' in window)||!tg.length){ root.classList.add('sb-on'); }
    else {
      var seen=[];
      var bo=new IntersectionObserver(function(xs){
        xs.forEach(function(x){ var i=seen.indexOf(x.target); if(x.isIntersecting){ if(i<0) seen.push(x.target); } else if(i>=0) seen.splice(i,1); });
        root.classList.toggle('sb-on',!seen.length);
      },{threshold:0});
      tg.forEach(function(el){ bo.observe(el); });
    }
  }
})();
