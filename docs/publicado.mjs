import { catalog, fields, normalize } from './conteudo.mjs';

export async function loadPublished(url, key,refreshForms) {
  const endpoint=url ? url+'/rest/v1/polartech_conteudo?estado=eq.publicado&select=dados' : 'conteudo.json';
  const response=await fetch(endpoint,{
    headers:key?{apikey:key}:{},cache:'no-store',credentials:'omit',referrerPolicy:'no-referrer',
    signal:AbortSignal.timeout(4000)
  });
  if (!response.ok) throw new Error('Falha de leitura.');
  const result=await response.json();
  const row=url?result[0]:{dados:result};
  if (!row?.dados) return;
  const data=normalize(row.dados);
  const values=fields(data);
  const find=selector=>document.querySelector(selector);
  // Uma resposta lenta não deve mudar a conversa que já está em revisão.
  const dialog=find('dialog[open]');
  if (dialog) await new Promise(done=>dialog.addEventListener('close',done,{once:true}));
  document.body.dataset.whatsapp=data.whatsapp;
  find('#titulo').firstChild.textContent=data.chamada;
  find('#titulo span').textContent=data.destaque;
  find('.lead p').textContent=data.descricao;
  find('.social-bio p').textContent=data.descricao;
  find('#start-quote span').textContent=data.botao;
  find('#industrial-title').textContent=data.tituloIndustrial;
  find('.industrial-copy p').textContent=data.textoIndustrial;
  find('#industrial-cta span').textContent=data.chamadaIndustrial;
  find('#servicos-titulo').textContent=data.tituloServicos;
  find('#pedido-titulo').textContent=data.tituloOrcamento;
  document.documentElement.dataset.defaultTheme=data.tema;
  window.dispatchEvent(new Event('polartech-theme'));
  find('#service').innerHTML=values.formularios;
  refreshForms();
  find('#warranty').hidden=!data.garantia;
  find('meta[name=description]').content='PolarTech Refrigeração Comercial. '+data.descricao;
  find('meta[property="og:description"]').content=data.descricao;
  // Os fragmentos usam o mesmo escape HTML que o gerador estático.
  find('#coverage').innerHTML=values.atendimento;
  find('#social').innerHTML=values.redes;
  find('.questions').innerHTML=values.faq;
  for (const card of catalog(data)) {
    const el=find('[data-choice="'+card.id+'"]');
    el.dataset.text=card.texto;
    el.dataset.hint=card.dica;
    el.setAttribute('aria-label',card.titulo);
    el.querySelector('.caption').firstChild.textContent=card.titulo;
  }
  for (const link of document.querySelectorAll('a[href^="https://wa.me/"]')) {
    link.href='https://wa.me/'+data.whatsapp+link.search;
  }
  for (const selector of ['.direct a','.foot-phone']) find(selector).lastChild.textContent=values.telefone;
  find('.direct a').setAttribute('aria-label','Conversar pelo WhatsApp no número '+values.telefone);
  find('.destination').textContent='PolarTech · '+values.telefone;
}
