# Serpent Rush: Neon Wilds — Relatório de Conformidade CrazyGames Basic Launch

**Data da auditoria:** 2026-11-22  
**Modo de publicação configurado:** `CRAZYGAMES_BASIC_LAUNCH = true` (`src/config/platformConfig.ts`)  
**Stack:** React 19 + TypeScript + Three.js + Vite 8  
**Escopo:** Adequação integral da arquitetura existente para submissão **Basic Launch** da CrazyGames, mantendo todas as mecânicas, modelos 3D, biomas, águia mini-chefe, inimigo frontal, loja/inventário por cristais e camada preparada para Full Launch futuro.

---

## 1. Resumo Executivo

A build de produção (`dist/`) foi reduzida de **130,7 MB** (detectados anteriormente na submissão reprovada) para **9,71 MiB (10.185.171 bytes, 30 arquivos)** no pacote completo, e o **download inicial real até o primeiro `gameplayStart()`** medido em Chromium headless com cache limpo é de **3,604 MiB (3.778.815 bytes, 8 arquivos)** — **92,8% abaixo do limite máximo de 50 MB** e **82,0% abaixo da meta conservadora de 20 MB**.

Todas as chamadas de anúncios (`ad.*`, `banner.*`), autenticação/contas (`user.getUser`, `showAuthPrompt`, `showAccountLinkPrompt`, `addAuthListener`), leaderboards (`leaderboard.submitScore`), analytics (`analytics.trackOrder`) e multiplayer (`inviteLink`, `showInviteButton`) foram desativadas/eliminadas no modo Basic Launch, preservando apenas o subconjunto mínimo, limpo e auditável da **CrazyGames HTML5 SDK v3** (`init`, `game.loadingStart/Stop`, `game.gameplayStart/Stop`, `game.happytime`, `game.settings.muteAudio` + `addSettingsChangeListener`, e `data.getItem/setItem/removeItem/clear`).

---

## 2. Métricas Reais de Tamanho e Rede (Cache Limpo)

Medição realizada contra `vite preview` servindo a build real de produção (`npm run build`), em Chromium headless com cache limpo e SDK v3 simulado (`environment: 'crazygames'`).

### 2.1. Resumo Consolidado

| Métrica | Valor Medido | Limite / Meta CrazyGames | Status |
| :--- | :--- | :--- | :--- |
| **Arquivos baixados antes do menu** | **8 arquivos — 3.778.815 bytes (3,604 MiB)** | `<= 50 MB` (meta `<= 20 MB`) | **APROVADO** |
| **Arquivos baixados até o 1º `gameplayStart()`** | **8 arquivos — 3.778.815 bytes (3,604 MiB)** | `<= 50 MB` (meta `<= 20 MB`) | **APROVADO** |
| **Arquivos baixados após `gameplayStart()` (sob demanda)** | **3 arquivos — 1.347.631 bytes (1,285 MiB)** | Carregamento progressivo | **APROVADO** |
| **Trilha da águia baixada no início da sessão** | **0 bytes** (`trilha-aparicao-aguia.*` só baixa ao disparar o evento) | Sob demanda | **APROVADO** |
| **Total da sessão de gameplay inicial** | **11 arquivos — 5.126.446 bytes (4,889 MiB)** | `<= 50 MB` | **APROVADO** |
| **Tamanho total da build `dist/`** | **10.185.171 bytes (9,71 MiB / 9,8 MB)** | `<= 50 MB` (meta `<= 20 MB`) | **APROVADO** |
| **Quantidade total de arquivos na `dist/`** | **30 arquivos** | Limite saudável para CDN | **APROVADO** |
| **Tamanho do save no CrazyGames Data Module** | **10.838 bytes (~10,58 KiB)** | `<= 1 MB (1.048.576 bytes)` | **APROVADO** |
| **Tempo até o menu principal (com vídeo splash oficial)** | **6.139 ms** | Carregamento ágil | **APROVADO** |
| **Tempo até o 1º `gameplayStart()` (incluindo splash + clique Play)** | **8.682 ms** | Carregamento ágil | **APROVADO** |

