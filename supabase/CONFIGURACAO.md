# Painel online da PolarTech

O repositório vem com a integração desativada. O painel público do Pages salva rascunhos no navegador. Este guia é para o editor separado com autenticação e publicação pelo banco. A versão online usa [Supabase Auth](https://supabase.com/docs/guides/auth/passwords), [PostgreSQL com RLS](https://supabase.com/docs/guides/database/postgres/row-level-security) e um processo Node atrás de HTTPS. Use um projeto e uma hospedagem que você administra.

## 1. Preparar o banco e autorizar contas

No SQL Editor do projeto, execute uma única vez [001_polartech.sql](migrations/001_polartech.sql). A migração cria duas linhas para o site, um cadastro privado de administradores e uma função transacional. Mantenha apenas o esquema público necessário na Data API. Deixe `polartech_privado` fora dos esquemas expostos.

Em Authentication, habilite e-mail e senha e crie a conta administrativa com e-mail confirmado. Para um projeto dedicado, desative o cadastro aberto. Copie o UUID do usuário em Authentication → Users. Substitua o texto entre aspas antes de executar o comando a seguir no SQL Editor.

```sql
insert into polartech_privado.administradores (usuario)
values ('UUID-DA-CONTA'::uuid) on conflict do nothing;
```

Para revogar o acesso, execute o comando abaixo com o UUID da conta correspondente.

```sql
delete from polartech_privado.administradores
where usuario = 'UUID-DA-CONTA'::uuid;
```

O cadastro de uma conta por si só não permite editar. O banco autoriza a leitura do rascunho e verifica o UUID a cada gravação. A chave pública permite a um visitante ler apenas o conteúdo publicado. A rotina de publicação copia o rascunho salvo sob bloqueio de linha e rejeita uma versão desatualizada.

## 2. Configurar a integração pública

Em Project Settings, localize a URL do projeto e a [chave publicável](https://supabase.com/docs/guides/getting-started/api-keys). Preencha [config.publica.json](../config.publica.json) com os dois valores. O formato inicial é o seguinte.

```json
{
  "SUPABASE_URL": "",
  "SUPABASE_PUBLISHABLE_KEY": ""
}
```

Use a URL HTTPS do projeto terminada em `.supabase.co`, sem barra final, e a chave com prefixo `sb_publishable_`. Esses dois valores serão visíveis no HTML gerado. Nunca use chave secreta ou de serviço, senha do banco, código de acesso pessoal ou token do GitHub. O servidor também lê esse arquivo.

Execute `npm run build` e `npm test`. Distribua o conteúdo atualizado de `docs/` no host estático e use a mesma configuração no servidor do editor. Se a hospedagem tiver uma política de segurança de conteúdo, permita a URL do projeto em `connect-src`. Sirva `.mjs` como JavaScript.

## 3. Hospedar o editor fora do Pages

Use uma aplicação Node.js 20.12 ou superior com uma única instância e terminação TLS. Implante o projeto versionado, com `docs/` (incluindo `docs/admin/`), `src/`, `scripts/`, `config.publica.json` e `package.json`. O comando de início dessa aplicação é `npm run online`. O comando `npm start` atende somente a edição local.

| Variável de ambiente | Valor |
| --- | --- |
| `ADMIN_ORIGIN` | Origem HTTPS do editor, por exemplo `https://painel.exemplo.com`, sem barra no final |
| `PORT` | Porta de escuta interna, por padrão 3000 |
| `HOST` | Por padrão 127.0.0.1. Em contêiner, use 0.0.0.0 somente quando o provedor exigir, atrás do proxy HTTPS |

Preserve o cabeçalho Host original no proxy. Encaminhe toda a origem para o processo Node e não sirva o diretório do projeto como pasta pública. Desative cache de `/api/` e `/admin` e evite registrar corpos de requisições e cookies. Configure limites de requisições no proxy, principalmente para `/api/login`.

Abra `/admin` na origem HTTPS pelo celular. O login usa o Supabase Auth. O navegador guarda um identificador de sessão em cookie Secure, HttpOnly e SameSite=Strict. O servidor conserva a sessão em memória por até uma hora, limitada à validade do token. Reiniciar o processo encerra as sessões do painel. O comando **Sair** remove a sessão.

## 4. Editar e verificar

1. Entre com uma conta autorizada. Na primeira edição, o painel usa os textos de `docs/conteudo.json`.
2. Edite e confira **Ver prévia**. Use **Salvar rascunho** e confirme em uma janela anônima que a página pública permanece igual.
3. Selecione **Publicar rascunho**, confirme e recarregue a página em outro navegador. Confira também a mensagem e o número do WhatsApp sem enviar o pedido.
4. Teste o acesso anônimo e uma conta ausente da lista de administradores. Ambos devem ficar sem acesso ao editor e ao rascunho. Confira que uma versão aberta em outra aba não consegue sobrescrever uma mudança posterior.
5. Em ambiente de teste, bloqueie a consulta pública pelo navegador e recarregue. O conteúdo estático, o formulário e os contatos devem continuar disponíveis.

A publicação remota tem prioridade sobre a cópia estática quando há conexão. Ela não faz commit e não reescreve `docs/conteudo.json`. Mantenha a versão estática atualizada, especialmente após trocar o WhatsApp. Para sincronizar, copie somente o objeto `dados` da linha `publicado` para `docs/conteudo.json`, gere e redistribua a página. Para desligar a consulta remota, esvazie os dois campos públicos, gere e redistribua a página. Pare o servidor online se quiser desativar também o editor.
