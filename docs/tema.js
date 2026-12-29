(()=>{
  const html=document.documentElement;
  const system=matchMedia('(prefers-color-scheme: dark)');
  const inPreview=location.protocol==='about:';
  const key=location.pathname.includes('/admin')?'polartech:editor-tema':'polartech:site-tema';
  let chosen;
  try{if(!inPreview)chosen=localStorage.getItem(key);}catch{}
  function update(){
    const theme=chosen||html.dataset.defaultTheme||'claro';
    const dark=theme==='escuro'||(theme==='sistema'&&system.matches);
    html.dataset.theme=dark?'escuro':'claro';
    const btn=document.querySelector('.theme-switch');
    if(!btn)return;
    btn.title=dark?'Usar tema claro':'Usar tema escuro';
    btn.setAttribute('aria-label',btn.title);
    btn.innerHTML='<svg viewBox="0 0 24 24" aria-hidden="true">'+(dark?
      '<circle cx="12" cy="12" r="4"/><path d="M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1.4 1.4m11.2 11.2L19 19M5 19l1.4-1.4M17.6 6.4 19 5"/>':
      '<path d="M20.8 14A9 9 0 0 1 10 3.2a9 9 0 1 0 10.8 10.8Z"/>')+'</svg>';
    const meta=document.querySelector('meta[name=theme-color]');
    if(meta)meta.content=dark?'#0b1930':'#ffffff';
  }
  update();
  document.addEventListener('DOMContentLoaded',()=>{
    update();
    document.querySelector('.theme-switch')?.addEventListener('click',()=>{
      chosen=html.dataset.theme==='escuro'?'claro':'escuro';
      if(!inPreview)try{localStorage.setItem(key,chosen);}catch{}
      update();
    });
  });
  window.addEventListener('polartech-theme',update);
  system.addEventListener('change',update);
})();
