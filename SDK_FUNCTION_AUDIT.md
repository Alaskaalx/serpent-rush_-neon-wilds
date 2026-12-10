# SERPENT RUSH: NEON WILDS — AUDITORIA DE FUNÇÕES DO SDK CRAZYGAMES

## 1. Escopo da Auditoria

Inspeção integral de `src/config/platformConfig.ts`, `src/platform/CrazyGamesAdapter.ts`, `src/platform/PlatformAdapter.ts`, `src/storage/SaveManager.ts` e `src/core/Game.ts` verificando cada módulo e método da **CrazyGames SDK v3** sob a política de **Basic Launch** (`CRAZYGAMES_BASIC_LAUNCH = true`).

---

## 2. Mapa Completo de Chamadas SDK (Basic Launch)

| Módulo SDK | Função | Estado no Basic Launch | Comportamento Auditado no Código | Status |
| :--- | :--- | :--- | :--- | :--- |
| Core | `SDK.init()` | Ativo | Executado com timeout e fallback seguro; ausência do SDK não causa tela branca | `PASSOU` |
| Core | `SDK.environment` | Ativo | Lido de forma segura (`local` / `crazygames` / `disabled`), exposto em diagnóstico DEV | `PASSOU` |
| Game | `game.loadingStart()` | Ativo | Chamado exclusivamente após `await SDK.init()` no início do bootstrap | `PASSOU` |
| Game | `game.loadingStop()` | Ativo | Chamado exatamente uma vez quando `assetsReady = true` (inclusive em fallback de erro) | `PASSOU` |
| Game | `game.gameplayStart()` | Ativo | Chamado ao entrar/retomar/reiniciar corrida (`PLAYING`); guarda contra duplicidade | `PASSOU` |
| Game | `game.gameplayStop()` | Ativo | Chamado em `pauseGame`, `returnToMenu` e `finalizeGameOver`; nunca duplicado nem chamado sem pausa real | `PASSOU` |
| Game | `game.happytime()` | Ativo | Disparado apenas em marcos maiores (novo recorde ou desbloqueio de cobra secreta) | `PASSOU` |
| Game | `game.settings.muteAudio` + listener | Ativo | Lido na inicialização e observado continuamente; sobrepõe controles internos de áudio/SFX/música | `PASSOU` |
| Game | `inviteLink` / Multiplayer | Não utilizado | Zero chamadas no código-fonte | `PASSOU` |
| Data | `data.getItem()` | Ativo | Leitura na carga e em `syncFromPlatform()` com validação e fallback local | `PASSOU` |
| Data | `data.setItem()` | Ativo | Gravação versionada (v3), compacta (`< 1 MB`), serializada por trava de escrita | `PASSOU` |
| Data | `data.removeItem()` | Ativo (reset explícito) | Usado por `SaveManager.reset()` acionado somente pelo botão de reset do usuário | `PASSOU` |
| Data | `data.clear()` | Restrito | Nunca chamado em inicialização, migração ou fluxo normal do jogo | `PASSOU` |
| Ad | `ad.requestAd('midgame' \| 'rewarded')` | Desativado | Bloqueado por `adsEnabled: false`; zero chamadas e zero botões/esperas na UI | `PASSOU` |
| Banner | `banner.requestBanner` / `requestResponsiveBanner` / `clearBanner` / `clearAllBanners` | Desativado | Zero chamadas em todo o projeto | `PASSOU` |
| User | `user.getUser` / `showAuthPrompt` / `showAccountLinkPrompt` / `getUserToken` / `getXsollaUserToken` / auth listener | Desativado | Bloqueado por `userAuthEnabled: false`; jogo funciona 100% em modo convidado | `PASSOU` |
| Leaderboard | `leaderboard.submitScore` | Desativado | Bloqueado por `leaderboardEnabled: false`; ranking local mantido | `PASSOU` |
| Analytics | `analytics.trackOrder` | Não utilizado | Zero chamadas no projeto | `PASSOU` |
| Portal QA | Validação de telemetria SDK no CrazyGames QA Tool | Externo | Requer execução dentro do CrazyGames Developer Portal / QA Tool | `PENDENTE DE CONFIGURAÇÃO EXTERNA` |

---

## 3. Verificação por Testes Automatizados

- `tests/CrazyGamesBasicLaunch.test.ts`: verifica que nenhum módulo proibido (Ad, Banner, User, Leaderboard) é invocado em Basic Launch e que o ciclo `init -> loadingStart -> loadingStop -> gameplayStart -> gameplayStop` funciona sem falhas com ou sem SDK.
- `tests/CrazyGamesDataI18n.test.ts`: valida `SDK.data` (`getItem`, `setItem`, `removeItem`, `clear`), merge nuvem+local, resiliência a JSON corrompido, limite 1 MB, `muteAudio` da plataforma e persistência de idioma (`en` / `pt-BR`).
- `tests/CrazyGamesWhiteScreenFix.test.ts`: valida ausência de blocos `catch {` sem parâmetro, caminhos relativos na build e inicialização resiliente fora da CrazyGames.
