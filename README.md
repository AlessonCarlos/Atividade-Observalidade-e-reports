# Teste de Software: Playwright + SauceDemo

Atividade **Observabilidade e Reports**: análise da suíte de testes automatizados com Playwright, identificação de erros, correções e justificativas.

- Suíte principal: [`playwright-saucedemo/`](playwright-saucedemo/README.md) (aulas 29 a 38, **79 testes em 14 arquivos**).
- Raiz do repositório: projeto inicial gerado pelo `npm init playwright` (`tests/example.spec.ts` e `tests/login.spec.ts`).

## Como rodar

```bash
cd playwright-saucedemo
npm install
npx playwright install chromium

npm test                     # todos os testes
npx playwright test --grep-invert @didatico   # igual ao CI (sem os testes didáticos)
npm run test:smoke           # fluxos críticos
npm run report               # relatório HTML da última execução
npx playwright show-trace test-results/<pasta-do-teste>/trace.zip
```

Ferramentas usadas na investigação: `--list` (inventário e tags), `--ui` e `--debug` (passo a passo), `--trace on` + Trace Viewer (snapshots de cada ação) e o relatório HTML.

## Evidências de execução (relatório HTML)

Execução local com `npx playwright test` em 15/12/2026, projeto `chromium`: **79 testes, 0 falhas, 1 pulado** (o teste do cupom, pulado de propósito com `test.skip`), tempo total de 38,8 s. Os prints são do relatório aberto com `npx playwright show-report`.

| Print | O que mostra |
|---|---|
| ![Resumo](evidencias/01-resumo-do-relatorio.png) | **Resumo do relatório:** 78 aprovados, 0 falhas, 0 flaky, 1 pulado |
| [Lista completa](evidencias/02-lista-completa-dos-testes.png) | Todos os testes, agrupados por arquivo, com o tempo de cada um |
| ![Smoke](evidencias/03-filtro-smoke.png) | **Filtro por tag `@smoke`:** os 4 fluxos críticos marcados na correção nº 4 (antes era 1) |
| ![Pulado](evidencias/04-teste-pulado.png) | O teste pulado com `test.skip` |
| ![test.step](evidencias/05-detalhe-test-step-compra-completa.png) | **Correção nº 5:** os `test.step` aparecem no relatório ("Adicionar ... ao carrinho", "Preencher dados do comprador", "Finalizar pedido"), em vez de ações soltas |
| ![Evidências](evidencias/06-evidencias-screenshot-e-video.png) | **Observabilidade:** teste com falha proposital (`test.fail`, tag `@didatico`) com erro, screenshot, vídeo e error-context anexados |
| ![Soft](evidencias/07-soft-assertions-dois-erros.png) | Soft assertions: os dois erros registrados na mesma execução |
| ![API](evidencias/08-api-anotacao-tempo-de-resposta.png) | **Correção nº 20:** o tempo de resposta da API aparece como anotação no relatório (`tempo-de-resposta-ms`) |

## Erros encontrados e correções

Legenda: **Alta** = o teste pode passar sem testar nada ou a suíte não roda; **Média** = fragilidade, falso positivo parcial ou perda de diagnóstico; **Baixa** = manutenção/legibilidade.

### Configuração, CI e reports

