/* track.v8 (V31, 2026-12-26): like v7, and Google Ads never receives value, currency or any field outside the allowlist below (a price can reveal the service). v7: page_path through cwcP, no Meta pixel. */
(function(){
  window.dataLayer=window.dataLayer||[];
  var LABELS={whatsapp_click:'',phone_click:'',booking_submit:'',booking_paid:''}; /* paste Google Ads conversion labels, e.g. 'AW-16881895258/AbC123' */
  /* V28: QA and previews never transmit. Production host only; ?cwc_qa=1 (kept for the tab) turns sending off for testing. */
  var QA=false;try{if(/[?&]cwc_qa=1\b/.test(location.search))sessionStorage.setItem('cwc_qa','1');QA=location.hostname!=='www.cabowalkinclinic.com'||sessionStorage.getItem('cwc_qa')==='1';}catch(e){QA=true;}
  window.cwcQA=QA;
  function ev(n,extra){var x=extra||{};extra={};['link_url','form'].forEach(function(k){if(x[k]!=null)extra[k]=String(x[k]).slice(0,80);});
    var d={event:n,page_path:(typeof cwcP==='function'?cwcP(location.pathname):'/')}; /* V30.1: symptom and condition paths are never sent */for(var k in extra||{})d[k]=extra[k];
    dataLayer.push(d);
    if(QA)return;
    try{if(typeof gtag==='function'){gtag('event',n,d);if(LABELS[n])gtag('event','conversion',{send_to:LABELS[n]});}}catch(e){}
  }
  window.cwcTrack=ev;
  /* attribution: keep ad click ids and UTMs (no personal or health data) for 90 days; sent with the booking so paid deposits can be matched to campaigns */
  try{var q=new URLSearchParams(location.search),keys=['gclid','gbraid','wbraid','utm_source','utm_medium','utm_campaign'],got={};keys.forEach(function(k){var v=q.get(k);if(v)got[k]=v.slice(0,120);});
    var old={};try{old=JSON.parse(localStorage.getItem('cwc_attr')||'{}');}catch(e){}
    if(old.t&&Date.now()-old.t>7776000000)old={};
    /* V13.1: without UTMs, keep only the referring site class (search engine, AI assistant or referral host). Never the full referrer URL, never personal or health data. First touch within 90 days; UTMs and ad click ids always win. */
    if(!Object.keys(got).length&&!old.t){try{var rh=document.referrer?new URL(document.referrer).hostname.replace(/^www\./,''):'';
      if(rh&&!/(^|\.)cabowalkinclinic\.com$/.test(rh)){got.utm_source=/(^|\.)(chatgpt\.com|openai\.com|perplexity\.ai|gemini\.google\.com|copilot\.microsoft\.com|claude\.ai)$/.test(rh)?'ai/'+rh:/(^|\.)google\.[a-z.]+$/.test(rh)?'organic/google':/(^|\.)bing\.com$/.test(rh)?'organic/bing':/(^|\.)duckduckgo\.com$/.test(rh)?'organic/duckduckgo':/(^|\.)yahoo\.[a-z.]+$/.test(rh)?'organic/yahoo':'referral/'+rh.slice(0,60);}}catch(e){}}
    if(Object.keys(got).length){got.t=Date.now();localStorage.setItem('cwc_attr',JSON.stringify(got));}else if(!old.t){localStorage.removeItem('cwc_attr');}}catch(e){}
  document.addEventListener('click',function(e){
    var a=e.target.closest&&e.target.closest('a[href]');if(!a)return;
    var h=a.getAttribute('href')||'';
    /* privacy: never send the prefilled WhatsApp text (may contain health info) to analytics or ads */
    if(/wa\.me|api\.whatsapp\.com/.test(h))ev('whatsapp_click',{link_url:h.split('?')[0]});
    else if(/^tel:/.test(h))ev('phone_click',{link_url:'tel'});
    else if(/maps\.app\.goo\.gl|google\.com\/maps/.test(h))ev('directions_click');
    if(a.hasAttribute('data-book'))ev('booking_start',{});
  },true);
  document.addEventListener('submit',function(e){
    var f=e.target;if(!f||!f.matches)return;
    if(f.matches('[data-booking],.latepoint-form,form[class*="latepoint"]'))ev('booking_submit',{form:f.id||f.className});
  },true);
  document.addEventListener('latepoint:booking_completed',function(){ev('booking_submit');});

  /* V28: booking_paid is sent by /thanks/ only after /api/pay-status confirms the payment (server register, signed Stripe webhook). A visit alone counts nothing. */
})();