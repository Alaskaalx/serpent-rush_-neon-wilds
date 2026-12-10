# Relatório de Auditoria Final — Serpent Rush: Neon Wilds

**Projeto:** Serpent Rush: Neon Wilds  
**Desenvolvedor:** AlaskaLx  
**Data da Auditoria:** 19/11/2026  
**Escopo:** Auditoria técnica, integração CrazyGames HTML5 SDK v3, comunicação online/segurança, compatibilidade multiplataforma, distribuição/não exclusividade e documentação jurídica.  
**Classificação padronizada utilizada neste relatório:** `APROVADO` | `REPROVADO` | `NÃO TESTADO`

---

## 1. Resumo Executivo e Status Geral

> **AVISO IMPORTANTE:** Este relatório registra o estado técnico verificado localmente no repositório e em Chromium headless. **O jogo NÃO foi submetido nem aprovado pela CrazyGames**, e **NÃO está pronto para publicação comercial definitiva** enquanto as pendências jurídicas, contratuais, administrativas e os testes externos em dispositivos reais e no portal oficial da plataforma permanecerem abertos (ver Seção 13).

- **Engenharia, Build e Testes Locais:** `APROVADO` — Compilação de produção (`vite build`), verificação estática TypeScript (`tsc --noEmit`) e suíte completa de **89/89 testes automatizados** (`tsx --test tests/*.test.ts`) aprovados sem erros após as correções aplicadas.
- **Integração de Código com CrazyGames SDK v3:** `APROVADO` (código e execução local em ambiente `local`) / `NÃO TESTADO` (CrazyGames Developer Portal / QA Tool / anúncios reais / nuvem em produção).
- **Tamanho do Pacote de Produção:** `APROVADO` para o limite geral da CrazyGames (`43 MB <= 50 MB` de download inicial e `<= 250 MB` total; `14` arquivos `<= 1.500`), porém `REPROVADO` para o limite mais restrito da **Mobile Homepage da CrazyGames (`<= 20 MB`)** devido aos 2 arquivos `.wav` não comprimidos da trilha sonora (`38 MB` somados), os quais não foram reencodados sem autorização expressa da compositora.
- **Documentação Jurídica e Integração Pública no Jogo:** `APROVADO` quanto à estrutura técnica, separação entre documentos públicos e administrativos privados e integração no menu/créditos; `REPROVADO` para publicação imediata enquanto houver campos `PREENCHER`, ausência de revisão advocatícia e ausência de assinatura formal do contrato musical com **Beda Beda**.

---

## 2. Escopo da Auditoria, Ambiente e Metodologia

### 2.1. Ambiente de Verificação Realmente Executado
- **Stack auditada:** React `19.0.1`, TypeScript `5.x` (`tsc --noEmit`), Vite `8.3.0`, Three.js `0.187.0`, Tailwind CSS `4.3.3`.
- **Testes automatizados:** `npx --yes tsx --test tests/*.test.ts` (Node.js test runner nativo `node:test`).
- **Verificação em navegador real:** Chromium Headless via `playwright-cli` sobre `http://localhost:3000` (renderização WebGL em software/SwiftShader).
- **Viewports efetivamente verificados:** Desktop `1440×900`, Laptop `1280×720`, Mobile Portrait `390×844` e Mobile Landscape `844×390`.

### 2.2. O Que NÃO Foi Testado Neste Ambiente (Classificado como `NÃO TESTADO`)
- Navegadores Mozilla Firefox, Microsoft Edge, Apple Safari e Opera.
- Dispositivos físicos Android e iOS (toque físico, gerenciamento térmico, bateria, áudio em Safari iOS e Chrome Android).
- Portal oficial de desenvolvedores da CrazyGames (CrazyGames QA Tool, preenchimento real de anúncios midgame/rewarded, bloqueadores de anúncio reais, autenticação real de contas CrazyGames e sincronização real em nuvem entre dispositivos).
- Servidor backend remoto real (CORS, autenticação server-side, rate limiting em produção, TLS/HSTS de servidor real), pois o projeto não possui backend configurado (`VITE_RANKING_API_URL` vazio por padrão).
- Varredura automatizada de vulnerabilidades via `npm audit` (o ambiente utiliza `bun.lock` e não possui `package-lock.json`, retornando `ENOLOCK`).
- Empacotamento nativo para Apple App Store e Google Play Store.