> **Observação sobre os arquivos WAV originais (38 MB):** Os arquivos WAV originais permanecem exclusivamente em `audio-backups/` (fora de `public/` e fora de `dist/`), garantindo que **nunca** sejam empacotados no ZIP enviado à CrazyGames.

### 2.2. Detalhamento — Fase 1: Antes do Menu e até o 1º `gameplayStart()` (8 arquivos)

| Arquivo | Status HTTP | Tamanho (bytes) |
| :--- | :---: | ---: |
| `/` (`index.html`) | 200 | 5.817 |
| `/assets/balanceConfig-Dow3XkQR.js` | 200 | 7.752 |
| `/assets/index-Bz_MCy4J.css` | 200 | 70.178 |
| `/assets/vendor-react-B9ba6PoC.js` | 200 | 218.902 |
| `/assets/vendor-three-DJoUsTwR.js` | 200 | 555.664 |
| `/assets/index-Mbp03iz-.js` | 200 | 635.418 |
| `/assets/aistudio/CrazyGames_Logo_Stacked_White_7752beec.png` | 200 | 35.291 |
| `/assets/aistudio/CrazyGames_LogoAnim_OnGreen_HD_3e6d5427.mp4` | 206 | 2.249.793 |
| **Subtotal até o 1º `gameplayStart()`** | — | **3.778.815 (3,604 MiB)** |

### 2.3. Detalhamento — Fase 2: Carregamento Progressivo Após `gameplayStart()` (3 arquivos)

| Arquivo | Status HTTP | Tamanho (bytes) | Origem do Carregamento Tardio |
| :--- | :---: | ---: | :--- |
| `/assets/ChaserModels-CuNcQqz-.js` | 200 | 16.967 | `SceneManager.preloadDeferredRunVisuals()` pós-`gameplayStart` |
| `/assets/FrontalAdversaryModels-BBRyTFVd.js` | 200 | 5.890 | `SceneManager.preloadDeferredRunVisuals()` pós-`gameplayStart` |
| `/audio/trilha-corrida-1.ogg` | 200 | 1.324.774 | `AudioManager` sob demanda ao iniciar corrida (apenas 1 formato) |
| **Subtotal após `gameplayStart()`** | — | **1.347.631 (1,285 MiB)** | — |

### 2.4. Inventário Completo da Build de Produção (`dist/` — 30 arquivos, 10.185.171 bytes)

- **Mídia e Áudio (8 arquivos — 8,55 MiB):** `CrazyGames_LogoAnim_OnGreen_HD_3e6d5427.mp4` (2.249.793 B), `trilha-aparicao-aguia.ogg` (1.911.530 B), `trilha-aparicao-aguia.m4a` (1.749.045 B), `trilha-corrida-1.ogg` (1.324.774 B), `trilha-corrida-1.m4a` (1.272.742 B), `CrazyGames_Logo_Stacked_White_7752beec.png` (35.291 B), `favicon.svg` (417 B), `manifest.webmanifest` (397 B).
- **Bundle Inicial (6 arquivos — 1,42 MiB bruto / ~391 KiB gzip):** `index.html`, `index-*.css`, `index-*.js`, `vendor-three-*.js`, `vendor-react-*.js`, `balanceConfig-*.js`.
- **Chunks Lazy / Sob Demanda (11 arquivos — 113,1 KiB):** `ChaserModels-*.js`, `FrontalAdversaryModels-*.js`, `CustomizationModal-*.js`, `RankingModal-*.js`, `AbilitiesModal-*.js`, `MissionsStatsModal-*.js`, `ShopInventoryModal-*.js`, `GameOverModal-*.js`, `CreditsModal-*.js`, `LegalModal-*.js`, `SecretWordsModal-*.js`.
- **Documentos Legais Estáticos (5 arquivos — 35,0 KiB):** `termos-de-uso.html`, `politica-de-privacidade.html`, `aviso-de-direitos-autorais.html`, `creditos-e-licencas.html`, `legal.css`.

