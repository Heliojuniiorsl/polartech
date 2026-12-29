'use strict';

const $ = id => document.getElementById(id);
const phone = () => document.body.dataset.whatsapp;
const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)');
const airOptions = ['Split de parede', 'Cassete', 'Piso-teto', 'Janela', 'Multi split', 'Outro modelo', 'Não sei o modelo'];
const services = {
  instalacao: {
    placeholder: 'O aparelho já foi comprado? Há tubulação no local?',
    equipment: airOptions
  },
  manutencao: {
    placeholder: 'É uma revisão ou o aparelho apresenta algum problema?',
    equipment: airOptions
  },
  limpeza: {
    placeholder: 'Quando foi a última limpeza? Percebeu algum odor?',
    equipment: airOptions
  },
  comercial: {
    placeholder: 'Descreva o equipamento, o serviço desejado e eventuais falhas.',
    equipment: ['Expositor refrigerado', 'Balcão refrigerado', 'Ilha de congelados', 'Freezer comercial', 'Cervejeira', 'Outro equipamento']
  },
  domestica: {
    placeholder: 'Qual é a marca e o modelo? O que está acontecendo?',
    equipment: ['Geladeira', 'Freezer horizontal', 'Freezer vertical', 'Frigobar', 'Outro equipamento']
  },
  camara: {
    placeholder: 'Informe o serviço, as dimensões e a temperatura da câmara, se souber.',
    equipment: ['Câmara de resfriados', 'Câmara de congelados', 'Outro tipo de câmara', 'Não sei informar']
  },
  industrial: {
    placeholder: 'O que será climatizado ou refrigerado? Se souber, informe temperatura desejada e horários de operação.',
    equipment: ['Climatização industrial','Refrigeração industrial','Câmara fria industrial','Preciso de orientação']
  },
  outro: {
    placeholder: 'Qual é o equipamento e de que serviço você precisa?',
    equipment: ['Outro equipamento']
  }
};

const nav = $('nav');
const toggle = document.querySelector('.nav-trigger');
const links = [...nav.querySelectorAll('a')];
const sections = links.map(a => $(a.hash.substring(1)));
if (location.protocol==='about:') {
  // Mantenha a navegação interna dentro do rascunho no iframe do editor.
  document.addEventListener('click',event=>{
    const link=event.target.closest('a[href^="#"]');
    if (!link) return;
    event.preventDefault();
    $(link.hash.slice(1))?.scrollIntoView({block:'start'});
  });
}
function menu(open) {
  toggle.setAttribute('aria-expanded', String(open));
  toggle.setAttribute('aria-label', open ? 'Fechar menu' : 'Abrir menu');
  toggle.querySelector('use').setAttribute('href', open ? '#x' : '#menu');
  nav.classList.toggle('open',open);
}
toggle.addEventListener('click', e => {
  const open=!nav.classList.contains('open');
  menu(open);
  if (open && !e.detail) links[0].focus();
});
document.addEventListener('click', e => {
  if (nav.classList.contains('open') && !toggle.contains(e.target)) menu(false);
});
document.addEventListener('keydown', e => {
  if (e.key==='Escape' && nav.classList.contains('open')) {
    menu(false);
    toggle.focus();
  }
});
document.addEventListener('focusin', e => {
  if (nav.classList.contains('open') && !e.target.closest('.bar')) menu(false);
});
function currentSection() {
  const top = document.querySelector('.bar').getBoundingClientRect().bottom + 40;
  let selected = 0;
  sections.forEach((section,i) => { if (section.getBoundingClientRect().top <= top) selected=i; });
  if (window.innerHeight + scrollY >= document.documentElement.scrollHeight-3) selected = links.length-1;
  links.forEach((a,i) => {
    if (i===selected) a.setAttribute('aria-current','location');
    else a.removeAttribute('aria-current');
  });
}
window.addEventListener('scroll',currentSection,{passive:true});
window.addEventListener('resize',currentSection);
currentSection();

const gallery = $('gallery');
// A posição é medida em cartões, inclusive durante o redimensionamento.
// Quando um item sai por inteiro à esquerda, ele volta à direita da fila.
const slides = [...gallery.children];
let stride = 0;
let position = 0;
let pending = 0;
let lastFrame = 0;
let drag = null;
let keyboardFocus = false;

