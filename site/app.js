(() => {
  'use strict';
  const BUILD='0.5.0';
  const status=document.getElementById('status');
  const fallback=document.getElementById('fallback');
  const updateButton=document.getElementById('updateButton');
  const buildLabel=document.getElementById('buildLabel');
  const infoButton=document.getElementById('infoButton');
  const statusSheet=document.getElementById('statusSheet');
  const closeSheet=document.getElementById('closeSheet');
  const sheetBackdrop=document.getElementById('sheetBackdrop');

  buildLabel.textContent=`iOS ${BUILD} · GEMINI LIVE NATIVE`;

  // Pet rendering is owned by pet-renderer.js; retain the PWA/update shell.
  const sphere=null;

  function setSheet(open){
    statusSheet.classList.toggle('hidden',!open);
    sheetBackdrop.classList.toggle('hidden',!open);
    infoButton.setAttribute('aria-expanded',String(open));
  }
  infoButton.addEventListener('click',()=>setSheet(infoButton.getAttribute('aria-expanded')!=='true'));
  closeSheet.addEventListener('click',()=>setSheet(false));
  sheetBackdrop.addEventListener('click',()=>setSheet(false));

  window.LOKY_PC4_MOBILE={
    build:BUILD,
    platform:'ios-pwa',
    phase:'gemini-live-native',
    sphereStats:()=>sphere?.stats?.()||null
  };

  async function registerSW(){
    if(!('serviceWorker' in navigator))return;
    try{
      const reg=await navigator.serviceWorker.register('./sw.js',{updateViaCache:'none'});
      // Cuando el Service Worker nuevo toma control, recarga una sola vez para usar la versión nueva.
      let reloaded=false;
      navigator.serviceWorker.addEventListener('controllerchange',()=>{
        if(reloaded)return;reloaded=true;location.reload();
      });
      reg.update().catch(()=>{});
      document.addEventListener('visibilitychange',()=>{
        if(!document.hidden)reg.update().catch(()=>{});
      });
    }catch(error){console.warn('SW',error)}
  }

  async function checkUpdate(){
    try{
      const r=await fetch(`./version.json?t=${Date.now()}`,{cache:'no-store'});
      if(!r.ok)return;
      const data=await r.json();
      const latest=String(data.version||'');
      if(latest && latest!==BUILD){
        updateButton.classList.remove('hidden');
        updateButton.textContent=`ACTUALIZAR ${latest}`;
      }
    }catch{}
  }

  updateButton.addEventListener('click',async()=>{
    updateButton.disabled=true;
    updateButton.textContent='ACTUALIZANDO…';
    try{
      const regs=await navigator.serviceWorker?.getRegistrations?.();
      for(const reg of regs||[])await reg.update().catch(()=>{});
    }finally{location.reload()}
  });

  registerSW();
  checkUpdate();
  setTimeout(checkUpdate,1800);
  setInterval(checkUpdate,30*60*1000);
})();