> **Otimizações adicionais de GPU/memória:** `EnvironmentManager` constrói apenas os materiais do bioma inicial (`ancient_forest`) antes do `gameplayStart()`, deferindo os 19 biomas secundários via `preloadSecondaryBiomes()` após o início do gameplay (com fallback instantâneo sob demanda caso qualquer bioma seja requerido antes).

---

## 3. Auditoria de Métodos da CrazyGames SDK v3

### 3.1. Métodos Ativamente Utilizados no Basic Launch

| Módulo | Método / Propriedade | Comportamento Verificado |
| :--- | :--- | :--- |
| **Core** | `SDK.init()` | Chamado **exatamente 1 vez** (idempotente via `initPromise` / `lastInitResult`), com timeout seguro e fallback offline. |
| **Core** | `SDK.environment` | Separação explícita entre `'crazygames'`, `'local'` e `'unavailable'`. |
| **Game** | `SDK.game.loadingStart()` / `loadingStop()` | Pareados de forma idempotente durante a inicialização dos recursos até o menu ficar pronto. |
| **Game** | `SDK.game.gameplayStart()` / `gameplayStop()` | **Nunca** disparado no menu inicial; `gameplayStart()` dispara somente ao clicar em Play / Resume / Restart; `gameplayStop()` dispara em Pause, Game Over, retorno ao menu, abertura de modal e `dispose()`. |
| **Game** | `SDK.game.happytime()` | Disparado apenas em marcos reais positivos (novo recorde, missão concluída, nível alcançado). |
| **Game** | `SDK.game.settings.muteAudio` + `addSettingsChangeListener` / `removeSettingsChangeListener` | Suporta ambas as assinaturas `(key, value)` (oficial SDK v3) e objeto `{ muteAudio }`; silenciamento da plataforma tem **prioridade absoluta** e bloqueia controles internos na UI (`AudioControlPopover`). |
| **Data** | `SDK.data.getItem` / `setItem` / `removeItem` / `clear` | Usado exclusivamente após `SDK.init()`, com payload JSON versionado (`schemaVersion: 2`), orçamento automático abaixo de **1 MB** (`1.048.576` bytes), sem escrita por frame e **nunca** chamando `data.clear()` na inicialização (somente mediante ação explícita de reset do usuário). |
| **Device** | `SDK.user?.systemInfo?.device?.type` (leitura passiva) | Usado apenas como sinal auxiliar junto a media queries CSS `(pointer: coarse)` / `(any-pointer: fine)` / `(any-hover: hover)` para distinguir notebooks touchscreen de celulares/tablets. |

### 3.2. Métodos Desativados / Removidos no Basic Launch (0 Chamadas Verificadas)

| Categoria | Métodos Bloqueados / Inexistentes | Status |
| :--- | :--- | :--- |
| **Ads (`ad.*`)** | `requestAd('midgame')`, `requestAd('rewarded')`, `hasAdblock()` | Desativados via `CRAZYGAMES_BASIC_LAUNCH = true` (`adsEnabled: false`); 0 botões de anúncio na UI. |
| **Banners (`banner.*`)** | `requestBanner`, `requestResponsiveBanner`, `clearBanner`, `clearAllBanners` | Inexistentes no código; 0 chamadas. |
| **User / Auth (`user.*`)** | `getUser`, `getUserToken`, `getXsollaUserToken`, `showAuthPrompt`, `showAccountLinkPrompt`, `addAuthListener` | Desativados em Basic Launch (`userAuthEnabled: false`); jogo 100% jogável como visitante; 0 chamadas. |
| **Leaderboard** | `leaderboard.submitScore` | Desativado em Basic Launch (`leaderboardEnabled: false`); 0 chamadas. |
| **Multiplayer / Invite** | `inviteLink`, `showInviteButton`, `hideInviteButton` | Inexistentes (jogo estritamente single-player); 0 chamadas. |
| **Analytics** | `analytics.trackOrder` | Inexistente; 0 chamadas. |