---

## 3. Auditoria de Arquitetura, Dependências e Build (`package.json`, Vite, `dist/`)

### 3.1. Inventário Exato do Build de Produção (`dist/`)
Após a remoção de ativos duplicados e módulos órfãos (redução de `80 MB` para `43 MB`), o build `npm run build` gera exatamente **14 arquivos** totalizando **43 MB**:

| Arquivo em `dist/` | Tamanho | Observação |
|---|---:|---|
| `dist/audio/trilha-aparicao-aguia.wav` | 20 MB | Áudio PCM sem compressão (requer autorização da compositora para conversão OGG/MP3/AAC) |
| `dist/audio/trilha-corrida-1.wav` | 18 MB | Áudio PCM sem compressão (requer autorização da compositora para conversão OGG/MP3/AAC) |
| `dist/assets/index-*.js` | 2,8 MB | Bundle JS principal (Three.js + React + lógica do jogo; dependências não usadas são removidas via tree-shaking) |
| `dist/assets/aistudio/CrazyGames_LogoAnim_OnGreen_HD_3e6d5427.mp4` | 2,2 MB | Vídeo oficial de abertura CrazyGames |
| `dist/assets/index-*.css` | 73 KB | CSS compilado Tailwind |
| `dist/assets/aistudio/CrazyGames_Logo_Stacked_White_7752beec.png` | 35 KB | Logo oficial CrazyGames |
| `dist/legal/termos-de-uso.html` | 9,8 KB | Documento legal público |
| `dist/legal/politica-de-privacidade.html` | 9,1 KB | Documento legal público |
| `dist/legal/aviso-de-direitos-autorais.html` | 6,4 KB | Documento legal público |
| `dist/legal/legal.css` | 4,8 KB | Estilo compartilhado dos documentos públicos |
| `dist/legal/creditos-e-licencas.html` | 4,3 KB | Documento legal público |
| `dist/index.html` | 1,6 KB | Caminhos 100% relativos (`./`) + script oficial SDK v3 |
| `dist/favicon.svg` | 417 B | Ícone vetorial |
| `dist/manifest.webmanifest` | 397 B | Manifesto web |

- **Caminhos relativos (`base: './'`):** `APROVADO` — Verificado em `dist/index.html`, `AudioManager.ts`, `StartupSequence.tsx` e `LegalModal.tsx`. Nenhum ativo interno usa caminho absoluto `/...` incompatível com subdiretórios/iframes da CrazyGames.
- **Exclusão de minutas privadas no build:** `APROVADO` — Plugin `closeBundle` em `vite.config.ts` remove `autorizacao-de-uso-de-imagem.html` e `contrato-licenca-musical-remuneracao.html` de `dist/legal/` automaticamente.
- **Limites técnicos oficiais CrazyGames:**
  - Download inicial geral (`<= 50 MB`): `APROVADO` (`43 MB`).
  - Pacote total (`<= 250 MB`): `APROVADO` (`43 MB`).
  - Limite de arquivos (`<= 1.500`): `APROVADO` (`14` arquivos).
  - Mobile Homepage (`<= 20 MB`): `REPROVADO` (`43 MB` devido aos `38 MB` de `.wav` não comprimidos).
