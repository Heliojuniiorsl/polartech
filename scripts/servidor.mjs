import {createServer} from 'node:http';
import {randomBytes, createHash} from 'node:crypto';
import {readFileSync,writeFileSync,renameSync,rmSync,mkdirSync} from 'node:fs';
import {join,resolve} from 'node:path';
import {fileURLToPath} from 'node:url';
import {spawn} from 'node:child_process';
import {root,render,normalize} from '../src/render.mjs';
import {serveFile,readBody} from './http.mjs';

const digest = data => createHash('sha256').update(data).digest('hex');
const atomic = (file,body) => {
  const tmp=file+'.'+randomBytes(6).toString('hex')+'.tmp';
  try { writeFileSync(tmp,body,{flag:'wx'});renameSync(tmp,file); }
  finally { rmSync(tmp,{force:true}); }
};

export async function start(folder=root) {
  const token=randomBytes(32).toString('hex');
  const file=join(folder,'conteudo.json');
  const html=join(folder,'docs','index.html');
  const state=()=>{
    const raw=readFileSync(file,'utf8');
    return {data:normalize(JSON.parse(raw)),version:digest(raw+readFileSync(html,'utf8'))};
  };
  let host;
  const server=createServer(async (req,res)=>{
    res.setHeader('Cache-Control','no-store');
    res.setHeader('X-Content-Type-Options','nosniff');
    res.setHeader('X-Frame-Options','SAMEORIGIN');
    res.setHeader('Referrer-Policy','no-referrer');
    const out=(status,obj)=>{
      res.writeHead(status,{'Content-Type':'application/json; charset=utf-8'});
      res.end(JSON.stringify(obj));
    };
    if(req.headers.host!==host || (req.headers.origin && req.headers.origin!=='http://'+host)) return out(403,{error:'Origem indisponível.'});
    const path=req.url.split('?')[0];
    try{
      if(['/api/content','/api/preview'].includes(path)){
        if(req.headers.authorization!=='Bearer '+token) return out(403,{error:'Abra o link mostrado no terminal do painel.'});
        if(req.method==='GET' && path==='/api/content') return out(200,state());
        if(req.method!=='POST'||req.headers.origin!=='http://'+host||req.headers['content-type']!=='application/json')return out(403,{error:'Requisição inválida.'});
        const {data,version}=await readBody(req);
        const safe=normalize(data);
        const page=path==='/api/preview' ? render(safe,null) : render(safe);
        if(path==='/api/preview') return out(200,{page});
        if(version!==state().version) return out(409,{error:'Outra edição foi salva. Reabra o painel para conferir as mudanças.'});
        const bak=join(folder,'.recovery');
        mkdirSync(bak,{recursive:true});
        const old=readFileSync(file);
        atomic(join(bak,'conteudo-anterior.json'),old);
        atomic(file,JSON.stringify(safe,null,2)+'\n');
        try {atomic(html,page);} catch(err){atomic(file,old);throw err;}
        return out(200,state());
      }
      if(req.method!=='GET')return out(405,{error:'Método inválido.'});
      serveFile(folder,path,res,out);
    }catch(e){
      out(e.code?500:400,{error:e.code?'Confira as permissões dos arquivos locais.':e.message});
    }
  });
  await new Promise((ok,fail)=>server.once('error',fail).listen(0,'127.0.0.1',ok));
  host='127.0.0.1:'+server.address().port;
  const origin='http://'+host;
  return {server,origin,url:origin+'/admin#'+token};
}

if(process.argv[1] && resolve(process.argv[1])===fileURLToPath(import.meta.url)){
  const {origin,url}=await start();
  console.log('Site local',origin,'\nPainel privado',url,'\nMantenha esta janela aberta e pressione Ctrl+C ao terminar.');
  if(process.argv.includes('--abrir')){
    const cmd=process.platform==='win32'?'explorer.exe':process.platform==='darwin'?'open':'xdg-open';
    const app=spawn(cmd,[url],{detached:true,stdio:'ignore'});
    app.on('error',()=>console.log('Abra o link do painel no navegador.'));
    app.unref();
  }
}
