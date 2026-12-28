begin;

create schema polartech_privado;
revoke all on schema polartech_privado from public, anon, authenticated;
grant usage on schema polartech_privado to authenticated;

create table polartech_privado.administradores (
  usuario uuid primary key references auth.users(id) on delete cascade
);
alter table polartech_privado.administradores enable row level security;
revoke all on polartech_privado.administradores from public, anon, authenticated;

create function polartech_privado.autorizado() returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from polartech_privado.administradores where usuario = (select auth.uid())
  );
$$;
revoke all on function polartech_privado.autorizado() from public, anon, authenticated;
grant execute on function polartech_privado.autorizado() to authenticated;

create table public.polartech_conteudo (
  estado text primary key check (estado in ('rascunho','publicado')),
  versao integer not null default 0,
  dados jsonb,
  alterado_em timestamptz not null default now(),
  check (dados is null or (
    jsonb_typeof(dados) = 'object' and octet_length(dados::text) <= 80000
    and coalesce(dados->>'whatsapp','') ~ '^55[1-9][0-9]9[0-9]{8}$'
    and coalesce(jsonb_array_length(dados->'servicos'),0) = 6
    and coalesce(jsonb_array_length(dados->'duvidas'),0) between 1 and 12
  ))
);
insert into public.polartech_conteudo (estado) values ('rascunho'), ('publicado');
alter table public.polartech_conteudo enable row level security;
revoke all on public.polartech_conteudo from public, anon, authenticated;
grant select on public.polartech_conteudo to anon, authenticated;
create policy leitura_publica on public.polartech_conteudo for select to anon, authenticated
  using (estado = 'publicado' and dados is not null);
create policy leitura_editores on public.polartech_conteudo for select to authenticated
  using (estado = 'rascunho' and (select polartech_privado.autorizado()));

-- Apenas esta rotina altera as linhas. A publicação sempre copia a versão revisada.
create function polartech_privado.gravar(p_versao integer, p_dados jsonb, p_publicar boolean)
returns integer language plpgsql security definer set search_path = '' as $$
declare
  atual public.polartech_conteudo%rowtype;
begin
  if not polartech_privado.autorizado() then
    raise exception 'Acesso negado' using errcode='42501';
  end if;
  select * into strict atual from public.polartech_conteudo where estado='rascunho' for update;
  if atual.versao is distinct from p_versao then
    raise exception 'Edição concorrente' using errcode='PT409';
  end if;
  if p_publicar then
    if atual.dados is null then
      raise exception 'Salve o rascunho primeiro' using errcode='PT400';
    end if;
    update public.polartech_conteudo
      set dados=atual.dados, versao=atual.versao+1, alterado_em=now() where estado='publicado';
  elsif p_dados is null then
    raise exception 'Rascunho vazio' using errcode='PT400';
  else
    atual.dados := p_dados;
  end if;
  update public.polartech_conteudo
    set dados=atual.dados, versao=atual.versao+1, alterado_em=now() where estado='rascunho';
  return atual.versao+1;
end;
$$;
revoke all on function polartech_privado.gravar(integer,jsonb,boolean) from public, anon, authenticated;
grant execute on function polartech_privado.gravar(integer,jsonb,boolean) to authenticated;

create function public.polartech_gravar(p_versao integer, p_dados jsonb, p_publicar boolean)
returns integer language sql security invoker set search_path = '' as $$
  select polartech_privado.gravar(p_versao, p_dados, p_publicar);
$$;
revoke all on function public.polartech_gravar(integer,jsonb,boolean) from public, anon, authenticated;
grant execute on function public.polartech_gravar(integer,jsonb,boolean) to authenticated;

commit;