- **Dependências ociosas em `package.json`:** Identificadas dependências herdadas do template inicial não importadas em `src/`: `@google/genai`, `dotenv`, `express`, `motion`, `@types/express`, `autoprefixer`. Elas não entram no bundle final do navegador graças ao tree-shaking do Vite, mas recomenda-se removê-las antes da publicação final para higiene de projeto.
- **Dependência externa em `index.html`:** Google Fonts (`https://fonts.googleapis.com/...`) degrada com segurança para fontes do sistema quando offline, porém recomenda-se avaliar o empacotamento local de fontes WOFF2 caso se deseje autonomia offline visual total.
- **`npm audit`:** `NÃO TESTADO` (ausência de `package-lock.json` neste container; projeto usa `bun.lock`).

---

## 4. Conformidade com o CrazyGames HTML5 SDK v3

| Requisito CrazyGames SDK v3 | Implementação Verificada | Status |
|---|---|---|
| Inclusão oficial do script v3 | `<script data-crazygames-sdk="v3" src="https://sdk.crazygames.com/crazygames-sdk-v3.js" async></script>` em `index.html` | `APROVADO` |
| Inicialização correta (`await SDK.init()`) | `CrazyGamesAdapter.init()` aguarda carregamento assíncrono do script e chama `SDK.init()` antes de qualquer chamada de ciclo de vida | `APROVADO` |
| Detecção de `environment` | Suporte a `crazygames`, `local` e `disabled`; validado em Chromium com `environment: "local"` | `APROVADO` |
| Eventos de carregamento (`loadingStart` / `loadingStop`) | Chamados após `init()` concluído e encerrados ao final da carga de recursos; verificados no console do SDK em Chromium | `APROVADO` |
| Eventos de gameplay (`gameplayStart` / `gameplayStop`) | Acionados corretamente ao iniciar, pausar, retomar, encerrar partida e abrir overlays de anúncio | `APROVADO` |
| Evento `happytime()` | Disparado em conquistas relevantes sem spam | `APROVADO` |
| Anúncios (`ad.requestAd` midgame e rewarded) | Validação de callbacks (`adStarted`, `adFinished`, `adError`), bloqueio de anúncios durante `GamePhase.PLAYING`, trava anti-duplicação (`adInFlight`) e cooldown | `APROVADO` |
| Silenciamento de áudio em anúncios | Áudio é silenciado **somente** quando `adStarted` dispara e restaurado em `adFinished`/`adError`, evitando silêncio prematuro caso o anúncio falhe ou seja bloqueado | `APROVADO` |
| Integridade de recompensa (`rewarded`) | Nenhuma recompensa concedida em `adError`, ambiente offline ou adblock; proteção contra recompensa duplicada via ID de transação | `APROVADO` |
| Detecção de adblock (`ad.hasAdblock`) | Suportado com degradação segura sem travar o jogo | `APROVADO` |
| Conta de usuário (`user.isUserAccountAvailable`, `getUser`, `addAuthListener`) | Implementado em `CrazyGamesAdapter`; validado em Chromium local retornando usuário local (`User1`) | `APROVADO` |
| Persistência em nuvem (`data.getItem/setItem/removeItem`) | Integrado em `SaveManager` com mesclagem segura (`mergeWithRemoteRaw`) sem jamais sobrescrever/perder progresso local | `APROVADO` |
| Validação ao vivo no CrazyGames QA Tool / Developer Portal | Não acessível neste ambiente isolado | `NÃO TESTADO` |

---

## 5. Comunicação Online, Segurança, Anti-Fraude e Privacidade

- **Cliente HTTP desacoplado (`src/services/OnlineServiceClient.ts`):** `APROVADO` (coberto por testes unitários com respostas HTTP simuladas).
  - Rejeita automaticamente endpoints HTTP não seguros em produção (`https:` obrigatório; `http://localhost` permitido apenas em desenvolvimento).
  - Controla timeouts com `AbortController`.
  - Previne submissões duplicadas por meio de cabeçalho `X-Idempotency-Key` e controle de `runId` já submetido.
  - Enfileira submissões offline e reenvia automaticamente na reconexão (`online` / `flushPendingSubmissions()`).
  - Trata respostas `503`, falhas de rede e JSON malformado sem quebrar o jogo nem perder dados locais.
  - Não registra PII (dados pessoais identificáveis) em logs ou erros.
