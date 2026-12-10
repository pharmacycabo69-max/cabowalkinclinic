/* Cabo Walk-In Clinic - shared UI v5 (V19: the phone booking bar appears only when no booking button is on screen): accessible mobile menu, services menu, clinic-hours status, gentle reveal. */
(function(){
  var root=document.documentElement; root.classList.add('js');

  /* V20: first page of this visit (path only), kept in this tab and sent only to our own register with a booking */
  try{if(!sessionStorage.getItem('cwc_entry'))sessionStorage.setItem('cwc_entry',location.pathname.slice(0,100));}catch(e){}

  /* Mobile menu */
  var hdr=document.querySelector('header.top');
  var btn=hdr&&hdr.querySelector('.nav-toggle'), nav=hdr&&hdr.querySelector('nav.main');
  function set(open){
    if(!hdr||!btn) return;
    hdr.classList.toggle('nav-open',open);
    btn.setAttribute('aria-expanded',open?'true':'false');
    var l=btn.querySelector('.nt-label'); if(l) l.textContent=open?(root.lang==='es'?'Cerrar':'Close'):(root.lang==='es'?'Menú':'Menu');
  }
  if(btn&&nav){
    btn.addEventListener('click',function(){ var open=btn.getAttribute('aria-expanded')!=='true'; set(open); if(open){ var a=nav.querySelector('a,button'); a&&a.focus(); } });
    document.addEventListener('click',function(e){ if(hdr.classList.contains('nav-open')&&!hdr.contains(e.target)) set(false); });
    nav.addEventListener('click',function(e){ if(e.target.closest('a')) set(false); });
    window.addEventListener('resize',function(){ if(window.innerWidth>1000) set(false); });
  }

  /* Services menu (disclosure button) */
  var svc=document.querySelector('.nav-svc'), sb=svc&&svc.querySelector('button');
  function svcSet(o){ if(!svc) return; svc.classList.toggle('open',o); sb.setAttribute('aria-expanded',o?'true':'false'); }
  if(sb){
    sb.addEventListener('click',function(e){ e.stopPropagation(); svcSet(!svc.classList.contains('open')); });
    document.addEventListener('click',function(e){ if(!svc.contains(e.target)) svcSet(false); });
  }
  document.addEventListener('keydown',function(e){
    if(e.key!=='Escape') return;
    if(svc&&svc.classList.contains('open')){ svcSet(false); sb.focus(); return; }
    if(hdr&&hdr.classList.contains('nav-open')){ set(false); btn&&btn.focus(); }
  });

  /* Clinic hours status: posted hours only (9:00-23:00 daily, Cabo time). Not a live availability signal. */
  try{
    var now=new Date(new Date().toLocaleString('en-US',{timeZone:'America/Mazatlan'}));
    var m=now.getHours()*60+now.getMinutes(), open=m>=540&&m<1380, es=root.lang==='es';
    var txt=open?(es?'Abierto ahora · hasta las 11 PM':'Open now · until 11 PM'):(es?'Cerrado ahora · abre a las 9 AM':'Closed now · opens 9 AM');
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