### 3.3. Sequência Real de Chamadas Capturada no Teste Automatizado (Desktop)

```text
1. init
2. game.addSettingsChangeListener
3. data.getItem
4. data.setItem
5. game.loadingStart
6. game.loadingStop
--- [Usuário no Menu Principal: 0 gameplayStart] ---
7. game.gameplayStart        (clique em Play)
8. data.setItem              (persistência de sessão)
9. game.gameplayStop         (clique em Pause)
10. game.gameplayStart       (clique em Resume)
11. game.gameplayStop        (retorno ao Menu Principal)
```

Total de chamadas proibidas (`ad.*`, `banner.*`, `user.*`, `leaderboard.*`, `analytics.*`, `invite*`): **0**.  
Total de `data.clear()` na inicialização: **0**.

---

## 4. Verificação de Áudio, Mobile, Responsividade e Viewports

### 4.1. Áudio & iOS Web Audio Recovery
- **`muteAudio` da CrazyGames:** Testado ao vivo em Chromium via `addSettingsChangeListener('muteAudio', true)` e `false`. Quando ativado pela plataforma, o banner `[data-testid="platform-mute-banner"]` é exibido imediatamente, todos os controles de áudio da UI ficam desabilitados e o ganho mestre é zerado sem sobrescrever a preferência salva do jogador.
- **Recuperação de `AudioContext` em iOS (`interrupted` / `suspended`):** Implementada via `AudioManager.recoverFromInterruption()` conectada a `ctx.onstatechange`, `visibilitychange`, `pageshow`, `focus` e gestos do usuário, sempre respeitando `platformMuted`.

### 4.2. Detecção de Dispositivo, CSS Guards e Safe Area
- **Classificação multi-sinal (`src/utils/deviceDetection.ts`):** Não depende exclusivamente de `maxTouchPoints` ou `ontouchstart`. Combina `systemInfo.device.type`, `(pointer: coarse)`, `(hover: none)`, `(any-pointer: fine)`, `(any-hover: hover)` e dimensões da viewport.
  - Verificado em Chromium com notebook touchscreen simulado (`1366×768`, `maxTouchPoints: 1`, `device.type: 'desktop'`): classificado como **`desktop`** com instruções de teclado.
- **Proteções CSS (`index.html` e `src/index.css`):** `-webkit-user-select: none`, `user-select: none`, `-webkit-touch-callout: none`, `-webkit-tap-highlight-color: transparent`, `overscroll-behavior: none`, `touch-action: none`, `viewport-fit=cover` e utilitários `.safe-area-frame` / `.safe-area-top-x` / `.safe-area-bottom-x` com `env(safe-area-inset-*)`.
- **Câmera em modo retrato (`src/graphics/CameraController.ts`):** Compensação automática de FOV quando `aspect < 1.0`, mantendo as 3 pistas e obstáculos completamente visíveis em smartphones verticais (`390×844`).

### 4.3. Matriz de Viewports Testados em Chromium Headless

| Cenário / Viewport | `deviceCategory` | Overflow Horizontal | Botão Play / Pause na Viewport | Erros de Página / 404 | Status Visual |
| :--- | :---: | :---: | :---: | :---: | :---: |
| **Desktop padrão (`1280×720`)** | `desktop` | Não | Sim / Sim | 0 / 0 | Sem cortes; canvas 1280×720 íntegro |
| **Iframe pequeno CrazyGames (`800×450`)** | `desktop` | Não | Sim / Sim | 0 / 0 | Todos os 9 botões do menu cabem sem sobreposição |
| **Mobile Retrato (`390×844`, touch)** | `mobile` | Não | Sim / Sim | 0 / 0 | 3 pistas totalmente visíveis; dicas touch ativas |
| **Mobile Paisagem (`844×390`, touch)** | `mobile` | Não | Sim / Sim | 0 / 0 | HUD e pista legíveis sem sobreposição |
| **Notebook Touchscreen (`1366×768`, `maxTouchPoints=1`)** | `desktop` | Não | Sim / Sim | 0 / 0 | Mantém UX desktop com dicas de teclado |
| **Modo Local / Offline (sem SDK CrazyGames)** | `desktop` | Não | Sim / Sim | 0 / 0 | Abre menu e gameplay sem tela branca |