- **Integridade de corrida e privacidade de segredos (`RunIntegrityValidator` e `RankingService`):** `APROVADO` — Validação de consistência local e garantia testada de que palavras secretas e dicas nunca vazam no perfil público de ranking.
- **Backend de produção real (TLS, CORS, autenticação server-side, proteção anti-cheat no servidor):** `NÃO TESTADO` — Nenhum servidor backend remoto está implantado/configurado nesta entrega (`VITE_RANKING_API_URL` não definido).

---

## 6. Persistência de Dados, Recuperação de Falhas e Modo Offline

| Cenário Auditado | Evidência Real | Status |
|---|---|---|
| Recuperação de JSON corrompido em `localStorage` | Coberto por `LocalStorageAdapter` e validado em teste unitário | `APROVADO` |
| Mesclagem nuvem + local sem perda de progresso | `LocalStorageAdapter.mergeWithRemoteRaw` + `SaveManager.syncFromPlatform` validados em teste unitário (preserva maiores recordes e união de desbloqueios) | `APROVADO` |
| Persistência real após recarga de página (`page.reload`) | Verificado em Chromium: alteração em **Configurações → Qualidade Gráfica (`Baixo`)** gravou `"LOW"` em `serpent_rush_neon_wilds_v1` e manteve `"LOW"` após recarga | `APROVADO` |
| Funcionamento offline sem perda de dados | Verificado em Chromium com `context.setOffline(true)`: `navigator.onLine === false`, dados salvos mantidos intactos (`"LOW"`) e canvas 3D ativo sem exceções | `APROVADO` |
| Recuperação de perda de contexto WebGL | Verificado em Chromium via eventos `webglcontextlost` / `webglcontextrestored`: `defaultPrevented === true`, alerta `"Contexto Gráfico Suspenso"` exibido com pausa automática e removido automaticamente na restauração | `APROVADO` |

---

## 7. Compatibilidade Multiplataforma, Responsividade e Desempenho

| Plataforma / Navegador / Viewport | Evidência Medida | Status |
|---|---|---|
| Chromium Headless Desktop (`1440×900`) | Gameplay 3D ativo (`?autostart=1&seed=4242`), **60 FPS** medidos em janela de 1,2s (73 frames), **82,4 MB** JS Heap utilizado (`104 MB` total), **0 erros de console**, **0 erros de página** | `APROVADO` |
| Chromium Headless Laptop (`1280×720`) | Menu principal e modal **Configurações** (após correção de corte vertical) totalmente visíveis e clicáveis | `APROVADO` |
| Chromium Headless Mobile Portrait (`390×844`) | Modal **Legal e Direitos** e menu sem overflow horizontal (`scrollWidth: 390 === innerWidth: 390`) | `APROVADO` |
| Chromium Headless Mobile Landscape (`844×390`) | Menu principal (após correção responsiva por `max-height`) com todos os 9 botões visíveis dentro da viewport (`legalBtnRect.bottom: 234 <= 390`, `overflowX: false`) | `APROVADO` |
| Mozilla Firefox (Desktop/Mobile) | Não disponível no ambiente de execução | `NÃO TESTADO` |
| Microsoft Edge | Não disponível no ambiente de execução | `NÃO TESTADO` |
| Apple Safari (macOS / iOS) | Não disponível no ambiente de execução | `NÃO TESTADO` |
| Opera | Não disponível no ambiente de execução | `NÃO TESTADO` |
| Dispositivos físicos Android / iOS | Não disponíveis no ambiente de execução | `NÃO TESTADO` |

---

## 8. Defeitos Encontrados e Correções Aplicadas Nesta Auditoria

