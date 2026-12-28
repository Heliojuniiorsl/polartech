const {chromium}=require('playwright');
const {mkdtempSync,cpSync,rmSync,readFileSync,existsSync}=require('node:fs');
const {join}=require('node:path');
const {tmpdir}=require('node:os');
const {test}=require('node:test');
const assert=require('node:assert/strict');

const options={reducedMotion:'reduce',locale:'pt-BR'};
const errors=[];
async function open(browser,url,width) {
  const page=await browser.newPage({...options,viewport:{width,height:width>900?950:820}});
  page.setDefaultTimeout(6500);
  await page.context().grantPermissions(['clipboard-read','clipboard-write'],{origin:new URL(url).origin});
  page.on('pageerror',e=>errors.push(e.message));
  page.on('response',r=>{if(r.status()>=400 && !r.url().includes('/api/')) errors.push(r.status()+' '+r.url());});
  await page.route('https://wa.me/**',route=>{errors.push('Tentativa de abrir o WhatsApp');return route.abort()});
  await page.goto(url);
  await page.evaluate(()=>document.fonts.ready);
  await fits(page);
  return page;
}
async function fits(page){
  assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=window.innerWidth),'Rolagem horizontal inesperada');
}

async function publicSite(browser,url,width){
  const page=await open(browser,url,width);
  const phone=await page.getAttribute('body','data-whatsapp');
  assert.match(phone,/^55[1-9]\d9\d{8}$/);
  const hrefs=await page.locator('a[href^="https://wa.me/"]').evaluateAll(els=>els.map(el=>el.href));
  assert.equal(hrefs.length,4);
  assert.ok(hrefs.every(link=>new URL(link).pathname==='/'+phone));
  assert.equal(await page.locator('.service').count(),6);
  assert.ok(await page.evaluate(()=>document.querySelector('#start-quote').getBoundingClientRect().bottom<innerHeight));
  await page.keyboard.press('Tab');
  assert.equal(await page.locator(':focus').getAttribute('class'),'skip');
  if (width<=768) {
    await page.focus('.nav-trigger');
    await page.keyboard.press('Enter');
    assert.equal(await page.locator(':focus').getAttribute('href'),'#inicio');
    await page.keyboard.press('Escape');
    assert.equal(await page.getAttribute('.nav-trigger','aria-expanded'),'false');
    await page.click('.nav-trigger');
  }
  await page.click('#nav a[href="#servicos"]');
  assert.equal(new URL(page.url()).hash,'#servicos');
  await page.click('#next-service');
  await page.waitForFunction(()=>document.getElementById('gallery').scrollLeft>0);
  await page.click('#previous');
  await page.waitForFunction(()=>document.getElementById('gallery').scrollLeft<2);
  for (const id of ['instalacao','manutencao','limpeza','comercial','domestica','camara']) {
    const card=page.locator('[data-choice='+id+']');
    await card.focus();
    await page.keyboard.press('Enter');
    await page.waitForSelector('#service-modal[open]');
    assert.equal(await page.textContent('#detail-title'),await card.getAttribute('aria-label'));
    await page.click('#choose');
    assert.equal(await page.inputValue('#service'),id);
  }
  await page.click('#start-quote');
  await page.selectOption('#equipment','Cassete');
  await page.click('#add');
  await page.selectOption('#capacity','12.000 BTUs');
  await page.selectOption('#building','Casa');
  await page.fill('#customer','Ana Teste');
  await page.fill('#area','Cidade A, Bairro A');
  await page.fill('#notes','Pedido A & B + 20%');
  await page.click('#form [type=submit]');
  const initial=await page.inputValue('#message');
  assert.match(initial,/Cassete[\s\S]*12.000 BTUs[\s\S]*Quantidade: 2/);
  const edited=initial+'\nObservação: teste #1';
  await page.fill('#message',edited);
  const destination=new URL(await page.getAttribute('#submit-whatsapp','href'));
  assert.equal(destination.pathname,'/'+phone);
  assert.equal(destination.searchParams.get('text'),edited);
  await page.click('#copy-message');
  await page.waitForFunction(()=>document.querySelector('#copy-message').innerText.includes('copiada'));
  assert.equal((await page.evaluate(()=>navigator.clipboard.readText())).replaceAll('\r\n','\n'),edited);
  await page.keyboard.press('Escape');
  await page.click('#industrial-cta');
  assert.equal(await page.inputValue('#service'),'industrial');
  for (const id of ['#customer','#notes','#building']) assert.equal(await page.inputValue(id),'');
  for (const id of ['#capacity','#quantity','#area','#need']) assert.ok(await page.isHidden(id));
  await page.fill('#company','Empresa de teste');
  await page.fill('#size','850');
  await page.selectOption('#equipment','Refrigeração industrial');
  await page.selectOption('#building','Galpão');
  await page.fill('#customer','Responsável B');
  await page.fill('#city','Cidade B');
  await page.fill('#district','Bairro B');
  await page.fill('#notes','Operação e temperatura');
  await page.click('#form [type=submit]');
  const industrial=await page.inputValue('#message');
  assert.match(industrial,/Empresa de teste[\s\S]*850 m²[\s\S]*Cidade B[\s\S]*Bairro B/);
  assert.doesNotMatch(industrial,/Ana Teste|BTUs|Quantidade|Cidade A/);
  await page.click('#review .edit-row [data-close]');
  await page.selectOption('#service','domestica');
  assert.equal(await page.inputValue('#company'),'');
  await page.selectOption('#equipment','Freezer vertical');
  await page.selectOption('#need','Conserto');
  await page.selectOption('#building','Apartamento');
  await page.fill('#customer','Cliente C');
  await page.fill('#area','Cidade C, Bairro C');
  await page.click('#form [type=submit]');
  assert.match(await page.inputValue('#message'),/Freezer vertical[\s\S]*Conserto/);
  assert.doesNotMatch(await page.inputValue('#message'),/Responsável B|BTUs|Empresa de teste/);
  await page.keyboard.press('Escape');
  await page.selectOption('#service','industrial');
  assert.equal(await page.inputValue('#company'),'Empresa de teste');
  await page.selectOption('#service','instalacao');
  assert.equal(await page.inputValue('#customer'),'Ana Teste');
  await page.click('#form [type=submit]');
  assert.equal(await page.inputValue('#message'),edited);
  await page.keyboard.press('Escape');
  await page.locator('summary').first().click();
  assert.equal(await page.locator('details[open]').count(),1);
  await page.locator('summary').last().click();
  assert.equal(await page.locator('details[open]').count(),1);
  await page.locator('footer').scrollIntoViewIfNeeded();
  await page.evaluate(()=>Promise.all([...document.images].map(el=>el.decode())));
  assert.ok(await page.evaluate(()=>document.fonts.check('700 24px "DM Sans"')));
  await fits(page);
  await page.close();
}

