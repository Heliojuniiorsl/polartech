import {normalize, renderPage} from '../conteudo.mjs';
import {drawForms} from './formularios.js';
const byId=id=>document.getElementById(id);
const online=document.body.hasAttribute('data-online');
const pages=document.body.hasAttribute('data-pages');
const hosted=document.body.hasAttribute('data-hosted');
const storageKey='polartech:rascunho:'+location.pathname;
const baseURL=new URL('./',document.baseURI);
let layout;
if (pages) {
  byId('subtitle').textContent='Rascunho neste navegador. Só a publicação no GitHub altera o site para todos.';
  byId('help').textContent='As alterações salvas ficam neste navegador. Exporte uma cópia para usar em outro aparelho.';
  byId('save').textContent='Salvar rascunho';
  byId('export').hidden=false;
  byId('github').hidden=false;
}
if(hosted)byId('help').textContent='Salvar atualiza o site hospedado neste servidor.';

const publish=byId('publish');
if (online) {
  byId('email').type='email';byId('username-label').textContent='E-mail';
  byId('mode').textContent='Editor online';
  byId('save').textContent='Salvar rascunho';
  byId('site').textContent='Ver site';
  byId('help').textContent='A prévia é privada. Salve o rascunho e confira a página antes de publicar. Somente a publicação altera o site online.';
  publish.hidden=false;
}
const form=byId('editor');
const screen=byId('screen');
const targets=['inicio','orcamento','orcamento','servicos','industrial','duvidas'];
let active=0, saved, draft, version, timer, sequence=0;
function notice(msg,err=false){
  byId('status').textContent=msg;
  byId('status').classList.toggle('error',err);
}
async function call(path,body){
  if(pages) {
    if(path==='preview')return {page:renderPage(layout,body.data)};
    const local=JSON.parse(localStorage.getItem(storageKey)||'null');
    if(!body) {
      const response=await fetch('admin/modelo.txt',{cache:'no-store'});
      if(!response.ok)throw new Error('Não foi possível carregar o modelo.');
      layout=await response.text();
      if(local)return {data:normalize(local.data),version:local.version};
      return {data:await published(),version:null};
    }
    if((local?.version??null)!==body.version)throw new Error('Outra aba salvou alterações. Recarregue para conferir.');
    const result={data:normalize(body.data),version:crypto.randomUUID()};
    localStorage.setItem(storageKey,JSON.stringify(result));
    return result;
  }
  const response=await fetch('/api/'+path,{
    method:body?'POST':'GET',headers:{'Content-Type':'application/json'},
    body:body?JSON.stringify(body):undefined
  });
  const result=await response.json();
  if (!response.ok) {
    if ([401,403,503].includes(response.status)) {
      byId('access').hidden=false;
      byId('app').hidden=true;
      byId('locked').hidden=true;
      byId('auth-note').textContent=result.error;
    }
    throw new Error(result.error);
  }
  return result;
}
const changed=()=>JSON.stringify(saved)!==JSON.stringify(draft);
function schedule(){
  byId('undo').disabled=!changed();
  publish.disabled=changed() || !version;
  sequence++;
  notice(changed()?'Há alterações sem salvar.':'');
  clearTimeout(timer);
  timer=setTimeout(()=>preview(),420);
}
async function preview(show=false){
  const ticket=++sequence;
  try{
    const {page}=await call('preview',{data:draft});
    if(sequence!==ticket)return;
    screen.onload=()=>{
      const previewDoc=screen.contentDocument;
      if(active===2 && previewDoc){
        const service=previewDoc.getElementById('service');
        const model=form.querySelector('select[aria-label="Formulário para editar"]');
        if(model && service){
          service.value=model.value;
          service.dispatchEvent(new Event('change'));
        }
      }
      // Rolar apenas a prévia mantém o campo de edição visível no celular.
      const target=previewDoc?.getElementById(targets[active]);
      if(target){
        const view=screen.contentWindow;
        const bar=parseFloat(view.getComputedStyle(previewDoc.documentElement).scrollPaddingTop)||0;
        view.scrollTo({top:view.scrollY+target.getBoundingClientRect().top-bar,behavior:'instant'});
      }
    };
    screen.srcdoc=page.replace('<head>',()=>'<head><base href="'+baseURL.href+'">');
    if(show)screen.parentElement.scrollIntoView({block:'center'});
  }catch(err){if(ticket===sequence)notice(err.message,true);}
}
function input(container,data,key,title,max,optional=false){
  const label=document.createElement('label');
  label.className='field';
  label.textContent=title+(optional?' (opcional)':'');
  const el=document.createElement(max>120 && !['instagram','facebook'].includes(key)?'textarea':'input');
  if(el.tagName==='TEXTAREA')el.rows=max>280?4:3;
  el.value=data[key];el.maxLength=max;el.required=!optional;
  el.addEventListener('input',()=>{
    data[key]=el.value;
    if(container.tagName==='DETAILS' && ['pergunta','titulo'].includes(key)) {
      container.querySelector('summary').textContent=el.value || title;
    }
    schedule();
  });
  label.append(el);container.append(label);return el;
}
function detail(text,open){
  const row=document.createElement('details');
  const summary=document.createElement('summary');
  summary.textContent=text;row.open=open;row.append(summary);form.append(row);
  return row;
}
function draw(){
  form.replaceChildren();
  [...byId('categories').children].forEach((el,i)=>el.setAttribute('aria-pressed',String(i===active)));
  const field=(...args)=>input(form,draft,...args);
  if(active===0){
    field('chamada','Título',36);
    field('destaque','Linha em azul',32);
    field('descricao','Texto de apresentação',170);
    field('botao','Botão de orçamento',35);
    field('tituloServicos','Título dos serviços',60);
    field('tituloOrcamento','Título do orçamento',90);
    const label=document.createElement('label');
    label.className='field';label.textContent='Tema padrão do site';
    const theme=document.createElement('select');
    for(const [key,name] of Object.entries({claro:'Claro',escuro:'Escuro',sistema:'Seguir o dispositivo'}))theme.add(new Option(name,key));
    theme.value=draft.tema;
    theme.onchange=()=>{draft.tema=theme.value;schedule();};
    label.append(theme);form.append(label);
  }else if(active===1){
    field('whatsapp','WhatsApp com DDD',26);
    field('instagram','Instagram · @ ou link do perfil',300,true);
    field('facebook','Facebook · link da página',300,true);
    const help=document.createElement('p');
    help.className='help';
    help.textContent='Use “Prévia” para exibir uma amostra no site, informe o perfil oficial ou deixe em branco para ocultar a rede.';
    form.append(help);
    field('regiao','Região atendida',150,true);
    field('horario','Horário de atendimento',130,true);
  }else if(active===2){
    drawForms(form,draft,input,schedule,preview);
  }else if(active===3){
    draft.servicos.forEach((s,i)=>{
      const group=detail(s.titulo,i===0);
      input(group,s,'titulo','Nome no catálogo',48);
      input(group,s,'texto','Descrição',380);
      input(group,s,'dica','Orientação para o cliente',250,true);
    });
  }else if(active===4){
    field('tituloIndustrial','Título da seção',60);
    field('textoIndustrial','Descrição',370);
    field('chamadaIndustrial','Botão industrial',40);
  }else{
    field('garantia','Resposta sobre garantia',450,true);
    draft.duvidas.forEach((q,i)=>{
      const group=detail(q.pergunta,i===0);
      input(group,q,'pergunta','Pergunta',150);
      input(group,q,'resposta','Resposta',550);
      if (draft.duvidas.length>1) {
        const remove=document.createElement('button');
        remove.type='button';remove.className='remove';remove.textContent='Remover pergunta';
        remove.onclick=()=>{
          if (!confirm('Remover esta pergunta?')) return;
          draft.duvidas.splice(i,1);draw();schedule();
        };
        group.append(remove);
      }
    });
    if (draft.duvidas.length<12) {
      const add=document.createElement('button');
      add.type='button';add.textContent='+ Adicionar pergunta';
      add.onclick=()=>{
        draft.duvidas.push({pergunta:'',resposta:''});
        draw();schedule();
        const group=[...form.querySelectorAll('details')].at(-1);
        group.open=true;group.querySelector('textarea').focus();
      };
      form.append(add);
    }
  }
  byId('undo').disabled=!changed();
  publish.disabled=changed() || !version;
}
['Início','Contato','Formulários','Serviços','Industrial','Dúvidas'].forEach((title,i)=>{
  const b=document.createElement('button');b.type='button';b.textContent=title;
  b.onclick=()=>{active=i;draw();preview()};
  byId('categories').append(b);
});
byId('undo').onclick=()=>{
  if(changed()&&!confirm('Descartar todas as alterações ainda não salvas?'))return;
  draft=structuredClone(saved);draw();notice('Edição desfeita.');preview();
};
byId('update').onclick=()=>preview(true);
for(const key of ['large','small'])byId(key).onclick=()=>{
  screen.classList.toggle('narrow',key==='small');
  for(const option of ['large','small'])byId(option).setAttribute('aria-pressed',String(option===key));
};
function apply(result){
  saved=result.data;draft=structuredClone(saved);version=result.version;
  draw();preview();
}
async function save(publishing) {
  const panel=byId('app');
  clearTimeout(timer);
  sequence++;
  panel.inert=true;
  try{
    apply(await call(publishing?'publish':'content',publishing?{version}:{data:draft,version}));
    notice(pages?'Rascunho salvo neste navegador.':hosted?'Site atualizado no servidor.':!online?'Alterações salvas apenas neste computador.':publishing?'Site publicado. Abra o site para conferir.':'Rascunho salvo. A página pública continua igual.');
  }catch(err){notice(err.message,true);}
  finally{panel.inert=false;}
}
form.addEventListener('invalid',e=>{
  const panel=e.target.closest('details');
  if(panel)panel.open=true;
},true);
form.addEventListener('submit',e=>{e.preventDefault();save(false);});
publish.onclick=()=>{
  if (!changed() && confirm('Publicar o rascunho salvo para todos os visitantes?')) save(true);
};
window.addEventListener('beforeunload',e=>{if(saved&&changed()){e.preventDefault();e.returnValue=true;}});
function unlock(result) {
  byId('locked').hidden=true;
  byId('access').hidden=true;
  byId('app').hidden=false;
  byId('logout').hidden=pages;
  if (saved && changed()) {
    notice(version===result.version?'Sessão retomada. Revise suas alterações.':'Outra versão foi salva. Copie suas edições antes de recarregar.',true);
    preview();
  } else apply(result);
}
if (!pages) {
  byId('login').onsubmit=async e=>{
    e.preventDefault();
    byId('auth-note').textContent='Verificando acesso…';
    byId('login').inert=true;
    try {
      const data=await call('login',{[online?'email':'username']:byId('email').value,password:byId('password').value});
      unlock(data);
    } catch (error) {
      byId('auth-note').textContent=error.message;
    } finally {
      byId('password').value='';
      byId('login').inert=false;
    }
  };
  byId('logout').onclick=async ()=>{
    if (saved && changed() && !confirm('Sair e descartar alterações ainda não salvas?')) return;
    try {
      await call('logout',{});
      saved=null;
      location.reload();
    } catch {notice('Não foi possível sair. Confira sua conexão.',true);}
  };
}
async function published(){
  const response=await fetch('conteudo.json',{cache:'no-store'});
  if(!response.ok)throw new Error('Não foi possível carregar o site publicado.');
  return normalize(await response.json());
}
if(pages){
  function download(){
    try{
      const data=JSON.stringify(normalize(draft),null,2)+'\n';
      const url=URL.createObjectURL(new Blob([data],{type:'application/json'}));
      const a=document.createElement('a');a.href=url;a.download='conteudo.json';a.click();
      setTimeout(()=>URL.revokeObjectURL(url),10000);
      notice('Arquivo de conteúdo exportado.');
    }catch(err){notice(err.message,true);}
  }
  byId('export').onclick=download;
  byId('download').onclick=download;
  byId('github').onclick=()=>{
    byId('transfer').hidden=!byId('transfer').hidden;
    byId('github').setAttribute('aria-expanded',String(!byId('transfer').hidden));
  };
  byId('import').onclick=()=>byId('load-file').click();
  byId('load-file').onchange=async event=>{
    const file=event.target.files[0];
    if(!file)return;
    try{
      if(file.size>4000000)throw new Error('Arquivo muito grande.');
      const data=normalize(JSON.parse(await file.text()));
      if(!confirm('Substituir a edição em andamento pelo conteúdo importado?'))return;
      draft=data;draw();schedule();
    }catch{notice('Escolha um arquivo conteudo.json válido.',true);}
    finally{event.target.value='';}
  };
  byId('reset').onclick=async()=>{
    if(!confirm('Apagar o rascunho deste navegador e recuperar a versão publicada?'))return;
    try{
      const data=await published();
      localStorage.removeItem(storageKey);
      apply({data,version:null});notice('Versão publicada restaurada.');
    }catch(err){notice(err.message,true);}
  };
}
call('content').then(unlock).catch(error=>{
  if (!pages && !byId('access').hidden){
    if(byId('auth-note').textContent==='Entre para continuar.')byId('auth-note').textContent='';
  } else {
    byId('locked').textContent='Não foi possível carregar o editor. '+error.message;
  }
});
