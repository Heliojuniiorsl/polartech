import { test } from 'node:test';
import assert from 'node:assert/strict';
import { request as httpRequest } from 'node:http';
import { once } from 'node:events';
import { onlineServer } from '../scripts/online.mjs';
import { publicConfig, readContent, render } from '../src/render.mjs';

const config=publicConfig({SUPABASE_URL:'https://exemplo.supabase.co',SUPABASE_PUBLISHABLE_KEY:'sb_publishable_exemplo_apenas'});
const origin='https://painel.example.org';
test('Integração opcional usa somente chave publicável e o domínio do projeto',()=>{
  assert.throws(()=>onlineServer({origin,config:null}));
  assert.throws(()=>onlineServer({origin:'http://painel.example.org',config}));
  assert.equal(publicConfig({}),null);
  assert.throws(()=>publicConfig({SUPABASE_URL:config.url,SUPABASE_PUBLISHABLE_KEY:'formato-invalido'}));
  assert.throws(()=>publicConfig({SUPABASE_URL:'https://exemplo.supabase.co.example.org',SUPABASE_PUBLISHABLE_KEY:config.key}));
  assert.ok(render(readContent(),config).includes(config.key));
  assert.ok(!render(readContent(),null).includes('name="polartech"'));
});

test('Servidor online com Supabase simulado exige sessão, verifica acesso e publica só o rascunho salvo',async t=>{
  let draft=null, published=null, version=0, permission=true;
  const request=async (url,{headers,body})=>{
    assert.equal(headers.apikey,config.key);
    const payload=body && JSON.parse(body);
    const route=new URL(url).pathname;
    if(route==='/auth/v1/token') return Response.json({access_token:payload.email,expires_in:3600});
    if(route==='/auth/v1/logout') return new Response(null,{status:204});
    const admin=permission && headers.Authorization==='Bearer admin@example.org';
    if(route==='/rest/v1/polartech_conteudo') return Response.json(admin?[{dados:draft,versao:version}]:[]);
    assert.equal(route,'/rest/v1/rpc/polartech_gravar');
    if(!admin) return new Response(null,{status:403});
    if(version!==payload.p_versao) return new Response(null,{status:409});
    if(payload.p_publicar) {
      assert.equal(payload.p_dados,null);
      published=draft;
    } else draft=payload.p_dados;
    return Response.json(++version);
  };
  const server=onlineServer({origin,config,request});
  server.listen(0,'127.0.0.1');
  await once(server,'listening');
  t.after(()=>server.close());
  let cookie='';
  const call=(path,data,source=origin)=>new Promise((resolve,reject)=>{
    const req=httpRequest({hostname:'127.0.0.1',port:server.address().port,path:'/api/'+path,
      method:data?'POST':'GET',headers:{host:new URL(origin).host,origin:source,cookie,'Content-Type':'application/json'}},
      res=>{
        let result='';
        res.setEncoding('utf8').on('data',s=>result+=s);
        res.on('end',()=>resolve({status:res.statusCode,data:JSON.parse(result),set:res.headers['set-cookie']?.[0]}));
      });
    req.on('error',reject);
    req.end(data && JSON.stringify(data));
  });
  assert.equal((await call('content')).status,401);
  assert.equal((await call('publish',{version})).status,401);
  const login=email=>call('login',{email,password:'apenas-teste'});
  const denied=await login('outro@example.org');
  assert.equal(denied.status,403);
  assert.ok(!denied.set);
  const result=await login('admin@example.org');
  assert.equal(result.status,200);
  assert.match(result.set,/HttpOnly; SameSite=Strict; Secure/);
  assert.ok(!JSON.stringify(result.data).includes('admin@example.org'));
  cookie=result.set.split(';')[0];
  const data={...readContent(),chamada:'Prévia de teste'};
  assert.equal((await call('preview',{data},'https://example.net')).status,403);
  assert.equal((await call('content',{version,data:{...data,whatsapp:'inválido'}})).status,400);
  assert.match((await call('preview',{data})).data.page,/Prévia de teste/);
  assert.equal(draft,null);
  assert.equal((await call('content',{version,data})).data.version,1);
  assert.equal(published,null);
  assert.equal((await call('publish',{version:0})).status,409);
  assert.equal((await call('publish',{version,data:readContent()})).status,200);
  assert.deepEqual(published,data);
  permission=false;
  assert.equal((await call('content')).status,403);
  assert.equal((await call('content',{version,data})).status,403);
  assert.equal((await call('publish',{version})).status,403);
  assert.equal((await call('logout',{})).status,200);
  assert.equal((await call('content')).status,401);
});
