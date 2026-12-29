# PolarTech Refrigeração Comercial

[Site](https://heliojuniiorsl.github.io/polartech/) · [Abrir o painel](https://heliojuniiorsl.github.io/polartech/admin/) · [Integração opcional com Supabase](supabase/CONFIGURACAO.md)

O visitante escolhe o serviço, preenche o orçamento, confere a mensagem e decide se quer enviá-la no WhatsApp. As respostas ficam na memória da aba e não entram no arquivo de configuração.

## Editar no GitHub Pages

1. Abra **[Administração](https://heliojuniiorsl.github.io/polartech/admin/)**. O painel é público e abre sem login. **Salvar rascunho** guarda as edições apenas neste navegador e dispositivo. Exporte uma cópia antes de limpar os dados de navegação.
2. Em **Início**, edite títulos, apresentação, botão e tema padrão. Cada visitante pode escolher outro tema. O painel tem seu próprio seletor de tema, independente do site.
3. Em **Formulários**, abra **Adicionar formulário**, selecione um modelo e dê um nome. Edite os campos, defina os obrigatórios, altere a ordem ou remova itens. O primeiro formulário abre por padrão. Ao remover o formulário original de um serviço, o cartão passa a oferecer contato direto pelo WhatsApp. Se remover todos, o orçamento fica disponível pelo contato direto.
4. Em **Contato**, preencha o WhatsApp e as redes. Use “Prévia” para exibir uma amostra de cada rede ou deixe o campo vazio para ocultá-la. **Serviços**, **Industrial** e **Dúvidas** controlam os demais textos e perguntas.
5. Confira a prévia, salve e use **Publicar no GitHub → Baixar conteudo.json**. Clique em **Abrir envio no GitHub** e substitua **docs/conteudo.json** na branch **main** mantendo o nome exato. Revise o arquivo e confirme com uma conta que tenha acesso de escrita. Acompanhe a [publicação](https://github.com/Heliojuniiorsl/polartech/actions) e recarregue o site.
6. **Importar arquivo** traz uma cópia exportada para o painel. **Restaurar site publicado** descarta o rascunho deste navegador e recupera o conteúdo atual do site.

Tudo em **docs/** é público. Não coloque senhas, tokens ou dados de clientes no painel nem no repositório. O [GitHub Pages](https://docs.github.com/en/pages/getting-started-with-github-pages/what-is-github-pages) entrega arquivos estáticos. O navegador carrega o JSON público e conserva a versão embutida em **docs/index.html** se a consulta falhar. Ao editar o projeto local após uma publicação pelo painel, sincronize o repositório antes de gerar o HTML.

## Login opcional no servidor local

Com Node.js 20.12 ou superior, copie **.env.example** para **.env** na raiz se o arquivo ainda não existir. Preencha **ADMIN_USER** e **ADMIN_PASSWORD** entre aspas. Execute `node scripts/servidor.mjs` e abra [o painel local](http://127.0.0.1:3000/admin). Não há dependências de produção para instalar. A edição local exige credenciais preenchidas. O arquivo privado fica fora do Git e não controla o painel do Pages.

**Salvar alterações** atualiza **docs/conteudo.json** e **docs/index.html** no computador. Para recuperar a versão anterior, encerre o servidor, guarde uma cópia da edição atual, copie **.recovery/conteudo-anterior.json** sobre **docs/conteudo.json** e execute `npm run build`.

## Atualizar o projeto

Altere **src/modelo.html** para editar a estrutura. **docs/conteudo.mjs** e **docs/formularios.mjs** validam os dados e geram a página. O comando de geração também sincroniza o modelo da prévia em **docs/admin/modelo.txt**.

```sh
npm run build
npm test
git diff -- docs/
git add docs/conteudo.json docs/index.html docs/admin/modelo.txt
git commit -m "Atualiza conteúdo da PolarTech"
git push origin main
```

A origem do Pages é **main /docs**. O site mantém a instrução **noindex**. Confira os [limites de uso do GitHub Pages](https://docs.github.com/en/pages/getting-started-with-github-pages/github-pages-limits) antes de iniciar uma operação comercial. As imagens são ilustrativas. A licença da fonte está em [DM Sans](docs/assets/licenca-dm-sans.txt).

## Verificações

`npm test` roda os testes de geração, validação, controles do servidor local, backup, concorrência e API online com respostas simuladas. Para os testes extras, instale as ferramentas apenas no ambiente de desenvolvimento.

```sh
npm install --no-save --package-lock=false playwright @electric-sql/pglite
npx playwright install chromium
node --test verificacao/pages.cjs
node --test verificacao/banco.cjs
node --test verificacao/navegador.cjs
node --test verificacao/remoto.cjs
```

Com Edge instalado, defina `BROWSER_CHANNEL=msedge` no ambiente para dispensar a instalação do Chromium. A variável `SITE_URL` direciona os testes da página pública para a prévia. O teste de edição local usa uma cópia temporária. O navegador verifica os links sem abrir o WhatsApp. O teste do banco executa a migração em PostgreSQL em memória, com identidades de teste. O teste remoto simula o Supabase em duas sessões isoladas. A validação com contas reais exige uma instância autorizada.
