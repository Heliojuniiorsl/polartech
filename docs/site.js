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
const prev = $('previous');
const next = $('next-service');
const autoplay = $('autoplay');
let direction = 1;
let paused = reduceMotion.matches;
let inView = false;
let interacting = false;
let rotationTimer;

function scheduleRotation() {
  clearTimeout(rotationTimer);
  if (paused || !inView || document.hidden || interacting ||
      gallery.matches(':focus-within') || document.querySelector('dialog[open]')) return;
  rotationTimer=setTimeout(()=>{
    if (document.querySelector('dialog[open]')) return;
    if (next.disabled) direction=-1;
    if (prev.disabled) direction=1;
    shift(direction);
  },3200);
}
function setPaused(value) {
  paused=value;
  autoplay.hidden=false;
  autoplay.title=paused?'Iniciar animação dos serviços':'Pausar animação dos serviços';
  autoplay.setAttribute('aria-label',autoplay.title);
  autoplay.querySelector('use').setAttribute('href',paused?'#play':'#pause');
  scheduleRotation();
}
function updateGallery() {
  prev.disabled = gallery.scrollLeft < 2;
  next.disabled = gallery.scrollWidth - gallery.clientWidth - gallery.scrollLeft < 3;
  scheduleRotation();
}
function shift(step) {
  direction=step;
  const end=gallery.scrollWidth-gallery.clientWidth;
  const start=gallery.firstElementChild.offsetLeft;
  // No celular, o último cartão pode parar antes do passo completo.
  const stops=[...gallery.children].map(card=>Math.min(end,card.offsetLeft-start));
  if (step<0) stops.reverse();
  const left=stops.find(x=>(x-gallery.scrollLeft)*step>2);
  if (left!==undefined) gallery.scrollTo({left,behavior:reduceMotion.matches?'instant':'smooth'});
  scheduleRotation();
}
prev.addEventListener('click', () => shift(-1));
next.addEventListener('click', () => shift(1));
autoplay.addEventListener('click',()=>setPaused(!paused));
reduceMotion.addEventListener('change',()=>setPaused(reduceMotion.matches));
document.addEventListener('visibilitychange',scheduleRotation);
gallery.addEventListener('pointerenter',()=>{interacting=true;scheduleRotation();});
gallery.addEventListener('pointerleave',()=>{interacting=false;scheduleRotation();});
gallery.addEventListener('focusin',scheduleRotation);
gallery.addEventListener('focusout',()=>queueMicrotask(scheduleRotation));
setPaused(paused);
new IntersectionObserver(([entry])=>{
  inView=entry.intersectionRatio>=0.25;
  scheduleRotation();
},{threshold:0.25}).observe(gallery);
gallery.addEventListener('scroll',updateGallery,{passive:true});
new ResizeObserver(updateGallery).observe(gallery);
updateGallery();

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
const defaults = Object.fromEntries(fields.map(el => [el.id, el.value]));
let selectedService;
let lastService;
// Cada pedido fica só na memória desta página.
const drafts = new Map();
const messages = new Map();
function updateRequired() {
  notes.required = service.value==='outro' || (!need.disabled && need.value==='Outro');
  $('optional').hidden = notes.required;
  notes.setCustomValidity('');
}
need.addEventListener('change',updateRequired);

function configureForm() {
  const entry=services[service.value];
  const isAir=entry.equipment===airOptions;
  const industrial=service.value==='industrial';
  const other=service.value==='outro';
  if (lastService!==service.value) {
    if (lastService) drafts.set(lastService,Object.fromEntries(fields.map(el=>[el.id,el.value])));
    const draft=drafts.get(service.value);
    equipment.replaceChildren(...entry.equipment.map(name => new Option(name,name)));
    for (const option of building.options) {
      option.hidden=industrial && ['Casa','Apartamento','Escritório'].includes(option.value);
      option.disabled=!option.value || option.hidden;
    }
    for (const field of fields) {
      field.setCustomValidity('');
      field.value=draft?.[field.id] ?? (field===equipment ? entry.equipment[0] : defaults[field.id]);
    }
    lastService=service.value;
  }
  for (const [field,visible] of [
    [capacity,isAir], [need,!isAir && !other && !industrial], [company,industrial],
    [size,industrial], [quantity,!industrial && !other], [equipment,!other], [area,!industrial],
    [city,industrial], [district,industrial]
  ]) {
    $(field.id+'-field').hidden=!visible;
    field.disabled=!visible;
  }
  $('equipment-label').textContent=industrial?'Tipo de sistema':isAir?'Modelo do aparelho':'Equipamento';
  nameField.labels[0].textContent=industrial?'Nome do responsável':'Seu nome';
  nameField.placeholder=industrial?'Responsável pelo pedido':'Nome';
  $('customer-field').classList.toggle('wide',industrial);
  $('building-field').classList.toggle('wide',other);
  notes.placeholder=entry.placeholder;
  adjustButtons();
  updateRequired();
}
configureForm();
service.addEventListener('change',configureForm);
window.addEventListener('pageshow', () => {configureForm(); currentSection(); updateGallery();});

document.querySelectorAll('[data-choice]').forEach(card => {
  card.addEventListener('click', () => {
    selectedService = card.dataset.choice;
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
  detail.close();
  service.value=selectedService;
  configureForm();
  if (location.protocol!=='about:' && location.hash!=='#orcamento') location.hash='orcamento';
  else $('orcamento').scrollIntoView({block:'start'});
  service.focus({preventScroll:true});
});
$('industrial-cta').addEventListener('click',()=>{
  service.value='industrial';
  configureForm();
});
$('start-quote').addEventListener('click', () => {
  service.value='instalacao';
  configureForm();
});
document.querySelectorAll('dialog').forEach(d => {
  d.addEventListener('close',scheduleRotation);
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

[nameField,area,city,district,notes].forEach(field=>{
  field.addEventListener('input',()=>field.setCustomValidity(''));
});
function composeMessage() {
  const lines=[
    'Olá, PolarTech! Meu nome é '+nameField.value.trim()+'. Gostaria de solicitar um orçamento.',
    '',
    'Serviço: '+service.selectedOptions[0].textContent
  ];
  if (service.value==='industrial') {
    lines.push('Sistema: '+equipment.value);
    if (company.value.trim()) lines.push('Empresa: '+company.value.trim());
    if (size.value) lines.push('Área aproximada: '+Number(size.value).toLocaleString('pt-BR')+' m²');
  } else if(service.value!=='outro') {
    lines.push('Equipamento: '+equipment.value);
  }
  if (!capacity.disabled) lines.push('Capacidade: '+capacity.value);
  if (!need.disabled) lines.push('Tipo de serviço: '+need.value);
  if(!quantity.disabled) lines.push('Quantidade: '+quantity.value);
  lines.push('Imóvel: '+building.value);
  if (service.value==='industrial') lines.push('Cidade: '+city.value.trim(),'Bairro: '+district.value.trim());
  else lines.push('Local: '+area.value.trim());
  if (notes.value.trim()) lines.push('', 'Detalhes: '+notes.value.trim());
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
  for (const field of [nameField,area,city,district,notes]) {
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
if (remote && location.protocol!=='file:') {
  import('./publicado.mjs').then(mod=>mod.loadPublished(remote.content,remote.dataset.key))
    .catch(()=>console.warn('Conteúdo remoto indisponível. Mantida a versão estática.'));
}
