// PostgreSQL em memória. Apenas o provedor de identidade é substituído.
const {PGlite}=require('@electric-sql/pglite');
const {readFileSync}=require('node:fs');
const assert=require('node:assert/strict');
const {test}=require('node:test');

test('RLS, acesso por UUID, publicação atômica, concorrência e revogação',async t=>{
  const db=new PGlite();
  t.after(()=>db.close());
  const admin='00000000-0000-4000-a000-000000000001';
  const visitor='00000000-0000-4000-a000-000000000002';
  await db.exec(`
    create role anon nologin;
    create role authenticated nologin;
    create schema auth;
    create table auth.users(id uuid primary key);
    insert into auth.users values ('${admin}'),('${visitor}');
    create function auth.uid() returns uuid language sql stable as $$
      select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid
    $$;
  `);
  await db.exec(readFileSync('supabase/migrations/001_polartech.sql','utf8'));
  await db.exec(`insert into polartech_privado.administradores values ('${admin}')`);
  const asUser=uid=>db.exec(`reset role; set role ${uid?'authenticated':'anon'}; set "request.jwt.claim.sub"='${uid||''}'`);
  const data=JSON.parse(readFileSync('docs/conteudo.json','utf8'));
  const states=async()=>(await db.query('select estado from public.polartech_conteudo order by estado')).rows.map(row=>row.estado);
  const save=(version,body,publish=false)=>db.query('select public.polartech_gravar($1,$2::jsonb,$3) as version',[version,body && JSON.stringify(body),publish]);
  const denied=error=>error.code==='42501';
  for (const id of [null,visitor]) {
    await asUser(id);
    assert.deepEqual(await states(),[]);
    await assert.rejects(save(0,data),denied);
    await assert.rejects(save(0,null,true),denied);
    await assert.rejects(db.query('select * from polartech_privado.administradores'),denied);
  }
  await asUser(admin);
  assert.deepEqual(await states(),['rascunho']);
  await assert.rejects(db.query('update public.polartech_conteudo set dados=null'),denied);
  await assert.rejects(save(0,null,true),error=>error.code==='PT400');
  await assert.rejects(save(0,{...data,whatsapp:'1'}),error=>error.code==='23514');
  assert.equal((await save(0,data)).rows[0].version,1);
  await assert.rejects(save(0,null,true),error=>error.code==='PT409');
  await asUser(null);
  assert.deepEqual(await states(),[]);
  await asUser(admin);
  assert.equal((await save(1,null,true)).rows[0].version,2);
  await save(2,{...data,chamada:'Somente no rascunho'});
  await assert.rejects(save(2,data),error=>error.code==='PT409');
  for (const id of [null,visitor]) {
    await asUser(id);
    assert.deepEqual(await states(),['publicado']);
    const rows=(await db.query('select dados from public.polartech_conteudo')).rows;
    assert.deepEqual(rows[0].dados,data);
  }
  await db.exec('reset role; delete from polartech_privado.administradores');
  await asUser(admin);
  assert.deepEqual(await states(),['publicado']);
  await assert.rejects(save(3,null,true),denied);
});