---

## 5. Arquivos Criados e Modificados

- **Criados:**
  - `src/config/platformConfig.ts` — Flag central `CRAZYGAMES_BASIC_LAUNCH = true`, política de publicação e constantes oficiais de limite de dados (`1 MB`).
  - `src/utils/deviceDetection.ts` — Classificador multi-sinal (`classifyDeviceProfile`, `detectDeviceProfile`, `useDeviceProfile`).
  - `tests/CrazyGamesBasicLaunch.test.ts` — Suíte de testes de conformidade Basic Launch.
  - `CRAZYGAMES_BASIC_LAUNCH_COMPLIANCE.md` — Este relatório.
- **Modificados:**
  - `src/platform/PlatformAdapter.ts` — Adicionados `PlatformExecutionMode`, `PlatformDeviceType`, `getMode()`, `getDeviceType()`, `isBasicLaunchMode()`.
  - `src/platform/CrazyGamesAdapter.ts` — Inicialização única idempotente, bloqueio estrito de `ad.*`/`user.*`/`leaderboard.*` em Basic Launch, suporte à assinatura oficial `(key, value)` do `addSettingsChangeListener`, leitura de `systemInfo.device.type` e logs claros em desenvolvimento.
  - `src/storage/SaveManager.ts` — Validação de tamanho UTF-8 em bytes e compactação segura de históricos para respeitar o limite oficial de 1 MB da CrazyGames Data Module.
  - `src/audio/AudioManager.ts` — Recuperação de `AudioContext` em estado `'interrupted'`/`'suspended'` (iOS) com prioridade absoluta de `platformMuted`.
  - `src/ui/AudioControlPopover.tsx` — Bloqueio de todos os controles internos de áudio quando `platformMuted === true`.
  - `src/graphics/SceneManager.ts` — Carregamento dinâmico sob demanda (`import()`) de `ChaserModels` e `FrontalAdversaryModels` após `gameplayStart()`.
  - `src/environments/EnvironmentManager.ts` — Construção inicial apenas do bioma `ancient_forest` com pré-carregamento diferido dos 19 biomas secundários após `gameplayStart()`.
  - `src/graphics/CameraController.ts` — Adaptação de FOV em viewport retrato (`aspect < 1.0`).
  - `src/core/Game.ts` — Orquestração do carregamento diferido pós-`gameplayStart()`, omissão de chamadas automáticas de auth em Basic Launch, listeners de recuperação de áudio (`pageshow`/`focus`/`visibilitychange`) e propagação de `platformDeviceType`.
  - `index.html`, `src/index.css`, `src/App.tsx`, `src/ui/TitleScreen.tsx`, `src/ui/HUD.tsx` — `viewport-fit=cover`, safe areas, CSS guards mobile/iframe e dicas responsivas por dispositivo.
  - `tests/CrazyGamesFinalAudit.test.ts`, `tests/CrazyGamesDataI18n.test.ts`, `tests/Prompt13Requirements.test.ts` — Alinhamento com os defaults de Basic Launch.

---

## 6. Matriz Final de Conformidade (Honesta e Auditável)