async function editor(browser,local,tmp) {
  const first=await open(browser,local.url,390);
  const second=await open(browser,local.url,1440);
  await second.waitForSelector('#editor input');
  const category=label=>first.getByRole('button',{name:label,exact:true}).click();
  const fill=(label,value)=>first.locator('#editor').getByLabel(label).first().fill(value);
  await fill('Título','Teste local');
  await category('Contato');
  await fill('WhatsApp','(61) 99999-0000');
  await fill('Região','Região teste');
  await fill('Horário','Horário teste');
  await category('Serviços');
  await fill('Descrição','Descrição de teste');
  await category('Industrial');
  await fill('Botão industrial','Ação de teste');
  await category('Dúvidas');
  await fill('Resposta sobre garantia','Garantia de teste');
  await fill('Pergunta','Pergunta de teste?');
  await category('Ver prévia');
  const preview=first.frameLocator('#screen');
  await preview.locator('summary',{hasText:'Pergunta de teste?'}).waitFor();
  assert.equal(await preview.locator('body').getAttribute('data-whatsapp'),'5561999990000');
  assert.match(await preview.locator('#coverage').innerText(),/Região teste[\s\S]*Horário teste/);
  assert.equal(await preview.locator('.service').first().getAttribute('data-text'),'Descrição de teste');
  assert.equal(await preview.locator('#industrial-cta').textContent(),'Ação de teste');
  assert.match(await preview.locator('.questions').textContent(),/Garantia de teste/);
  await fits(first);
  await first.click('#save');
  await first.waitForFunction(()=>document.querySelector('#status').textContent.includes('neste computador'));
  const backup=join(tmp,'.recovery','conteudo-anterior.json');
  assert.ok(existsSync(backup));
  assert.equal(readFileSync(backup,'utf8'),readFileSync('conteudo.json','utf8'));
  const saved=await open(browser,local.origin,360);
  assert.match(await saved.innerText('#titulo'),/Teste local/);
  assert.ok(await saved.evaluate(()=>[...document.querySelectorAll('a[href^="https://wa.me"]')].every(el=>el.pathname==='/5561999990000')));
  await second.click('#save');
  await second.waitForFunction(()=>document.querySelector('#status').textContent.includes('Outra edição'));
  await first.close();await second.close();await saved.close();
}

test('Interface responsiva e orçamentos sem envio',async t=>{
  const {start}=await import('../scripts/servidor.mjs');
  const browser=await chromium.launch({channel:process.env.BROWSER_CHANNEL||undefined});
  const tmp=mkdtempSync(join(tmpdir(),'polartech-browser-'));
  for (const part of ['docs','admin','conteudo.json']) cpSync(part,join(tmp,part),{recursive:true});
  const local=await start(tmp);
  t.after(async()=>{await browser.close();local.server.close();rmSync(tmp,{recursive:true,force:true});});
  const url=process.env.SITE_URL||local.origin;
  for(const width of [360,390,768,1440]) await t.test(width+' px',()=>publicSite(browser,url,width));
  await t.test('Painel local em cópia temporária',()=>editor(browser,local,tmp));
  assert.deepEqual(errors,[]);
});