function drawGallery() {
  position=(position+slides.length)%slides.length;
  slides.forEach((slide,index)=>{
    const wrap=index-position<=-1 ? slides.length : 0;
    slide.style.transform='translate3d('+((wrap-position)*stride)+'px,0,0)';
  });
}
function measureGallery() {
  const gap=parseFloat(getComputedStyle(gallery).columnGap);
  stride=slides[0].getBoundingClientRect().width+gap;
  drawGallery();
}
function animateGallery(now) {
  const elapsed=lastFrame ? Math.min(now-lastFrame,80) : 0;
  lastFrame=now;
  if (!drag && !keyboardFocus) {
    const extra=pending*(1-Math.exp(-elapsed/95));
    pending-=extra;
    position+=elapsed/(reduceMotion.matches ? 10500 : 5600)+extra;
    drawGallery();
  }
  requestAnimationFrame(animateGallery);
}
function shift(step) {
  if (reduceMotion.matches) {
    position+=step;
    drawGallery();
  } else pending+=step;
}
$('previous').addEventListener('click',()=>shift(-1));
$('next-service').addEventListener('click',()=>shift(1));

// O foco por teclado mantém o serviço escolhido visível durante a leitura.
gallery.addEventListener('focusin',event=>{
  keyboardFocus=event.target.matches(':focus-visible');
  if (!keyboardFocus) return;
  pending=0;
  const index=slides.indexOf(event.target.closest('li'));
  const distance=(index-position+slides.length)%slides.length;
  if ((distance+1)*stride>gallery.clientWidth+1) position=index;
  drawGallery();
});
gallery.addEventListener('focusout',()=>{keyboardFocus=false;});
gallery.addEventListener('pointerdown',()=>{keyboardFocus=false;});
gallery.addEventListener('touchstart',event=>{
  if (event.touches.length!==1) { drag=null; return; }
  drag={x:event.touches[0].clientX,position};
  pending=0;
},{passive:true});
gallery.addEventListener('touchmove',event=>{
  if (!drag || !stride) return;
  position=drag.position+(drag.x-event.touches[0].clientX)/stride;
  drawGallery();
},{passive:true});
for (const type of ['touchend','touchcancel']) {
  gallery.addEventListener(type,()=>{drag=null;},{passive:true});
}
gallery.classList.add('loop');
measureGallery();
new ResizeObserver(measureGallery).observe(gallery);
requestAnimationFrame(animateGallery);

const detail = $('service-modal');
const socialModal = $('social-modal');
$('social').addEventListener('click',event=>{
  const button=event.target.closest('button[data-network]');
  if (!button) return;
  const network=button.dataset.network;
  const instagram=network==='instagram';
  socialModal.dataset.network=network;
  socialModal.querySelector('.social-top use').setAttribute('href','#'+network);
  $('social-title').textContent='Prévia do '+button.textContent.trim();
  const cards=[...gallery.querySelectorAll('.service')];
  const photos=instagram ? cards.slice(0,6) : cards.filter(card=>card.dataset.choice==='industrial');
  $('social-photos').replaceChildren(...photos.map(card=>{
    const item=document.createElement('button');
    item.type='button';
    item.setAttribute('aria-label',card.getAttribute('aria-label'));
    item.setAttribute('aria-haspopup','dialog');
    item.append(card.querySelector('img').cloneNode());
    item.onclick=()=>{
      socialModal.close();
      card.click();
    };
    return item;
  }));
  socialModal.showModal();
  socialModal.scrollTop=0;
});
const review = $('review');
const service = $('service');
const equipment = $('equipment');
const capacity = $('capacity');
const notes = $('notes');
const need = $('need');
const size = $('size');
const company = $('company');
const building = $('building');
const form = $('form');
const quantity = $('quantity');
const nameField = $('customer');
const area = $('area');
const city = $('city');
const district = $('district');
const fields = [equipment, quantity, capacity, need, building, company, size, nameField, area, city, district, notes];
const defaults=Object.fromEntries(fields.map(el=>[el.id,el.value]));
const labels=Object.fromEntries(fields.map(el=>[el.id,el.labels[0].firstChild.textContent.trim()]));
const drafts=new Map();
const messages=new Map();
let activeFields=[], lastService, selectedService, started=false;
for(const type of ['input','change','click'])form.addEventListener(type,()=>{started=true;});
const hasService=id=>[...service.options].some(o=>o.value===id);
const model=()=>service.selectedOptions[0]?.dataset.model;

function extraField(def) {
  const box=document.createElement('div');
  box.className='field wide extra';
  const label=document.createElement('label');
  label.htmlFor=def.id;
  const el=document.createElement(def.tipo==='lista'?'select':def.tipo==='descricao'?'textarea':'input');
  el.id=el.name=def.id;
  if(def.tipo==='lista') {
    el.add(new Option('Selecione',''));
    for(const value of def.opcoes.split('\n'))el.add(new Option(value,value));
  } else {
    if(el.tagName==='INPUT')el.type=({numero:'number',telefone:'tel',email:'email',data:'date'})[def.tipo]||'text';
    if(def.tipo==='numero')el.step='any';
    el.maxLength=def.tipo==='descricao'?480:120;
  }
  box.append(label,el);
  form.querySelector('.form-bottom').before(box);
  return el;
}

