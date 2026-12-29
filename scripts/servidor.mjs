import {createServer} from 'node:http';
import {randomBytes,createHash,timingSafeEqual} from 'node:crypto';
import {readFileSync,writeFileSync,renameSync,rmSync,mkdirSync} from 'node:fs';
import {join,resolve} from 'node:path';
import {fileURLToPath} from 'node:url';
import {parseEnv} from 'node:util';
import {root,render,normalize} from '../src/render.mjs';
import {serveFile,readBody} from './http.mjs';

const digest=data=>createHash('sha256').update(data).digest();
const atomic=(file,body)=>{
  const tmp=file+'.'+randomBytes(6).toString('hex')+'.tmp';
  try { writeFileSync(tmp,body,{flag:'wx'});renameSync(tmp,file); }
  finally { rmSync(tmp,{force:true}); }
};

function settings(folder) {
  let env={};
  try { env=parseEnv(readFileSync(join(folder,'.env'),'utf8')); }
  catch (e) { if(e.code!=='ENOENT') throw new Error('Não foi possível ler o .env.'); }
  return {...env,...process.env};
}

function credentials(folder) {
  const env=settings(folder);
  const user=env.ADMIN_USER?.trim(), password=env.ADMIN_PASSWORD;
  if(!user || !password?.trim()) return null;
  return digest(JSON.stringify([user,password]));
}

export async function start(folder=root,{port=0,origin:external,host='127.0.0.1'}={}) {
  if(external && (!external.startsWith('https://') || new URL(external).origin!==external))
    throw new Error('ADMIN_ORIGIN deve ser uma origem HTTPS sem barra final.');
  if(!external && host!=='127.0.0.1') throw new Error('Configure ADMIN_ORIGIN antes de expor o servidor.');
  const file=join(folder,'docs','conteudo.json');
  const html=join(folder,'docs','index.html');
  const state=()=>{
    const raw=readFileSync(file,'utf8');
    return {data:normalize(JSON.parse(raw)),version:digest(raw+readFileSync(html,'utf8')).toString('hex')};
  };
  const sessions=new Map();
  const attempts=[];
  let previous=null;
  const cookieName=external?'__Host-polartech':'polartech_local';
  const cookie=(id,seconds)=>cookieName+'='+id+'; Path=/; HttpOnly; SameSite=Strict; Max-Age='+seconds+(external?'; Secure':'');
  const server=createServer(async (req,res)=>{
    const path=req.url.split('?')[0];
    res.setHeader('Cache-Control','no-store');
    res.setHeader('X-Content-Type-Options','nosniff');
    res.setHeader('X-Frame-Options',path.startsWith('/admin')?'DENY':'SAMEORIGIN');
    res.setHeader('Referrer-Policy','no-referrer');
    if(path.startsWith('/admin')) res.setHeader('Content-Security-Policy',"default-src 'self'; object-src 'none'; base-uri 'self'; form-action 'self'; frame-ancestors 'none'; img-src 'self' data:");
    const out=(status,obj)=>{
      res.writeHead(status,{'Content-Type':'application/json; charset=utf-8'});
      res.end(JSON.stringify(obj));
    };
    const fail=(code,error)=>out(code,{error});
    const hostname=req.headers.host;
    const origin=external||'http://'+hostname;
    const allowed=external?[new URL(external).host]:['127.0.0.1:'+port,'localhost:'+port];
    if(!allowed.includes(hostname) || (req.headers.origin && req.headers.origin!==origin)) return fail(403,'Origem inválida.');
    try {
      if(!path.startsWith('/api/')){
        if(req.method!=='GET')return fail(405,'Método inválido.');
        return serveFile(folder,path,res,out,external?'hosted':false);
      }
      const read=req.method==='GET' && path==='/api/content';
      if(!read && (req.method!=='POST'||req.headers.origin!==origin||req.headers['content-type']!=='application/json'))
        return fail(403,'Requisição inválida.');
      const key=req.headers.cookie?.split(/;\s*/).find(v=>v.startsWith(cookieName+'='))?.slice(cookieName.length+1);
      const now=Date.now();
      for(const [id,expiry] of sessions) if(expiry<=now) sessions.delete(id);
      if(path==='/api/logout'){
        sessions.delete(key);
        res.setHeader('Set-Cookie',cookie('',0));
        return out(200,{});
      }
      // Uma troca de credenciais também invalida as sessões já abertas.
      const expected=credentials(folder);
      if(!expected || !previous || !timingSafeEqual(expected,previous)){
        sessions.clear();
        attempts.length=0;
        previous=expected;
      }
      if(!expected) return fail(503,external?'Acesso administrativo ainda não configurado.':'Defina ADMIN_USER e ADMIN_PASSWORD no arquivo .env e salve para entrar.');
      if(path==='/api/login'){
        while(attempts.length && attempts[0]<now-60000)attempts.shift();
        if(attempts.length>=10)return fail(429,'Muitas tentativas. Aguarde um minuto.');
        attempts.push(now);
        const {username,password}=await readBody(req);
        if(typeof username!=='string'||typeof password!=='string'||
          !timingSafeEqual(expected,digest(JSON.stringify([username.trim(),password]))))
          return fail(401,'Login ou senha incorretos.');
        const current=state();
        const id=randomBytes(32).toString('hex');
        sessions.delete(key);
        sessions.set(id,now+3600000);
        attempts.length=0;
        res.setHeader('Set-Cookie',cookie(id,3600));
        return out(200,current);
      }
      if(!sessions.has(key)) return fail(401,'Entre para continuar.');
      if(read) return out(200,state());
      if(!['/api/content','/api/preview'].includes(path)) return fail(404,'Rota indisponível.');
      const {data,version}=await readBody(req);
      if(!sessions.has(key)||sessions.get(key)<=Date.now()) return fail(401,'Entre novamente.');
      const safe=normalize(data);
      if(path==='/api/preview')return out(200,{page:render(safe,null)});
      const page=render(safe);
      if(version!==state().version)return fail(409,'Outra edição foi salva. Reabra o painel para conferir as mudanças.');
      const bak=join(folder,'.recovery');
      mkdirSync(bak,{recursive:true});
      const old=readFileSync(file);
      atomic(join(bak,'conteudo-anterior.json'),old);
      atomic(file,JSON.stringify(safe,null,2)+'\n');
      try {atomic(html,page);} catch(err){atomic(file,old);throw err;}
      return out(200,state());
    }catch(e){
      if(e instanceof SyntaxError || e instanceof TypeError) return fail(400,'Dados inválidos.');
      return e.code ? fail(500,'Confira as permissões dos arquivos do site.') : fail(400,e.message);
    }
  });
  await new Promise((ok,fail)=>server.once('error',fail).listen(port,host,ok));
  port=server.address().port;
  const origin=external||'http://127.0.0.1:'+port;
  return {server,origin,url:origin+'/admin'};
}

if(process.argv[1] && resolve(process.argv[1])===fileURLToPath(import.meta.url)){
  const env=settings(root);
  const {origin,url}=await start(root,{port:Number(env.PORT||3000),origin:env.ADMIN_ORIGIN,host:env.ADMIN_ORIGIN?env.HOST:undefined});
  console.log('Site',origin,'\nPainel',url);
}