| # | Onde | Problema | Por que é um problema | Correção |
|---|------|----------|----------------------|----------|
| 1 | `.github/workflows/playwright.yml` | O workflow rodava na **raiz**, com a config da raiz | Executava só os testes de exemplo. Os 79 testes da suíte **nunca rodavam no CI**, e o relatório publicado era o errado. O pipeline dava um "verde" falso. (Alta) | `working-directory: playwright-saucedemo`, instala só o Chromium, cache do npm, upload de `playwright-saucedemo/playwright-report/` e `--grep-invert @didatico` |
| 2 | `playwright.config.ts` (raiz) | `trace: 'on-first-retry'` com `retries: 0` localmente; sem screenshot/vídeo; só reporter `html` | O trace **nunca** era gerado localmente e não havia evidência para investigar falhas (Alta) | `trace: 'retain-on-failure'`, `screenshot: 'only-on-failure'`, `video: 'retain-on-failure'`, reporters `list` + `html`, `baseURL` |
| 3 | `playwright-saucedemo/playwright.config.ts` | Sem reporter legível por máquina | O CI e ferramentas como Jira/Zephyr não conseguem ler o resultado (Baixa) | Reporter `junit` em `test-results/junit.xml` |
| 4 | Tags (`--list --grep`) | `@smoke` = 1 teste e `@regressao` = 4 testes, todos na aula 32 | Os scripts `test:smoke` e `test:regressao` davam a impressão de cobrir a suíte (Média) | Fluxos críticos das aulas 37 e 38 marcados com `@smoke` e `@regressao` (agora 4 e 9 testes) |
| 5 | Page Objects (aulas 37 e 38) | Nenhum `test.step` | No relatório e no trace, um fluxo de compra virava dezenas de `fill`/`click` soltos, e era difícil saber em que fase falhou (Média) | `test.step(..., { box: true })` em `login`, `adicionarAoCarrinho`, `removerDoCarrinho`, `preencherDados` e `finalizar` |
| 6 | Aula 32 (evidências) e 35 (soft falhando) | `test.fail` | Um teste com `test.fail` fica **verde quando falha por qualquer motivo**, até com o site fora do ar, e mascara regressões (Média) | Tag `@didatico` (que faltava na aula 35) e exclusão desses testes no CI |
| 7 | `.gitignore` (raiz) | `.DS_Store` não ignorado | Arquivo de sistema do macOS versionado (Baixa) | Adicionado ao `.gitignore` |

### Asserts e esperas

| # | Onde | Problema | Por que é um problema | Correção |
|---|------|----------|----------------------|----------|
| 8 | `35 › fazerLogin` (usado em "negação com .not") | O login terminava no `click`, sem esperar a listagem | Um assert **negativo** (`badge not.toBeVisible`) passa assim que a condição é falsa, e o badge também não existe na tela de login. A verificação podia passar antes de a página carregar: **falso positivo** (Alta) | Âncora positiva no fim do helper: `expect(title).toHaveText('Products')` |
| 9 | `32 › remover produto do carrinho` | Remove o produto e valida `toBeHidden()` sem confirmar que ele entrou | Se o "Add to cart" falhar, o badge nunca aparece e o teste **passa mesmo assim** (Média) | `toHaveText('1')` antes de remover |
| 10 | `32 › login com usuário válido` (único `@smoke`) e `33 › getByPlaceholder` | Validam só a URL | A própria aula 36 mostra que a URL muda **antes** de a tela estar pronta (Média) | Valida também o título "Products" |
| 11 | `tests/login.spec.ts` (raiz) | `waitForTimeout(1000)` depois do último assert; URL absoluta; só valida a URL | A espera fixa não sincroniza nada, só deixa o teste lento: é o antipadrão da aula 36 (Média) | Removido o `waitForTimeout`; usa `baseURL`, `getByRole` e valida o título |
| 12 | `36 › waitForLoadState` | `evaluate(naturalWidth)` + `expect` comum | Lê o valor uma única vez, sem retry (Baixa) | `expect.poll(...)` |
| 13 | `36 › waitForResponse` | Sem timeout | Se o nome da imagem mudar, o teste fica parado até o timeout global (30 s), com erro pouco claro (Baixa) | `{ timeout: 10_000 }` |

### Localizadores e ações

| # | Onde | Problema | Por que é um problema | Correção |
|---|------|----------|----------------------|----------|
| 14 | `33 › login usando getByRole` | `getByText('Products')` sem `exact`; cada teste do arquivo validava o login de um jeito diferente | Busca por trecho e sem diferenciar maiúsculas pode achar vários elementos (*strict mode violation*). Além disso, para comparar localizadores, o resultado esperado precisa ser o mesmo (Média) | `getByTestId('title').toHaveText('Products')`, igual nos testes |
| 15 | `34 › navegação` | `getByText('Sauce Labs Backpack')` e URL com `id=4` | Busca por trecho em qualquer lugar da página; o teste fica preso ao ID interno do produto (Baixa) | Clique no nome do produto via `getByTestId('inventory-item-name').filter(...)`; URL sem o ID |
| 16 | `34 › check/uncheck`, `35 › toBe vs toEqual` | Não usam o SauceDemo | Inflam a contagem e a taxa de aprovação do relatório (Baixa) | Tag `@didatico` |

