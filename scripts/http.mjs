import {readFileSync,existsSync} from 'node:fs';
import {join,extname} from 'node:path';

const types={'.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8','.mjs':'text/javascript; charset=utf-8','.css':'text/css; charset=utf-8','.svg':'image/svg+xml','.webp':'image/webp','.woff2':'font/woff2'};

export async function readBody(req) {
  const buffers=[];let size=0;
  for await (const b of req){
    size+=b.length;
    if(size>80000) throw new Error('Conteúdo acima do limite.');
    buffers.push(b);
  }
  return JSON.parse(Buffer.concat(buffers).toString('utf8'));
}

export function serveFile(folder,path,res,out,online=false) {
  const routes={'/':'docs/index.html','/index.html':'docs/index.html','/site.js':'docs/site.js','/conteudo.mjs':'docs/conteudo.mjs','/publicado.mjs':'docs/publicado.mjs','/estilo.css':'docs/estilo.css','/admin':'docs/admin/index.html','/admin/':'docs/admin/index.html','/admin/painel.js':'docs/admin/painel.js','/admin/painel.css':'docs/admin/painel.css'};
  routes['/formularios.mjs']='docs/formularios.mjs';
  routes['/tema.js']='docs/tema.js';
  routes['/admin/formularios.js']='docs/admin/formularios.js';
  let target=Object.hasOwn(routes,path) ? routes[path] : null;
  if(/^\/assets\/[a-z0-9-]+\.(webp|svg|woff2)$/.test(path)) target='docs'+path;
  if(!target||!existsSync(join(folder,target)))return out(404,{error:'Arquivo indisponível.'});
  let data=readFileSync(join(folder,target));
  if(target==='docs/admin/index.html') data=data.toString('utf8').replace('<body data-pages>',online==='hosted'?'<body data-hosted>':online?'<body data-online>':'<body>');
  res.writeHead(200,{'Content-Type':types[extname(target)]});res.end(data);
}
