// Interface real em duas sessões isoladas com respostas Supabase simuladas, sem rede externa.
const {test}=require('node:test');
const assert=require('node:assert/strict');
const {chromium}=require('playwright');
const {once}=require('node:events');
const {request}=require('node:http');

test('Painel online e site em sessões separadas com Supabase simulado',async t=>{
  const {onlineServer}=await import('../scripts/online.mjs');
  const {render,readContent}=await import('../src/render.mjs');
  const config={url:'https://teste.supabase.co',key:'sb_publishable_somente_teste'};
  const origin='https://painel.example.org';
  let version=0, draft=null, published=null, offline=false;
  const server=onlineServer({origin,config,request:async (url,{headers,body})=>{
    const input=body && JSON.parse(body);
    if(url.includes('/auth/v1/token')) return Response.json({access_token:input.email,expires_in:300});
    if(url.includes('/auth/v1/logout')) return new Response(null,{status:204});
    if(headers.Authorization!=='Bearer admin@example.org') return Response.json([]);
    if(!body) return Response.json([{dados:draft,versao:version}]);
    if(input.p_publicar) published=draft;
    else draft=input.p_dados;
    return Response.json(++version);
  }});
  server.listen(0,'127.0.0.1');
  await once(server,'listening');
  let browser;
  t.after(async()=>{await browser?.close();server.close();});
  browser=await chromium.launch({channel:process.env.BROWSER_CHANNEL||undefined});
  async function session(){
    const page=await browser.newPage({viewport:{width:390,height:840},reducedMotion:'reduce'});
    page.setDefaultTimeout(7000);
    await page.route('**/*',async route=>{
      const r=route.request(), target=new URL(r.url());
      if(target.origin===config.url) {
        assert.equal(target.searchParams.get('estado'),'eq.publicado');
        if(offline) return route.abort();
        return route.fulfill({json:published?[{dados:published}]:[],headers:{'Access-Control-Allow-Origin':origin,'Access-Control-Allow-Headers':'apikey'}});
      }
      if(target.origin!==origin) return route.abort();
      if(target.pathname==='/') return route.fulfill({body:render(readContent(),config),contentType:'text/html; charset=utf-8'});
      const headers=await r.allHeaders();
      const response=await new Promise((resolve,reject)=>{
        const req=request({hostname:'127.0.0.1',port:server.address().port,method:r.method(),path:target.pathname,
          headers:{host:target.host,origin,cookie:headers.cookie||'','content-type':headers['content-type']||''}},
          res=>{
            const parts=[];
            res.on('data',b=>parts.push(b));
            res.on('end',()=>resolve({status:res.statusCode,headers:{
              'content-type':res.headers['content-type'],'content-security-policy':res.headers['content-security-policy'],
              ...(res.headers['set-cookie'] && {'set-cookie':res.headers['set-cookie'][0]})
            },body:Buffer.concat(parts)}));
          });
        req.on('error',reject);
        req.end(r.postData());
      });
      await route.fulfill(response);
    });
    return page;
  }
  const admin=await session();
  const site=await session();
  await admin.goto(origin+'/admin');
  const login=async email=>{
    await admin.fill('#email',email);
    await admin.fill('#password','teste-simulado');
    await admin.click('#login button');
  };
  await login('visitante@example.org');
  await admin.waitForFunction(()=>document.querySelector('#auth-note').textContent.includes('sem acesso'));
  await login('admin@example.org');
  await admin.locator('#editor input').first().fill('Edição online');
  await admin.getByRole('button',{name:'Contato'}).click();
  await admin.getByLabel('WhatsApp com DDD').fill('61999990001');
  await admin.click('#save');
  await admin.waitForFunction(()=>document.querySelector('#status').textContent.includes('Rascunho salvo'));
  await admin.frameLocator('#screen').locator('#titulo',{hasText:'Edição online'}).waitFor();
  await site.goto(origin);
  await site.waitForLoadState('networkidle');
  assert.doesNotMatch(await site.innerText('#titulo'),/Edição online/);
  admin.once('dialog',d=>d.accept());
  await admin.click('#publish');
  await admin.waitForFunction(()=>document.querySelector('#status').textContent.includes('Site publicado'));
  await site.reload();
  await site.locator('#titulo',{hasText:'Edição online'}).waitFor();
  assert.equal(await site.getAttribute('body','data-whatsapp'),'5561999990001');
  assert.equal(await site.locator('a[href^="https://wa.me/5561999990001"]').count(),4);
  await site.selectOption('#building','Casa');
  await site.fill('#customer','Teste');
  await site.fill('#area','Local de teste');
  await site.click('#form [type=submit]');
  assert.match(await site.getAttribute('#submit-whatsapp','href'),/5561999990001\?text=/);
  offline=true;
  await site.reload();
  await site.waitForLoadState('networkidle');
  assert.match(await site.innerText('#titulo'),new RegExp(readContent().chamada));
  assert.equal(await site.getAttribute('body','data-whatsapp'),readContent().whatsapp);
  await admin.click('#logout');
  await admin.waitForSelector('#access');
  await admin.waitForLoadState('networkidle');
});