1. **Ativos duplicados e arquivos mortos (+37 MB):** Removidos os 2 arquivos `.wav` duplicados em `public/assets/aistudio/`, arquivo residual `Paste_November_16...`, pasta não utilizada `public/assets/crazygames/` e módulos órfãos (`BootLoader.ts`, `CrazyGamesIntroVideo.tsx`, `LoadingScreen.tsx`). O build caiu de `80 MB` para `43 MB`.
2. **Caminhos absolutos incompatíveis com subpaths de plataformas HTML5:** Convertidos para caminhos relativos (`./audio/...`, `./assets/aistudio/...`, `./legal/...`) em `AudioManager.ts`, `StartupSequence.tsx` e `LegalModal.tsx`.
3. **Ordem de inicialização do SDK CrazyGames e silenciamento prematuro de áudio:** Corrigido `Game.ts` para aguardar `await platform.init()` antes de chamar `loadingStart()`, e ajustado `runWithAdOverlayPause` para silenciar o áudio exclusivamente no callback `onAdStarted`.
4. **Camada de comunicação online e sincronização em nuvem:** Criado `OnlineServiceClient.ts` (HTTPS em produção, timeouts, idempotência, fila offline, resiliência 503/JSON inválido) e integrado ao `RankingService.ts`; adicionado merge seguro de `CrazyGames.SDK.data` no `SaveManager.ts` e `LocalStorageAdapter.ts`.
5. **Corte de botões no Mobile Landscape (`844×390`):** Detectado visualmente na Rodada 1 de Playwright (`Ranking`, `Créditos` e `Legal e Direitos` cortados na borda inferior). Corrigido em `TitleScreen.tsx` com adaptação de altura (`@media(max-height:500px)`), revalidado visualmente na Rodada 2 (`bottom: 234px <= 390px`).
6. **Corte do painel de Configurações em telas 720p (`1280×720`):** Detectado durante o teste automatizado de persistência em Playwright (botão `Baixo` fora da viewport). Convertidos os painéis **Configurações** e **Instruções** em `TitleScreen.tsx` para diálogos centralizados com rolagem interna (`max-h-[85vh] overflow-y-auto`) e botão `Fechar`, revalidado em `1280×720`.
7. **Exposição acidental de minutas administrativas no build de produção:** Adicionado hook `closeBundle` em `vite.config.ts` para excluir `autorizacao-de-uso-de-imagem.html` e `contrato-licenca-musical-remuneracao.html` de `dist/legal/`.

---

## 9. Testes Automatizados e Verificação em Navegador

- **Suíte unitária (`npx --yes tsx --test tests/*.test.ts`):** `APROVADO` — **89 testes executados, 89 aprovados, 0 falhas** (`3,96s`), incluindo a nova suíte `tests/CrazyGamesFinalAudit.test.ts` cobrindo SDK v3, `SaveManager` cloud merge, `OnlineServiceClient` (HTTPS, timeout, deduplicação, 503, JSON inválido, fila offline/reconexão) e conformidade dos documentos legais.
- **Compilação (`vite build`) e tipagem (`tsc --noEmit`):** `APROVADO` — 0 erros.
- **Verificação em navegador (Playwright Chromium):** `APROVADO` nas jornadas executadas:
  - Carregamento do SDK oficial v3 em ambiente `local` (`CrazyGames HTML SDK initialized {version: 3.8.0, environment: local}`).
  - Abertura do modal **Legal e Direitos**, carregamento real em `<iframe>` de todos os 4 documentos públicos (`Termos de Uso` [5.922 caracteres], `Política de Privacidade` [5.095], `Aviso de Direitos Autorais` [3.039], `Créditos e Licenças` [1.091]) e confirmação de ausência de qualquer referência às 2 minutas privadas no DOM público.
  - Abertura do modal **Créditos** confirmando os 9 testadores (incluindo `Paloma <3`), **Beda Beda** (SoundCloud), **AlaskaLx** (GitHub) e atalhos para os 4 documentos públicos.
  - Gameplay 3D, FPS (60 FPS), recuperação WebGL (`webglcontextlost`/`restored`), persistência após reload e continuidade offline.
  - *Nota técnica factual:* Durante o reload automatizado do teste que pula a abertura via `sessionStorage`, o navegador cancelou o download em andamento do vídeo `.mp4` da tela anterior (`net::ERR_ABORTED`), comportamento esperado de cancelamento de navegação e sem impacto ao usuário ou erros de console.

