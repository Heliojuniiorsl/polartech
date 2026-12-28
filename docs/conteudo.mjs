export const photos = {
  instalacao: ['instalacao','Técnico posicionando um split na parede'],
  manutencao: ['manutencao','Manômetros conectados à unidade externa do ar-condicionado'],
  limpeza: ['limpeza','Filtro de ar sendo retirado para limpeza'],
  comercial: ['refrigeracao','Expositores refrigerados de um supermercado'],
  domestica: ['geladeira','Geladeira de inox em uma cozinha'],
  camara: ['camara-fria','Evaporador instalado no interior de uma câmara fria']
};
const entities = {'&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;'};
export const esc = s => String(s).replace(/[&<>"']/g, x=>entities[x]);

function str(text, key, max, optional=false){
  if(typeof text!=='string' || (!optional && !text.trim()) || text.length>max || /[\x00-\x08\x0b-\x0c\x0e-\x1f]/.test(text)){
    throw new Error('Confira o campo “'+key+'” (até '+max+' caracteres).');
  }
  return text.trim();
}

export function normalize(data) {
  if(!data || typeof data!=='object') throw new Error('Conteúdo inválido.');
  const valid={};
  for(const [key,max] of Object.entries({chamada:36,destaque:32,descricao:170,botao:35,regiao:150,horario:130,tituloIndustrial:60,textoIndustrial:370,chamadaIndustrial:40,garantia:450})){
    valid[key]=str(data[key],key,max,['regiao','horario','garantia'].includes(key));
  }
  const digits=str(data.whatsapp,'WhatsApp',26).replace(/[() +.-]/g,'');
  valid.whatsapp=/^[1-9]\d9\d{8}$/.test(digits)?'55'+digits:digits;
  if(!/^55[1-9]\d9\d{8}$/.test(valid.whatsapp)) throw new Error('Informe um celular brasileiro com DDD e nove dígitos.');
  if (!Array.isArray(data.servicos) || data.servicos.length!==6) throw new Error('São necessários seis serviços.');
  valid.servicos=Object.keys(photos).map(id=>{
    const card=data.servicos.find(item=>item?.id===id);
    if(!card) throw new Error('Falta o serviço '+id);
    return {id,titulo:str(card.titulo,'Título do serviço',48),texto:str(card.texto,'Descrição do serviço',380),dica:str(card.dica,'Orientação',250,true)};
  });
  if(!Array.isArray(data.duvidas)||data.duvidas.length<1||data.duvidas.length>12) throw new Error('Mantenha de 1 a 12 perguntas.');
  valid.duvidas=data.duvidas.map(item=>({
    pergunta:str(item?.pergunta,'Pergunta',150),resposta:str(item?.resposta,'Resposta',550)
  }));
  return valid;
}

export function fields(x) {
  const values=Object.fromEntries(Object.entries(x).filter(([,v])=>typeof v==='string').map(([k,v])=>[k,esc(v)]));
  values.telefone=x.whatsapp.replace(/^55(\d\d)(\d{5})(\d{4})$/, '($1) $2-$3');
  values.atendimento=[x.regiao,x.horario].some(Boolean)
    ? '<div class="coverage">'+[x.regiao,x.horario].filter(Boolean).map(v=>'<p>'+esc(v)+'</p>').join('')+'</div>' : '';
  const faqs=x.duvidas.slice();
  if(x.garantia) faqs.splice(Math.min(faqs.length,3),0,{pergunta:'O serviço tem garantia?',resposta:x.garantia});
  values.faq=faqs.map(q=>`<details name="faq">
          <summary>${esc(q.pergunta)}</summary>
          <p>${esc(q.resposta)}</p>
        </details>`).join('\n        ');
  values.semGarantia=x.garantia ? '' : ' hidden';
  return values;
}
