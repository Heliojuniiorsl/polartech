import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,existsSync,mkdtempSync,cpSync,rmSync} from 'node:fs';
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
  for(const part of ['admin','docs','conteudo.json'])cpSync(join(root,part),join(tmp,part),{recursive:true});
  const {origin,server,url}=await start(tmp);
  t.after(()=>{server.close();rmSync(tmp,{recursive:true,force:true})});
  const request=async (name,body,source=origin)=>fetch(origin+'/api/'+name,{
    headers:{origin:source,authorization:'Bearer '+url.split('#')[1],'content-type':'application/json'},
    method:body?'POST':'GET',body:body?JSON.stringify(body):undefined});
  for(const part of ['/','/admin','/admin/painel.css','/admin/painel.js','/assets/polartech.webp'])assert.equal((await fetch(origin+part)).status,200);
  assert.equal((await fetch(origin+'/api/content')).status,403);
  assert.equal((await fetch(origin+'/conteudo.json')).status,404);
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
});