### POM, fixtures, hooks e API

| # | Onde | Problema | Por que é um problema | Correção |
|---|------|----------|----------------------|----------|
| 17 | `38-hooks.spec.ts` | `mode: 'serial'` usado só para ordenar logs | O modo serial é para testes **dependentes**: se um falha, os seguintes são pulados. Aqui isso impedia o teste de isolamento de rodar (Média) | Removido. Para ver os logs em ordem: `--workers=1` |
| 18 | `38-hooks › afterEach` | Anexava um screenshot na falha | O config já faz isso, então ficavam duas imagens iguais no relatório (Baixa) | Anexa um JSON com URL, cookies e localStorage (evidência que o config não captura) |
| 19 | `37 › ordenação Z→A` | `sort()` sem comparador | Ordena por código UTF-16, não alfabeticamente (Baixa) | `localeCompare` |
| 20 | `29 › GET` (API) | `expect(duracao).toBeLessThan(3000)` contra uma API pública | Mistura teste funcional com desempenho; a rede oscila e o teste fica instável (Média) | A duração vai para o relatório como **anotação** e o limite virou `expect.soft` |

### Encontrados, mas não corrigidos (justificativa)

| # | Onde | Problema | Por que não foi alterado |
|---|------|----------|---------------------------|
| 21 | `fixtures.ts › sessaoStandardUser` | O login do `storageState` roda num contexto manual, **sem trace, screenshot ou vídeo**; usa `selectors.setTestIdAttribute` (configuração global) como contorno; não apaga os arquivos `.auth` | A correção ideal é um **projeto de setup** (`auth.setup.ts` + `dependencies` no config). Isso muda a estrutura da aula 38 e fica como melhoria recomendada |
| 22 | `37/pages` e `38/pages` | Page Objects **idênticos**, duplicados | Um seletor alterado precisa ser corrigido em dois lugares, contrariando o objetivo do POM. Foi mantido porque o README define as aulas como independentes. Em projeto real: pasta `pages/` compartilhada |
| 23 | Page Objects | Código morto: `CartPage.removerItem`, `continuarComprando`, `nomesItens`; `CheckoutPage.imposto`, `total`, `botaoVoltarParaProdutos` | Devem ganhar testes ou ser removidos. O total do pedido (imposto + subtotal) **não é validado** em nenhuma compra |
| 24 | `34 › hover` | Compara cores RGB fixas | Fica acoplado ao CSS; para aparência, o mais adequado é `toHaveScreenshot()` (regressão visual) |
| 25 | `38 › data-driven` | `problem_user`, `error_user` e `visual_user` só validam título + 6 produtos | Esses usuários existem por terem defeitos, mas o teste passa para todos, o que dá falsa sensação de cobertura |
| 26 | Aula 29 (API) | Roda dentro do projeto `chromium` | Se Firefox/WebKit forem habilitados, cada chamada HTTP roda 3 vezes. Recomendado: um projeto `api` separado |
| 27 | `tests/example.spec.ts` (raiz) | Teste de exemplo do `npm init playwright`, que testa playwright.dev | Não testa o sistema. Recomendado remover |

## Pontos positivos da suíte

`baseURL` e `testIdAttribute` centralizados; evidências só na falha no projeto SauceDemo; `forbidOnly` e `retries` no CI; `waitForResponse` armado **antes** do clique; asserts web-first em vez de `textContent()` + `toBe`; localização por `filter({ hasText })` em vez de posição; `storageState` com um arquivo por worker e `.auth/` ignorado no Git.