| Requisito CrazyGames Basic Launch | Evidência / Método de Verificação | Classificação |
| :--- | :--- | :---: |
| **1. Download inicial `<= 50 MB` (meta `<= 20 MB`)** | Medido em Chromium cache limpo: **3,604 MiB** até 1º `gameplayStart()`; `dist/` total **9,71 MiB (30 arquivos)** | **APROVADO** |
| **2. Carregamento progressivo pós-`gameplayStart()`** | `ChaserModels`, `FrontalAdversaryModels`, biomas secundários e `trilha-corrida-1.ogg` carregam após `gameplayStart()`; `trilha-aparicao-aguia.*` fica em 0 B até o evento | **APROVADO** |
| **3. Inicialização oficial SDK v3 (única, idempotente, não bloqueante)** | `SDK.init()` chamado 1×; fallback local/offline validado sem tela branca | **APROVADO** |
| **4. Ciclo `loadingStart/Stop` e `gameplayStart/Stop` rigoroso** | 0 `gameplayStart` no menu; pareamento exato em Play/Pause/Resume/Menu validado via mock SDK v3 | **APROVADO** |
| **5. Anúncios (`ad.*` / `banner.*`) desativados no Basic Launch** | `CRAZYGAMES_BASIC_LAUNCH = true`; 0 chamadas de anúncio e 0 botões de anúncio na Loja/Menu/Game Over | **APROVADO** |
| **6. Login externo / Auth / Leaderboard desativados no Basic Launch** | 0 chamadas a `user.getUser`, `showAuthPrompt`, `showAccountLinkPrompt`, `addAuthListener`, `leaderboard.submitScore` | **APROVADO** |
| **7. CrazyGames Data Module (`<= 1 MB`, pós-`init`, sem `clear` automático)** | Save medido em **10.838 B (~10,6 KiB)**; compactação automática testada em unidade; 0 `data.clear()` no boot | **APROVADO** |
| **8. `muteAudio` da plataforma com prioridade absoluta** | Testado ao vivo em Chromium com `(key, value)` oficial; banner exibido, controles desabilitados e restauração limpa | **APROVADO** |
| **9. Single-player limpo (sem multiplayer / invite / analytics não usados)** | 0 chamadas ou referências a `inviteLink`, `showInviteButton`, `trackOrder` | **APROVADO** |
| **10. Responsividade Desktop, Iframe `800×450`, Mobile Retrato/Paisagem** | Verificado visualmente em 4 viewports + notebook touchscreen em Chromium headless, 0 erros de página, 0 404s | **APROVADO** |
| **11. Suíte de testes automatizados + TypeScript + Build + Lint** | **110/110** testes unitários aprovados; build Vite + TypeScript + lint limpos | **APROVADO** |
| **12. Teste em hardware físico iOS (Safari / WKWebView)** | Código de recuperação `'interrupted'` validado por teste unitário, porém **sem dispositivo iPhone/iPad físico neste ambiente** | **NÃO TESTADO** |
| **13. Teste em hardware físico Android (Chrome Mobile)** | Emulado em Chromium `390×844` / `844×390` com touch, porém **sem aparelho Android físico neste ambiente** | **NÃO TESTADO** |
| **14. Teste em Chromebook físico de 4 GB RAM** | Otimizações de memória e classificação desktop touchscreen implementadas, porém **sem Chromebook físico neste ambiente** | **NÃO TESTADO** |
| **15. Validação final no CrazyGames QA Tool / Developer Portal** | Requer upload do ZIP da pasta `dist/` no portal da CrazyGames pelo desenvolvedor | **NÃO TESTADO** |

---

## 7. Próximos Passos para Submissão na CrazyGames

1. Gerar o ZIP contendo **apenas o conteúdo interno da pasta `dist/`** (com `index.html` na raiz do ZIP — nunca incluir `audio-backups/`, `node_modules/` ou `src/`).
2. Submeter o ZIP no **CrazyGames Developer Portal** e executar o **CrazyGames QA Tool** (verificando `loadingStart/Stop`, `gameplayStart/Stop`, `muteAudio` e `Data Module` no iframe real da plataforma).
3. Realizar um smoke test rápido em um smartphone físico (iOS Safari e Android Chrome) para validar gestos de toque, recuperação de áudio pós-bloqueio de tela e safe areas com notch.
