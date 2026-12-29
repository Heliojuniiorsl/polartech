import {validateForms} from './formularios.mjs';
const photos = {
  instalacao: ['instalacao','Técnico posicionando um split na parede'],
  manutencao: ['manutencao','Manômetros conectados à unidade externa do ar-condicionado'],
  limpeza: ['limpeza','Filtro de ar sendo retirado para limpeza'],
  comercial: ['refrigeracao','Expositores refrigerados de um supermercado'],
  domestica: ['geladeira','Geladeira de inox em uma cozinha'],
  camara: ['camara-fria','Evaporador instalado no interior de uma câmara fria']
};
// O cartão industrial reutiliza a seção editável, inclusive em publicações antigas.
export function catalog(data) {
  const cards=data.servicos.map(item=>({...item,photo:photos[item.id]}));
  cards.splice(3,0,{
    id:'industrial',titulo:data.tituloIndustrial,texto:data.textoIndustrial,dica:'',
    photo:['compressores','Três compressores de refrigeração industrial com tubulação amarela',1536,1024]
  });
  return cards;
}
const entities = {'&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;'};
export const esc = s => String(s).replace(/[&<>"']/g, x=>entities[x]);

function str(text, key, max, optional=false){
  if(typeof text!=='string' || (!optional && !text.trim()) || text.length>max || /[\x00-\x08\x0b-\x0c\x0e-\x1f]/.test(text)){
    throw new Error('Confira o campo “'+key+'” (até '+max+' caracteres).');
  }
  return text.trim();
}

function profile(value,network) {
  let input=str(value??'',network,300,true);
  if (!input) return '';
  if (/^pr[eé]via$/i.test(input)) return 'Prévia';
  if (network==='instagram' && /^@?[a-z0-9._]{1,30}$/i.test(input)) {
    input='instagram.com/'+input.replace(/^@/,'');
  }
  const invalid=new Error('Confira o link do perfil em '+network+'.com.');
  let url;
  try { url=new URL(/^https?:\/\//i.test(input)?input:'https://'+input); }
  catch { throw invalid; }
  if (url.username || url.password || url.port || url.hostname.replace(/^(www|m)\./,'')!==network+'.com') throw invalid;
  const path=url.pathname.replace(/\/$/,'');
  const base='https://www.'+network+'.com';
  if (network==='instagram') {
    if (!/^\/[a-z0-9._]{1,30}$/i.test(path) || /^\/(p|reels?|stories|explore|accounts)$/i.test(path)) throw invalid;
  } else if (path==='/profile.php') {
    const id=url.searchParams.get('id');
    if (!id || !/^\d+$/.test(id)) throw invalid;
    return base+path+'?id='+id;
  } else if (!/^\/(?:[a-z0-9._-]+|people\/[^/]+\/\d+|share\/[a-z0-9]+)$/i.test(path) || /\.php$/i.test(path)) throw invalid;
  return base+path+'/';
}

export function normalize(data) {
  if(!data || typeof data!=='object') throw new Error('Conteúdo inválido.');
  const valid={};
  valid.instagram=profile(data.instagram,'instagram');
  valid.facebook=profile(data.facebook,'facebook');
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
  valid.formularios=validateForms(data);
  valid.tituloOrcamento=str(data.tituloOrcamento??"Solicite seu orçamento","Título do orçamento",90);
  valid.tituloServicos=str(data.tituloServicos??"Nossos serviços","Título dos serviços",60);
  valid.tema=["claro","escuro","sistema"].includes(data.tema)?data.tema:"claro";
  return valid;
}

export function fields(x) {
  const values=Object.fromEntries(Object.entries(x).filter(([,v])=>typeof v==='string').map(([k,v])=>[k,esc(v)]));
  values.formularios=x.formularios.map(f=>`<option value="${f.id}" data-model="${f.modelo}" data-fields="${esc(JSON.stringify(f.campos))}">${esc(f.nome)}</option>`).join('\n');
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
  values.redes=['Instagram','Facebook'].map(name=>{
    const id=name.toLowerCase();
    if (!x[id]) return '';
    const label=`<svg aria-hidden="true"><use href="#${id}"/></svg>${name}`;
    if (x[id]==='Prévia') return `<button type="button" data-network="${id}" aria-label="Ver prévia do ${name}" aria-haspopup="dialog">${label}</button>`;
    return `<a href="${esc(x[id])}" target="_blank" rel="noopener noreferrer" aria-label="PolarTech no ${name}">${label}</a>`;
  }).join('');
  return values;
}

export function renderPage(layout,data,config=null) {
  const x=normalize(data);
  const values=fields(x);
  values.remoto=config ? '\n  <meta name="polartech" content="'+esc(config.url)+'" data-key="'+esc(config.key)+'">' : '';
  values.cards=catalog(x).map((item,index)=>{
    const [image,alt,width=764,height=508]=item.photo;
    return `<li>
          <button class="service" type="button" data-choice="${item.id}" data-text="${esc(item.texto)}" data-hint="${esc(item.dica)}" aria-haspopup="dialog" aria-label="${esc(item.titulo)}">
            <span class="photo"><img src="assets/${image}.webp" width="${width}" height="${height}" alt="${alt}"${index>3?' fetchpriority="low"':''}></span>
            <span class="caption">${esc(item.titulo)}<svg aria-hidden="true"><use href="#plus"/></svg></span>
          </button>
        </li>`;
  }).join('\n        ');
  return layout.replace(/{{(\w+)}}/g,(_,key)=>{
    if(!Object.hasOwn(values,key)) throw new Error('Campo ausente no modelo: '+key);
    return values[key];
  });
}
