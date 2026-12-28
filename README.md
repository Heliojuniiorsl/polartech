# PolarTech Refrigeração Comercial

[Prévia no GitHub Pages](https://heliojuniiorsl.github.io/polartech/) · [Como ativar o painel online](supabase/CONFIGURACAO.md)

O site monta orçamentos de ar-condicionado, refrigeração e instalação industrial. Cada serviço conserva seu próprio formulário na memória da aba. Quem pede o orçamento pode revisar, editar, copiar e abrir o texto no WhatsApp. O envio depende da confirmação na conversa. O site não grava pedidos no banco nem envia dados ao servidor da PolarTech.

## Editar no computador

1. Para ver a página sem servidor, abra `docs/index.html`. Para editar, no Windows dê dois cliques em **ABRIR-PAINEL.bat**. O atalho procura o Node.js no sistema e também reconhece o ambiente local do Codex.
2. Com [Node.js 20 ou superior](https://nodejs.org/) e npm, também é possível executar `npm start`. Não há dependências de produção para instalar. Mantenha o terminal aberto e use o link privado que ele exibe. A chave temporária muda quando o editor é reiniciado.
3. Altere os textos, o contato, o catálogo, a seção industrial ou as dúvidas. Confira a prévia para celular e tela ampla. **Salvar alterações** atualiza somente `conteudo.json` e `docs/index.html` neste computador.
4. Use Ctrl+C para fechar o servidor. Para recuperar a edição anterior, feche o painel, guarde uma cópia do conteúdo atual, copie `.recovery/conteudo-anterior.json` sobre `conteudo.json` e execute `npm run build`.

Se outra janela salvou uma edição, copie as alterações pendentes e recarregue antes de aplicá-las à versão nova. O painel bloqueia a gravação de uma versão antiga.

Na aba **Contato**, use “Prévia” nos campos Instagram e Facebook para abrir amostras locais no rodapé. Para direcionar visitantes às redes oficiais, substitua esse texto pelo @ do Instagram e pela URL da página do Facebook. Um campo vazio oculta o respectivo botão. A aba **Industrial** controla a seção e o cartão correspondente em **Nossos serviços**.

## Atualizar a prévia

A origem do Pages é a pasta `/docs` da branch `main`. Depois de editar o conteúdo local, revise e envie os dois arquivos gerados pelo painel.

```sh
npm run build
npm test
git diff -- conteudo.json docs/index.html
git add conteudo.json docs/index.html
git commit -m "Atualiza conteúdo da PolarTech"
git push origin main
```

Confira o fluxo de publicação em [Actions](https://github.com/Heliojuniiorsl/polartech/actions) e abra a prévia. O repositório é público. Não inclua credenciais nem dados de clientes. O Pages oferece apenas os arquivos estáticos de `docs/`. O painel, scripts e SQL ficam fora da prévia.

**Uso comercial.** A prévia está marcada com `noindex`. Os [limites do GitHub Pages](https://docs.github.com/en/pages/getting-started-with-github-pages/github-pages-limits) restringem o uso para operar negócios online e realizar transações sensíveis. Para a operação comercial, escolha hospedagem HTTPS apropriada, remova a meta de prévia `noindex` de `src/modelo.html` e gere o site novamente. Hospede a administração em uma aplicação Node separada do Pages.

## Onde alterar o código

| Arquivo | Função |
| --- | --- |
| `conteudo.json` | Textos e número do WhatsApp da versão estática |
| `src/modelo.html` e `src/render.mjs` | Modelo e geração da página |
| `docs/conteudo.mjs` | Validação e preparação dos campos compartilhadas entre Node e navegador |
| `docs/site.js` e `docs/estilo.css` | Interações, orçamento e aparência |
| `docs/publicado.mjs` | Leitura opcional da versão publicada no Supabase |
| `admin/` | Interface dos editores local e online |
| `scripts/servidor.mjs` e `scripts/online.mjs` | Servidores independentes para edição local e online |
| `config.publica.json` e `supabase/` | Configuração pública vazia, migração e instruções |

A geração substitui `docs/index.html`. Altere o modelo ou o conteúdo na origem. As imagens do pacote são ilustrativas. A licença da fonte local está em `docs/assets/licenca-dm-sans.txt`.

## Verificações

`npm test` roda os testes de geração, validação, controles do servidor local, backup, concorrência e API online com respostas simuladas. Para os testes extras, instale as ferramentas apenas no ambiente de desenvolvimento.

```sh
npm install --no-save --package-lock=false playwright @electric-sql/pglite
npx playwright install chromium
node --test verificacao/banco.cjs
node --test verificacao/navegador.cjs
node --test verificacao/remoto.cjs
```

Com Edge instalado, defina `BROWSER_CHANNEL=msedge` no ambiente para dispensar a instalação do Chromium. A variável `SITE_URL` direciona os testes da página pública para a prévia. O teste de edição local usa uma cópia temporária. O navegador verifica os links sem abrir o WhatsApp. O teste do banco executa a migração em PostgreSQL em memória, com identidades de teste. O teste remoto simula o Supabase em duas sessões isoladas. A validação com contas reais exige uma instância autorizada.
