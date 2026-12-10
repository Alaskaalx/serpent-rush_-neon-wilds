# CRAZYGAMES QA CHECKLIST — SERPENT RUSH: NEON WILDS

Checklist técnica e funcional alinhada aos critérios de revisão do **CrazyGames Basic Launch** (Desktop, Notebook, Chromebook, Tablet e Mobile — Chrome e Edge).

---

## 1. Matriz de Verificação de QA

| # | Requisito de QA CrazyGames | Evidência / Implementação | Classificação |
| --- | --- | --- | --- |
| 1 | `index.html` na raiz da build + caminhos 100% relativos | `vite.config.ts` (`base: './'`), verificado em `dist/index.html` e `tests/CrazyGamesWhiteScreenFix.test.ts` | **IMPLEMENTADO E TESTADO** |
| 2 | Sem tela branca com ou sem SDK da CrazyGames | Fallback HTML `#boot-fallback`, `AppErrorBoundary`, init assíncrono não bloqueante com timeout | **IMPLEMENTADO E TESTADO** |
| 3 | Carregamento único do SDK HTML5 v3 (`crazygames-sdk-v3.js`) | `<script data-crazygames-sdk="v3" async>` em `index.html` + `CrazyGamesSDKManager` | **IMPLEMENTADO E TESTADO** |
| 4 | Nenhuma chamada ao SDK antes de `await SDK.init()` | Guardas estritas em todos os 6 módulos (`CrazyGames*Manager.ts`) + Cenário 3 | **IMPLEMENTADO E TESTADO** |
| 5 | Download inicial ≤ 50 MB (e ≤ 20 MB mobile) | **3,66 MB** inicial (2,55 MB gzip) e **9,78 MB** total em `dist/` | **IMPLEMENTADO E TESTADO** |
| 6 | Jogabilidade completa como convidado (sem login/cadastro) | `CRAZYGAMES_BASIC_LAUNCH = true`, 0 chamadas a `SDK.user.*` | **IMPLEMENTADO E TESTADO** |
| 7 | Salvamento via `SDK.data` (progresso, cristais, cobras, letras, inventário, idioma) | `CrazyGamesDataManager` + `SaveManager` + migração validada + Cenários 4–12 | **IMPLEMENTADO E TESTADO** |
| 8 | Ativação de "Progress Save" no painel CrazyGames | Necessário marcar opção no Developer Portal para habilitar `SDK.data` em produção | **DEPENDE DE CONFIGURAÇÃO NO PAINEL DA CRAZYGAMES** |
| 9 | Eventos `loadingStart` / `loadingStop` pareados | `CrazyGamesGameplayManager` + `Game.runRealAssetBootstrap()` + Cenário 17 | **IMPLEMENTADO E TESTADO** |
| 10 | Eventos `gameplayStart` / `gameplayStop` pareados | Início, pausa, retomada, menu, game over e `dispose()` + Cenários 15–16 | **IMPLEMENTADO E TESTADO** |
| 11 | Troca de aba (`visibilitychange`) NÃO dispara `gameplayStop()` | `Game.handleVisibilityChange()` suspende apenas áudio e limpa buffer sem pausar estado | **IMPLEMENTADO E TESTADO** |
| 12 | `muteAudio` da plataforma silencia 100% do áudio (músicas, SFX, UI, vídeo intro) | `CrazyGamesAudioManager` + `AudioManager.setPlatformMuted` + `StartupSequence` prop `muted` | **IMPLEMENTADO E TESTADO** |
| 13 | Sem botão próprio de fullscreen (usa o da CrazyGames) | Varredura em `src/`: 0 ocorrências de `requestFullscreen` / botões de tela cheia | **IMPLEMENTADO E TESTADO** |
| 14 | Sem links externos indesejados, sem popups (`window.open`/`alert`) | Nenhuma abertura de janela externa ou bloqueio modal nativo | **IMPLEMENTADO E TESTADO** |
| 15 | Idioma inglês como padrão + PT-BR opcional persistido | `DEFAULT_LOCALE = 'en'`, seletor EN/PT-BR salvo em `SDK.data` | **IMPLEMENTADO E TESTADO** |
| 16 | Sem chamadas de Ads, Banners, Multiplayer ou `trackOrder` no Basic Launch | Varredura estática em `src/` (0 chamadas) + Cenários 18–20 e 24 | **IMPLEMENTADO E TESTADO** |
| 17 | Relato real de conclusão de coleção (`reportGameCompletedPercentage`) | `CrazyGamesProgressManager` (70%/30% sobre 119 cobras reais) + Cenário 22 | **IMPLEMENTADO E TESTADO** |
| 18 | Controles responsivos (teclado + toque/swipe + botão de pausa/habilidade) | `InputManager` com gestos touch, setas/WASD/Espaço/ESC e prevenção de scroll da página | **IMPLEMENTADO E TESTADO** |
| 19 | Validação visual e funcional no CrazyGames QA Tool (Chrome, Edge, Mobile) | Pendente de execução no ambiente web real da CrazyGames após upload do ZIP | **IMPLEMENTADO, MAS AINDA NÃO TESTADO NA CRAZYGAMES** |
| 20 | Monetização com anúncios e Leaderboard oficial | Desativados intencionalmente para o Basic Launch | **DEPENDE DE LIBERAÇÃO OU CONVITE DA PLATAFORMA** |

---

## 2. Roteiro Rápido de Teste Manual no CrazyGames QA Tool (Após Upload)

1. Habilitar **Progress Save (Data Module)** no CrazyGames Developer Portal.
2. Abrir o jogo no QA Tool no Chrome e no Edge: confirmar ausência de erros no Console e sequência `init -> loadingStart -> loadingStop`.
3. Acionar o botão **Mute** da barra da CrazyGames durante o vídeo de introdução, no menu, na corrida e na perseguição da Águia: confirmar silêncio imediato e restauração limpa ao desmutar.
4. Alternar de aba durante a corrida e voltar: confirmar que o QA Tool **não** registra `gameplayStop` indevido na troca de aba, e que o áudio silencia enquanto a aba está oculta.
5. Coletar cristais, comprar uma cobra ou item na loja, mudar idioma e recarregar a página (F5): confirmar recuperação integral via `SDK.data`.
6. Pausar, retomar, morrer (Game Over) e voltar ao menu: confirmar pareamento exato de `gameplayStart` e `gameplayStop`.

---

## 3. Resumo das 6 Categorias Obrigatórias

- **IMPLEMENTADO E TESTADO:** Itens 1–7 e 9–18 da matriz acima (175/175 testes automatizados aprovados).
- **IMPLEMENTADO, MAS AINDA NÃO TESTADO NA CRAZYGAMES:** Item 19 (validação ao vivo no QA Tool da CrazyGames em Chrome, Edge e mobile).
- **NÃO APLICÁVEL AO JOGO:** Multiplayer, lobbies, chat, compras com dinheiro real (`trackOrder`).
- **DEPENDE DE CONFIGURAÇÃO NO PAINEL DA CRAZYGAMES:** Item 8 (ativação de **Progress Save** para habilitar `SDK.data`).
- **DEPENDE DE LIBERAÇÃO OU CONVITE DA PLATAFORMA:** Item 20 (Ads, Banners, Leaderboard oficial e Conta CrazyGames pós-Basic Launch).
- **PENDENTE DE CORREÇÃO:** Nenhum item pendente.
