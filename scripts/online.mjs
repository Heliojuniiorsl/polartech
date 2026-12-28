import { createServer } from 'node:http';
import { randomBytes } from 'node:crypto';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { root, render, normalize, readContent, publicConfig } from '../src/render.mjs';
import { readBody, serveFile } from './http.mjs';

class HttpError extends Error {
  constructor(status,message) { super(message); this.status=status; }
}

function supabase({url,key},request) {
  async function call(path,token,body) {
    const headers={apikey:key,'Content-Type':'application/json'};
    if (token) headers.Authorization='Bearer '+token;
    const res=await request(url+path,{
      method:body?'POST':'GET',headers,body:body && JSON.stringify(body),
      signal:AbortSignal.timeout(8000),redirect:'error'
    });
    if (res.ok) return res.status===204 ? null : res.json();
    if (res.status===429) throw new HttpError(429,'Muitas tentativas. Aguarde um pouco.');
    if (res.status===409) throw new HttpError(409,'O rascunho mudou em outra janela. Reabra o editor antes de continuar.');
    if (res.status===401) throw new HttpError(401,'Sessão inválida. Entre novamente.');
    if (res.status===403) throw new HttpError(403,'Conta sem acesso ao painel.');
    if (path.startsWith('/auth/') && res.status===400) throw new HttpError(401,'Confira o e-mail e a senha.');
    throw new HttpError(502,'O serviço está indisponível. Tente novamente.');
  }
  return {
    login:(email,password)=>call('/auth/v1/token?grant_type=password',null,{email,password}),
    logout:token=>call('/auth/v1/logout?scope=local',token,{}),
    async draft(token) {
      const [row]=await call('/rest/v1/polartech_conteudo?estado=eq.rascunho&select=dados,versao',token);
      if (!row) throw new HttpError(403,'Conta sem acesso ao painel.');
      return {data:row.dados ? normalize(row.dados) : readContent(),version:row.versao};
    },
    save:(token,version,data,publish)=>call('/rest/v1/rpc/polartech_gravar',token,{
      p_versao:version, p_dados:data, p_publicar:publish
    })
  };
}

export function onlineServer({origin=process.env.ADMIN_ORIGIN,config=publicConfig(),request=fetch}={}) {
  if (!config || !origin) throw new Error('Painel desativado. Configure config.publica.json e ADMIN_ORIGIN.');
  const address=new URL(origin);
  if (address.protocol!=='https:' || address.origin!==origin) throw new Error('Use a origem HTTPS do painel, sem caminho ou barra final.');
  const api=supabase(config,request);
  const sessions=new Map();
  const attempts=[];
  const cookie=(id,seconds)=>'__Host-polartech='+id+'; Path=/; HttpOnly; SameSite=Strict; Secure; Max-Age='+seconds;
  const server=createServer(async (req,res)=>{
    const path=req.url.split('?')[0];
    res.setHeader('Cache-Control','no-store');
    res.setHeader('Referrer-Policy','no-referrer');
    res.setHeader('X-Content-Type-Options','nosniff');
    res.setHeader('X-Frame-Options',path.startsWith('/admin')?'DENY':'SAMEORIGIN');
    res.setHeader('Content-Security-Policy',"default-src 'self'; base-uri 'self'; frame-ancestors 'self'; object-src 'none'; img-src 'self' data:; form-action 'self'; connect-src 'self' "+config.url);
    const out=(status,obj)=>{
      res.writeHead(status,{'Content-Type':'application/json; charset=utf-8'});
      res.end(JSON.stringify(obj));
    };
    try {
      if (req.headers.host!==address.host || (req.headers.origin && req.headers.origin!==origin)) {
        return out(403,{error:'Origem inválida.'});
      }
      if (!path.startsWith('/api/')) {
        if (req.method!=='GET') return out(405,{error:'Método inválido.'});
        return serveFile(root,path,res,out,true);
      }
      const read=req.method==='GET' && path==='/api/content';
      if (!read && (req.method!=='POST' || req.headers.origin!==origin || req.headers['content-type']!=='application/json')) {
        return out(403,{error:'Requisição inválida.'});
      }
      const id=req.headers.cookie?.match(/(?:^|;\s*)__Host-polartech=([a-f0-9]{64})(?:;|$)/)?.[1];
      const session=sessions.get(id);
      let body;
      if (!read) {
        try { body=await readBody(req); }
        catch { return out(400,{error:'Requisição inválida.'}); }
        if (!body || typeof body!=='object') return out(400,{error:'Dados ausentes.'});
      }
      if (path==='/api/login') {
        const now=Date.now();
        while (attempts.length && attempts[0]<now-60000) attempts.shift();
        if (attempts.length>=15) return out(429,{error:'Aguarde um minuto antes de tentar novamente.'});
        attempts.push(now);
        const {email,password}=body;
        if(typeof email!=='string' || typeof password!=='string' || !email.trim() || !password) return out(400,{error:'Informe e-mail e senha.'});
        const {access_token:token,expires_in:ttl}=await api.login(email.trim(),password);
        if(!token || !(ttl>0)) throw new HttpError(401,'Não foi possível iniciar a sessão.');
        const state=await api.draft(token);
        const key=randomBytes(32).toString('hex');
        const seconds=Math.min(ttl,3600);
        sessions.delete(id);
        sessions.set(key,{token,expires:now+seconds*1000});
        res.setHeader('Set-Cookie',cookie(key,seconds));
        return out(200,state);
      }
      if (path==='/api/logout') {
        sessions.delete(id);
        res.setHeader('Set-Cookie',cookie('',0));
        if(session) await api.logout(session.token).catch(()=>{});
        return out(200,{});
      }
      if (!session || session.expires<=Date.now()) return out(401,{error:'Entre para continuar.'});
      const {token}=session;
      if (read) return out(200,await api.draft(token));
      if (path==='/api/preview') {
        await api.draft(token);
        return out(200,{page:render(body.data,null)});
      }
      if (!['/api/content','/api/publish'].includes(path)) return out(404,{error:'Rota indisponível.'});
      const {version}=body;
      if(!Number.isSafeInteger(version)) return out(400,{error:'Versão inválida.'});
      const publish=path==='/api/publish';
      const data=publish ? (await api.draft(token)).data : normalize(body.data);
      const next=await api.save(token,version,publish ? null : data,publish);
      return out(200,{data,version:next});
    } catch (e) {
      if (e instanceof HttpError) return out(e.status,{error:e.message});
      if (e.name==='Error' && !e.code) return out(400,{error:e.message});
      return out(502,{error:'Não foi possível concluir a operação. Verifique a conexão.'});
    }
  });
  const cleanup=setInterval(()=>{
    for (const [key,value] of sessions) if (value.expires<=Date.now()) sessions.delete(key);
  },60000);
  cleanup.unref();
  server.on('close',()=>clearInterval(cleanup));
  return server;
}

if (process.argv[1] && resolve(process.argv[1])===fileURLToPath(import.meta.url)) {
  const server=onlineServer();
  server.listen(Number(process.env.PORT || 3000),process.env.HOST || '127.0.0.1',()=>{
    console.log('Painel online em '+process.env.ADMIN_ORIGIN+'/admin');
  });
}