---

## 10. Distribuição Multiplataforma e Não Exclusividade

- Relatório dedicado criado em `/legal/RELATORIO_DISTRIBUICAO_E_EXCLUSIVIDADE.md`: `APROVADO`.
- A arquitetura mantém o padrão `PlatformAdapter` (`NullPlatformAdapter` + `CrazyGamesAdapter`), garantindo desacoplamento total de SDK, anúncios, contas e armazenamento.
- Não existe qualquer trava de domínio, exclusividade técnica ou impedimento no código para futuras distribuições na **Apple App Store**, **Google Play Store** ou versão **Web Standalone**.

---

## 11. Documentação Jurídica, Direitos Autorais, Créditos e Integração no Jogo

### 11.1. Documentos Criados em `/public/legal/` (e Espelho Administrativo em `/legal/administrativo/`)

| Documento | Caminho em `/public/legal/` | Exposto no Jogo / `dist/legal/` | Observações de Conformidade |
|---|---|---|---|
| Termos de Uso | `termos-de-uso.html` | Sim (público, v1.0, 19/11/2026) | Contém campos `PREENCHER` para identificação legal/contato real |
| Política de Privacidade (LGPD) | `politica-de-privacidade.html` | Sim (público, v1.0, 19/11/2026) | Fiel ao comportamento real auditado (sem backend ativo, `localStorage`, CrazyGames SDK); contém campos `PREENCHER` |
| Aviso de Direitos Autorais | `aviso-de-direitos-autorais.html` | Sim (público, v1.0, 19/11/2026) | Separa obra original (AlaskaLx), trilhas licenciadas (Beda Beda), marca CrazyGames e bibliotecas open-source |
| Créditos e Licenças | `creditos-e-licencas.html` | Sim (público, v1.0, 19/11/2026) | Lista exatamente os 9 testadores, Beda Beda, AlaskaLx e licenças MIT/Apache |
| Termo de Autorização de Uso de Imagem, Voz, Nome e Depoimento | `autorizacao-de-uso-de-imagem.html` | **NÃO** (privado, `noindex`, removido de `dist/legal/`) | Modelo em branco com `PREENCHER`; **não presume** autorização prévia de nenhum testador |
| Contrato de Licença de Uso Musical e Participação em Receita | `contrato-licenca-musical-remuneracao.html` | **NÃO** (privado, `noindex`, removido de `dist/legal/`) | Expressamente marcado como **MINUTA PARA NEGOCIAÇÃO E ASSINATURA** entre AlaskaLx e Beda Beda (`https://soundcloud.com/beda-beda1`), 10% da receita líquida mensal por plataforma, Anexo I listando `Trilha de corrida 1.wav` e `trilha de aparicação da aguia.wav` |

### 11.2. Integração na Interface do Jogo
- Botão **"Legal e Direitos"** integrado no Menu Principal (`TitleScreen.tsx`) e seção **"Legal e Direitos"** integrada no modal **Créditos** (`CreditsModal.tsx`), abrindo `LegalModal.tsx` com versão (`1.0`), data (`19/11/2026`), abas exclusivamente para os 4 documentos públicos e abertura em nova aba via `<a target="_blank" rel="noopener noreferrer">` (sem `window.open`).

---

## 12. Matriz Consolidada de Conformidade

