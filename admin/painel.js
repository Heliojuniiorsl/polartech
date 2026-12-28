'use strict';
const byId=id=>document.getElementById(id);
const online=document.body.hasAttribute('data-online');
const token=online?'':location.hash.slice(1);
const publish=byId('publish');
if (online) {
  byId('mode').textContent='Editor online';
  byId('save').textContent='Salvar rascunho';
  byId('site').textContent='Ver site';
  byId('help').textContent='A prévia é privada. Salve o rascunho e confira a página antes de publicar. Somente a publicação altera o site online.';
  publish.hidden=false;
}
const form=byId('editor');
const screen=byId('screen');
const targets=['inicio','orcamento','servicos','industrial','duvidas'];
let active=0, saved, draft, version, timer, sequence=0;
function notice(msg,err=false){
  byId('status').textContent=msg;
  byId('status').classList.toggle('error',err);
}
async function call(path,body){
  const response=await fetch('/api/'+path,{
    method:body?'POST':'GET',headers:{...(!online && {Authorization:'Bearer '+token}),'Content-Type':'application/json'},
    body:body?JSON.stringify(body):undefined
  });
  const result=await response.json();
  if (!response.ok) {
    if (online && [401,403].includes(response.status)) {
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
      screen.contentDocument?.getElementById(targets[active])?.scrollIntoView({behavior:'instant'});
    };
    screen.srcdoc=page.replace('<head>','<head><base href="/">');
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
  label.append(el);container.append(label);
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
    draft.servicos.forEach((s,i)=>{
      const group=detail(s.titulo,i===0);
      input(group,s,'titulo','Nome no catálogo',48);
      input(group,s,'texto','Descrição',380);
      input(group,s,'dica','Orientação para o cliente',250,true);
    });
  }else if(active===3){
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
['Início','Contato','Serviços','Industrial','Dúvidas'].forEach((title,i)=>{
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
    notice(!online?'Alterações salvas apenas neste computador.':publishing?'Site publicado. Abra o site para conferir.':'Rascunho salvo. A página pública continua igual.');
  }catch(err){notice(err.message,true);}
  finally{panel.inert=false;}
}
form.addEventListener('submit',e=>{e.preventDefault();save(false);});
publish.onclick=()=>{
  if (!changed() && confirm('Publicar o rascunho salvo para todos os visitantes?')) save(true);
};
window.addEventListener('beforeunload',e=>{if(saved&&changed()){e.preventDefault();e.returnValue=true;}});
function unlock(result) {
  byId('locked').hidden=true;
  byId('access').hidden=true;
  byId('app').hidden=false;
  byId('logout').hidden=!online;
  if (saved && changed()) {
    notice(version===result.version?'Sessão retomada. Revise suas alterações.':'Outra versão foi salva. Copie suas edições antes de recarregar.',true);
    preview();
  } else apply(result);
}
if (online) {
  byId('login').onsubmit=async e=>{
    e.preventDefault();
    byId('auth-note').textContent='Verificando acesso…';
    byId('login').inert=true;
    try {
      const data=await call('login',{email:byId('email').value,password:byId('password').value});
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
call('content').then(unlock).catch(()=>{
  if (online) {
    byId('locked').hidden=true;
    byId('access').hidden=false;
    byId('auth-note').textContent='';
  } else {
    byId('locked').textContent='Para abrir o editor, execute ABRIR-PAINEL.bat ou npm start na pasta do projeto. Use o link privado mostrado no terminal.';
  }
});