function updateRequired() {
  const entry=activeFields.find(f=>f.el===notes);
  if(!entry)return;
  notes.required=entry.obrigatorio || (!need.disabled && need.value==='Outro');
  notes.labels[0].querySelector('span').hidden=notes.required;
  notes.setCustomValidity('');
}
need.addEventListener('change',updateRequired);
form.addEventListener('input',event=>event.target.setCustomValidity(''));

function configureForm(force=false) {
  const choice=service.selectedOptions[0];
  form.hidden=!choice;
  if(!choice || (!force && lastService===choice.value))return;
  if(lastService)drafts.set(lastService,new Map(activeFields.map(({el})=>[el.id,el.value])));
  const draft=drafts.get(choice.value);
  const entry=services[model()];
  const industrial=model()==='industrial';
  form.querySelectorAll('.extra').forEach(el=>el.remove());
  equipment.replaceChildren(...entry.equipment.map(name=>new Option(name,name)));
  for(const option of building.options) {
    option.hidden=industrial && ['Casa','Apartamento','Escritório'].includes(option.value);
    option.disabled=!option.value || option.hidden;
  }
  for(const field of fields) {
    field.disabled=true;
    field.setCustomValidity('');
    field.value=field===equipment?entry.equipment[0]:defaults[field.id];
    $(field.id+'-field').hidden=true;
  }
  activeFields=JSON.parse(choice.dataset.fields).map(def=>{
    const el=def.tipo?extraField(def):$(def.id);
    const box=el.closest('.field');
    box.hidden=false;
    box.classList.toggle('wide',Boolean(def.tipo)||el===notes||(el===nameField&&industrial)||(el===building&&model()==='outro'));
    form.querySelector('.form-bottom').before(box);
    el.disabled=false;
    el.required=def.obrigatorio;
    if(draft?.has(el.id))el.value=draft.get(el.id);
    const optional=document.createElement('span');
    optional.textContent=' (opcional)';
    optional.hidden=el.required;
    el.labels[0].replaceChildren(def.nome,optional);
    return {...def,el};
  });
  nameField.placeholder=industrial?'Responsável pelo pedido':'Nome';
  notes.placeholder=entry.placeholder;
  lastService=service.value;
  adjustButtons();
  updateRequired();
}
function refreshForms() {
  const industrial=$('industrial-cta');
  const direct=!hasService('industrial');
  industrial.href=direct?'https://wa.me/'+phone()+'?text='+encodeURIComponent('Olá, PolarTech! Gostaria de solicitar uma avaliação industrial.'):'#orcamento';
  industrial.target=direct?'_blank':'_self';
  industrial.rel='noopener noreferrer';
  if(started && lastService && hasService(lastService)) service.value=lastService;
  configureForm(true);
}
refreshForms();
service.addEventListener('change',()=>configureForm());
window.addEventListener('pageshow',()=>{configureForm(); currentSection(); measureGallery();});

document.querySelectorAll('[data-choice]').forEach(card => {
  card.addEventListener('click', () => {
    selectedService = card.dataset.choice;
    $('choose').hidden=!hasService(selectedService);
    $('direct-choice').hidden=hasService(selectedService);
    if ($('choose').hidden) $('direct-choice').href='https://wa.me/'+phone()+'?text='+encodeURIComponent('Olá, PolarTech! Gostaria de um orçamento para '+card.getAttribute('aria-label')+'.');
    $('detail-photo').src=card.querySelector('img').src;
    $('detail-photo').alt=card.querySelector('img').alt;
    $('detail-title').textContent=card.querySelector('.caption').textContent.trim();
    $('detail-text').textContent=card.dataset.text;
    $('detail-hint').textContent=card.dataset.hint;
    $('detail-hint').hidden=!card.dataset.hint;
    detail.showModal();
    detail.scrollTop = 0;
  });
});
$('choose').addEventListener('click', () => {
  started=true;
  detail.close();
  service.value=selectedService;
  configureForm();
  if (location.protocol!=='about:' && location.hash!=='#orcamento') location.hash='orcamento';
  else $('orcamento').scrollIntoView({block:'start'});
  service.focus({preventScroll:true});
});
$('industrial-cta').addEventListener('click',()=>{
  if (!hasService('industrial'))return;
  started=true;
  service.value='industrial';
  configureForm();
});
$('start-quote').addEventListener('click', () => {
  service.value=service.options[0]?.value||'';
  configureForm();
});
document.querySelectorAll('dialog').forEach(d => {
  d.querySelectorAll('[data-close]').forEach(b => b.addEventListener('click',()=>d.close()));
  d.addEventListener('click', e => { if (e.target === d) d.close(); });
});