| Área / Critério | Status |
|---|---|
| Build de produção (`vite build`) e verificação TypeScript (`tsc --noEmit`) | `APROVADO` |
| Suíte de testes automatizados (89/89 testes) | `APROVADO` |
| Caminhos relativos e limpeza de arquivos mortos/duplicados | `APROVADO` |
| Tamanho do pacote para limite geral CrazyGames (`43 MB <= 50 MB`, `14 <= 1.500` arquivos) | `APROVADO` |
| Tamanho do pacote para Mobile Homepage CrazyGames (`<= 20 MB`) | `REPROVADO` |
| Integração de código com CrazyGames HTML5 SDK v3 (eventos, anúncios, áudio, conta, data) | `APROVADO` |
| Validação real no CrazyGames QA Tool / Developer Portal (anúncios reais, adblock real, nuvem real) | `NÃO TESTADO` |
| Cliente HTTP seguro (`OnlineServiceClient`) em testes automatizados | `APROVADO` |
| Backend remoto real (HTTPS/CORS/autenticação/ranking online em produção) | `NÃO TESTADO` |
| Persistência local, reload, modo offline e recuperação de contexto WebGL (Chromium) | `APROVADO` |
| Responsividade e desempenho em Chromium Desktop (`1440×900`, `1280×720`) e Mobile (`390×844`, `844×390`) | `APROVADO` |
| Compatibilidade em Firefox, Edge, Safari, Opera e dispositivos físicos Android/iOS | `NÃO TESTADO` |
| Varredura de vulnerabilidades `npm audit` (ausência de `package-lock.json`) | `NÃO TESTADO` |
| Arquitetura multiplataforma sem exclusividade técnica | `APROVADO` |
| Estrutura técnica dos 6 documentos jurídicos e segregação público vs. privado | `APROVADO` |
| Prontidão jurídica final para publicação (campos `PREENCHER`, revisão advocatícia e assinatura musical) | `REPROVADO` |

---

## 13. Pendências Obrigatórias Antes da Publicação Oficial (Checklist Externo)

1. **Preencher todos os campos `PREENCHER`** nos 4 documentos públicos (`/public/legal/`) e nas 2 minutas privadas (`/legal/administrativo/`) com os dados reais do titular (nome civil/razão social, CPF/CNPJ, endereço, e-mail oficial de suporte/LGPD e foro).
2. **Negociar, revisar com advogado e assinar formalmente** a minuta `contrato-licenca-musical-remuneracao.html` com **Beda Beda** antes de monetizar ou publicar comercialmente as trilhas `Trilha de corrida 1.wav` e `trilha de aparicação da aguia.wav`.
3. **Obter autorização escrita individual** (via `autorizacao-de-uso-de-imagem.html`) antes de utilizar imagem, voz, depoimento ou nome em campanhas promocionais de qualquer testador ou terceiro.
4. **Otimização de áudio para Mobile Homepage (`<= 20 MB`):** Solicitar autorização formal à compositora para incluir versões comprimidas (OGG/AAC/MP3 de alta qualidade) das duas trilhas sonoras, o que reduziria o pacote `dist/` de `43 MB` para cerca de `8–10 MB`.
5. **Executar validação oficial na CrazyGames:** Submeter o pacote no CrazyGames Developer Portal e validar no **CrazyGames QA Tool** (fluxo real de anúncios midgame/rewarded, comportamento sob adblock real, login de usuário real e sincronização de dados em nuvem).
6. **Testar em navegadores e hardware reais:** Executar testes manuais em Firefox, Edge, Safari, Opera e smartphones físicos Android e iOS (incluindo áudio após gesto do usuário e rotação de tela).
7. **Higiene de dependências e auditoria de pacotes:** Remover as dependências ociosas de template em `package.json` (`@google/genai`, `dotenv`, `express`, `motion`, `@types/express`, `autoprefixer`), gerar `package-lock.json` e executar `npm audit`.
8. **Configurar backend real (opcional):** Caso deseje ranking global online entre jogadores, implantar API HTTPS dedicada com validação server-side e definir `VITE_RANKING_API_URL`.
