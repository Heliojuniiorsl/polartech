import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,writeFileSync,existsSync,mkdtempSync,cpSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {render,readContent,root,normalize,indexPath} from '../src/render.mjs';
import {start} from '../scripts/servidor.mjs';
const page=render(readContent());
test('Página, âncoras e arquivos locais funcionam em subdiretório',()=>{
  assert.equal(page,readFileSync(indexPath,'utf8').replaceAll('\r\n','\n'));
  const ids=Array.from(page.matchAll(/\bid="([^"]+)"/g),m=>m[1]);
  assert.equal(new Set(ids).size,ids.length);
  for(const [,path] of page.matchAll(/(?:src|href)="([^"]+)"/g)){
    if(path.startsWith('#')) assert.ok(ids.includes(path.slice(1)),path);
    else if(!path.startsWith('https:')) {
      assert.ok(!path.startsWith('/') && !path.includes('..'),path);
      assert.ok(existsSync(join(root,'docs',path.split('?')[0])),path);
    }
  }
  const js=readFileSync(join(root,'docs','site.js'),'utf8');
  for(const [,id] of js.matchAll(/\$\('([^']+)'\)/g))assert.ok(ids.includes(id),id);
  assert.match(page,/value="industrial"/);
  assert.match(page,/id="size-field"/);
  assert.match(page,/id="company-field"/);
  assert.ok(!page.includes('{{'));
});
test('O editor e o gerador usam o mesmo modelo e validam campos personalizados',()=>{
  const read=file=>readFileSync(join(root,file),'utf8').replaceAll('\r\n','\n');
  assert.ok(read('src/modelo.html')===read('docs/admin/modelo.txt'));
  const data=readContent();
  const form=data.formularios.find(f=>f.id==='outro');
  assert.ok(!form.campos.some(c=>c.id==='quantity'));
  const item={id:'extra-consulta',tipo:'lista',nome:'Visita & data',opcoes:'Sim\nNão',obrigatorio:true};
  form.campos.push(item);
  form.nome='Teste </option><script>teste</script>';
  assert.match(render(data),/Teste &lt;\/option&gt;&lt;script&gt;/);
  assert.equal(normalize(data).formularios.find(f=>f.id==='outro').campos.at(-1).opcoes,item.opcoes);
  assert.throws(()=>normalize({...data,formularios:[form,form]}));
  for(const bad of [{id:'customer'},{tipo:'script'},{tipo:['texto']},{opcoes:''},{id:'extra-<>'}]){
    assert.throws(()=>normalize({...data,formularios:[{...form,campos:[...form.campos.slice(0,-1),{...item,...bad}]}]}));
  }
  assert.deepEqual(normalize({...data,formularios:[]}).formularios,[]);
});
test('Perfis opcionais, links válidos e cartão industrial sincronizado',()=>{
  const data={...readContent(),instagram:'',facebook:'',tituloIndustrial:'Indústria & operação'};
  const empty=render(data);
  assert.match(empty,/id="social"[^>]*><\/nav>/);
  assert.match(empty,/data-choice="industrial".*aria-label="Indústria &amp; operação"/);
  data.instagram='@teste_empresa';
  data.facebook='https://m.facebook.com/profile.php?id=12345&ref=example';
  const html=render(data);
  assert.ok(html.includes('https://www.instagram.com/teste_empresa/'));
  assert.ok(html.includes('https://www.facebook.com/profile.php?id=12345"'));
  assert.throws(()=>normalize({...data,instagram:'https://instagram.com.example.org/perfil'}));
  assert.throws(()=>normalize({...data,facebook:'javascript:alert(1)'}));
});
test('Telefone, textos e limites do painel',()=>{
  const data=readContent();
  data.whatsapp='(61) 99999-0000';
  data.descricao='A & B <script>alert(1)</script>';
  const updated=render(data);
  assert.match(updated,/wa.me\/5561999990000/);
  assert.match(updated,/A &amp; B &lt;script&gt;/);
  assert.doesNotMatch(updated,/<script>alert/);
  assert.throws(()=>normalize({...data,whatsapp:'123'}));
  assert.throws(()=>normalize({...data,chamada:''}));
  assert.throws(()=>normalize({...data,servicos:[]}));
});
test('Acesso local, prévia, backup e persistência sem sobrescrever alterações de outra janela',async t=>{
  const tmp=mkdtempSync(join(tmpdir(),'polartech-'));
  cpSync(join(root,'docs'),join(tmp,'docs'),{recursive:true});
  const {origin,server,url}=await start(tmp);
  t.after(()=>{server.close();rmSync(tmp,{recursive:true,force:true})});
  let cookie='';
  const request=async (name,body,source=origin)=>fetch(origin+'/api/'+name,{
    headers:{origin:source,cookie,'content-type':'application/json'},
    method:body?'POST':'GET',body:body?JSON.stringify(body):undefined});
  assert.equal(url,origin+'/admin');
  for(const part of ['/','/admin','/admin/','/admin/painel.css','/admin/painel.js','/assets/polartech.webp'])assert.equal((await fetch(origin+part)).status,200);
  assert.equal((await request('content')).status,503);
  for (const part of ['/conteudo.json','/.env','/.env.example','/admin/.env','/.recovery/conteudo-anterior.json'])assert.equal((await fetch(origin+part)).status,404);
  const username='teste';
  const password=crypto.randomUUID()+'#teste';
  writeFileSync(join(tmp,'.env'),'ADMIN_USER='+username+'\nADMIN_PASSWORD="'+password+'"');
  assert.equal((await request('content')).status,401);
  assert.equal((await request('preview',{})).status,401);
  assert.equal((await request('login',{username,password:'incorreta'})).status,401);
  assert.equal((await request('login',{username,password},'https://example.org')).status,403);
  const login=await request('login',{username,password});
  assert.equal(login.status,200);
  assert.match(login.headers.get('set-cookie'),/HttpOnly; SameSite=Strict/);
  cookie=login.headers.get('set-cookie').split(';')[0];
  assert.ok(!(await login.text()).includes(password));
  const result=await (await request('content')).json();
  result.data.chamada='Teste de instalação';
  result.data.regiao='Cidade de teste';
  assert.equal((await request('content',result,'https://example.org')).status,403);
  const draft=await (await request('preview',result)).json();
  assert.ok(draft.page.includes('Cidade de teste'));
  assert.equal((await fetch(origin)).status,200);
  assert.equal(readFileSync(join(tmp,'docs','index.html'),'utf8').replaceAll('\r\n','\n'),page);
  assert.equal((await request('content',result)).status,200);
  assert.match(await (await fetch(origin)).text(),/Teste de instalação/);
  assert.equal((await request('content',result)).status,409);
  assert.ok(existsSync(join(tmp,'.recovery','conteudo-anterior.json')));
  await request('logout',{});
  assert.equal((await request('content')).status,401);
  cookie=(await request('login',{username,password})).headers.get('set-cookie').split(';')[0];
  writeFileSync(join(tmp,'.env'),'ADMIN_USER='+username+'\nADMIN_PASSWORD="'+crypto.randomUUID()+'"');
  assert.equal((await request('content')).status,401);
});