function adjustButtons() {
  $('remove').disabled=Number(quantity.value)<=1;
  $('add').disabled=Number(quantity.value)>=999;
}
function adjustQuantity(change) {
  const number = Number(quantity.value);
  quantity.value = Math.max(1,Math.min(999,Math.floor(number)+change));
  adjustButtons();
}
quantity.addEventListener('input',adjustButtons);
$('add').addEventListener('click',()=>adjustQuantity(1));
$('remove').addEventListener('click',()=>adjustQuantity(-1));
adjustButtons();

function composeMessage() {
  const industrial=model()==='industrial';
  const person=activeFields.find(f=>f.el===nameField);
  const personal=person && ['Seu nome','Nome do responsável'].includes(person.nome) && nameField.value.trim();
  const lines=[
    'Olá, PolarTech! '+(personal?'Meu nome é '+personal+'. ':'')+'Gostaria de solicitar um orçamento.',
    '', 'Serviço: '+service.selectedOptions[0].textContent
  ];
  const short={equipment:industrial?'Sistema':'Equipamento',size:'Área aproximada',capacity:'Capacidade',building:'Imóvel',area:'Local',notes:'Detalhes'};
  for(const {el,nome} of activeFields) {
    if((el===nameField&&personal)||!el.value.trim())continue;
    const standard=nome===labels[el.id] || (el===equipment&&['Modelo do aparelho','Tipo de sistema'].includes(nome));
    const label=standard?(short[el.id]||nome):nome;
    const value=el===size?Number(el.value).toLocaleString('pt-BR')+' m²':el.value.trim();
    lines.push(label+': '+value);
  }
  return lines.join('\n');
}
const copyButton=$('copy-message');
const copyLabel=copyButton.querySelector('span');
const message=$('message');
const send=$('submit-whatsapp');
let copyTimer, original;
function resetCopy(){
  clearTimeout(copyTimer);
  copyLabel.textContent='Copiar mensagem';
  $('copy-note').textContent='';
}
function updateLink() {
  resetCopy();
  const valid=Boolean(message.value.trim());
  copyButton.disabled=!valid;
  send.setAttribute('aria-disabled',String(!valid));
  if (valid) send.href='https://wa.me/'+phone()+'?text='+encodeURIComponent(message.value);
  else send.removeAttribute('href');
}
message.addEventListener('input',updateLink);
form.addEventListener('submit', e=>{
  e.preventDefault();
  for (const {el:field} of activeFields) {
    if (!field.disabled && field.required && !field.value.trim()) {
      field.setCustomValidity('Preencha este campo sem usar apenas espaços.');
    }
  }
  if (!form.reportValidity()) return;
  original=composeMessage();
  const edited=messages.get(service.value);
  message.value=edited?.original===original ? edited.text : original;
  updateLink();
  review.showModal();
  review.scrollTop=0;
  message.scrollTop=0;
});
copyButton.addEventListener('click',async ()=>{
  resetCopy();
  let success=false;
  try {
    await navigator.clipboard.writeText(message.value);
    success=true;
  } catch {
    message.select();
    try { success=document.execCommand('copy'); } catch {}
  }
  copyLabel.textContent=success?'Mensagem copiada':'Copie a seleção';
  $('copy-note').textContent=success?'Pedido copiado.':'Selecione e copie o texto do pedido.';
  copyTimer=setTimeout(resetCopy,3200);
});
review.addEventListener('close',()=>{
  resetCopy();
  if(message.value.trim()) messages.set(service.value,{original,text:message.value});
  original='';
  message.value='';
  send.href='https://wa.me/'+phone();
});
form.querySelector('button[type=submit]').disabled=false;
$('year').textContent=String(new Date().getFullYear());

const remote=document.querySelector('meta[name="polartech"]');
if (location.protocol.startsWith('http') && (remote || location.hostname.endsWith('.github.io') || location.pathname.startsWith('/polartech/'))) {
  import('./publicado.mjs').then(mod=>mod.loadPublished(remote?.content,remote?.dataset.key,refreshForms))
    .catch(()=>console.warn('Conteúdo remoto indisponível. Mantida a versão estática.'));
}
