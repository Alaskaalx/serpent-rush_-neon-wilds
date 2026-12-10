# CRAZYGAMES GAMEPLAY EVENTS REPORT — SERPENT RUSH: NEON WILDS

**Arquivos auditados:** `src/platform/CrazyGamesGameplayManager.ts`, `src/platform/CrazyGamesAdapter.ts`, `src/core/Game.ts`, `src/core/GameLoop.ts`

---

## 1. Mapeamento Exato de Eventos do Ciclo de Vida

Todos os eventos são disparados exclusivamente através de `CrazyGamesGameplayManager`, protegido por estado interno idempotente e condicionado à conclusão prévia de `await SDK.init()`.

| Evento SDK v3 | Quando é disparado no jogo | Proteções aplicadas |
| --- | --- | --- |
| `SDK.game.loadingStart()` | Início de `Game.runRealAssetBootstrap()`, imediatamente **após** `await initializePlatformSession()`. | Idempotente (`loadingActive`): nunca dispara duplicado nem antes de `SDK.init()`. |
| `SDK.game.loadingStop()` | Conclusão de `Game.runRealAssetBootstrap()`, antes de `GamePhase.READY` (mesmo em caso de falha não fatal no carregamento). | Garantido fora do `try/catch` de bootstrap: o estado de loading nunca fica preso. |
| `SDK.game.gameplayStart()` | `Game.startGame()`, `Game.resumeGame()`, `Game.restartGame()` (vindo de `PAUSED`/`GAME_OVER`) e `Game.performSafeRevive()`. | Idempotente (`gameplayActive`): nunca dispara dois `gameplayStart()` seguidos. |
| `SDK.game.gameplayStop()` | `Game.pauseGame()`, `Game.returnToMenu()`, `Game.finalizeGameOver()` e `Game.dispose()` (se estava em `PLAYING`). | Idempotente (`gameplayActive`): nunca dispara `gameplayStop()` sem `gameplayStart()` ativo. |
| `SDK.game.happytime()` | Novo recorde (`finalizeGameOver`), despertar de cobra secreta, compra de cobra rara de alto tier (`LENDARIA`/`MITICA`/`ESPECIAL`/`SECRETA`) e marcos de 25%/50%/75%/100% da coleção. | Cooldown mínimo de 15 segundos (`HAPPYTIME_COOLDOWN_MS = 15000`) para evitar spam. |

---

## 2. Correção Crítica Aplicada — Troca de Aba (`visibilitychange`)

Durante a auditoria foi identificado que `Game.handleVisibilityChange()` chamava `this.pauseGame()` (que acionava `SDK.game.gameplayStop()`) ao trocar de aba (`document.hidden === true`).

**Correção aplicada em `src/core/Game.ts` e `src/audio/AudioManager.ts`:**
- Ao ocultar a aba (`document.hidden === true`), o jogo **não** transiciona para `GamePhase.PAUSED` e **não** dispara `SDK.game.gameplayStop()`.
- O `GameLoop` já suspende automaticamente a simulação enquanto a aba está oculta (`document.hidden`), o buffer de entrada é limpo, os dados pendentes são salvos (`flushPendingSave()` + `persistAll()`) e o áudio Web Audio é suspenso silenciosamente via `audioManager.setVisibilitySuspended(true)` sem alterar preferências do jogador.
- Ao retornar à aba, o áudio é retomado via `setVisibilitySuspended(false)` (respeitando `platformMuted` e `audioMuted`) sem emitir `gameplayStart()` duplicado.

---

## 3. Classificação Oficial de Status

### IMPLEMENTADO E TESTADO
- Pareamento estrito e idempotente de `loadingStart()` / `loadingStop()` após `SDK.init()`.
- Pareamento estrito e idempotente de `gameplayStart()` / `gameplayStop()` em início, pausa, retomada, retorno ao menu, game over e encerramento.
- Correção e teste automatizado confirmando que troca de aba (`visibilitychange`) **não** dispara `gameplayStop()` nem pausa indevidamente (`tests/CrazyGamesComplianceFull.test.ts` — Cenários 15–17).
- `happytime()` restrito a conquistas reais de alto impacto com cooldown de 15 s.
- Sincronização de ranking em segundo plano movida para **depois** de `loadingStop()` para não atrasar o término do carregamento.

### IMPLEMENTADO, MAS AINDA NÃO TESTADO NA CRAZYGAMES
- Inspeção da linha do tempo de eventos no painel **CrazyGames QA Tool** (verificando transições reais de `loadingStart -> loadingStop -> gameplayStart -> gameplayStop` no iframe oficial).

### NÃO APLICÁVEL AO JOGO
- Eventos de ciclo de vida de salas multiplayer ou lobby online.

### DEPENDE DE CONFIGURAÇÃO NO PAINEL DA CRAZYGAMES
- Nenhuma configuração especial necessária para eventos de `SDK.game`.

### DEPENDE DE LIBERAÇÃO OU CONVITE DA PLATAFORMA
- Não aplicável (eventos de `SDK.game` fazem parte dos requisitos obrigatórios do Basic Launch).

### PENDENTE DE CORREÇÃO
- Nenhum item pendente.
