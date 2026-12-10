# CRAZYGAMES SDK AUDIT — SERPENT RUSH: NEON WILDS

**Versão alvo:** CrazyGames Basic Launch (HTML5 SDK v3)  
**Data da auditoria:** 2026-12-09  
**Suíte de validação automatizada:** `npx tsc --noEmit` (0 erros) e `npx tsx --test tests/*.test.ts` (**175/175 testes aprovados**)

---

## 1. Arquitetura Modular Implementada

O script oficial do SDK HTML5 v3 é carregado exclusivamente em `index.html` com atributo `async`:

```html
<script data-crazygames-sdk="v3" src="https://sdk.crazygames.com/crazygames-sdk-v3.js" async></script>
```

Toda a comunicação com `window.CrazyGames.SDK` foi centralizada e modularizada sob `src/platform/`, orquestrada pela fachada `CrazyGamesAdapter.ts`:

| Módulo | Arquivo | Responsabilidade |
| --- | --- | --- |
| Core & Init | `src/platform/CrazyGamesSDKManager.ts` | Aguarda script (timeout seguro), executa `await window.CrazyGames.SDK.init()` uma única vez, controla `environment`, `systemInfo.device.type` e política `CRAZYGAMES_BASIC_LAUNCH`. |
| Gameplay & Loading | `src/platform/CrazyGamesGameplayManager.ts` | Controla `loadingStart()`, `loadingStop()`, `gameplayStart()`, `gameplayStop()` e `happytime()` de forma idempotente e somente após `SDK.init()`. |
| Áudio da Plataforma | `src/platform/CrazyGamesAudioManager.ts` | Lê `SDK.game.settings.muteAudio` e registra/remove `addSettingsChangeListener` / `removeSettingsChangeListener` sem duplicação. |
| Persistência Data | `src/platform/CrazyGamesDataManager.ts` | Encapsula `SDK.data.getItem`, `setItem`, `removeItem` e `clear`, respeita limite de 1 MB, trata `dataModuleDisabled` e impede uso antes de `SDK.init()`. |
| Progresso da Coleção | `src/platform/CrazyGamesProgressManager.ts` | Calcula a conclusão real de coleção (70% cobras adquiríveis + 30% raras+) e reporta via `SDK.game.reportGameCompletedPercentage()` apenas quando há mudança real. |
| Leaderboard | `src/platform/CrazyGamesLeaderboardManager.ts` | Envio modular de distância (`SDK.leaderboard.submitScore`), **desativado por padrão no Basic Launch** (`leaderboardEnabled: false`). |
| Fachada | `src/platform/CrazyGamesAdapter.ts` | Implementa `PlatformAdapter` integrando todos os 6 módulos com fallback seguro em modo local/offline. |

---

## 2. Inventário de APIs do SDK v3

### APIs Utilizadas no Basic Launch
- `window.CrazyGames.SDK.init()`
- `window.CrazyGames.SDK.environment`
- `window.CrazyGames.SDK.game.loadingStart()` / `loadingStop()`
- `window.CrazyGames.SDK.game.gameplayStart()` / `gameplayStop()`
- `window.CrazyGames.SDK.game.happytime()`
- `window.CrazyGames.SDK.game.reportGameCompletedPercentage(percentage)`
- `window.CrazyGames.SDK.game.settings.muteAudio`
- `window.CrazyGames.SDK.game.addSettingsChangeListener()` / `removeSettingsChangeListener()`
- `window.CrazyGames.SDK.data.getItem()` / `setItem()` / `removeItem()` (e `clear()` apenas em reset explícito iniciado pelo jogador)

### APIs Garantidamente Ausentes / Bloqueadas no Basic Launch (Varredura em `src/`: 0 chamadas)
- **Contas/Auth:** `showAuthPrompt`, `showAccountLinkPrompt`, `getUser`, `getUserToken`, `getXsollaUserToken`, `addAuthListener` (nenhuma executada em `CRAZYGAMES_BASIC_LAUNCH = true`).
- **Multiplayer:** `inviteLink`, `showInviteButton`, `hideInviteButton`, salas ou sincronização artificial.
- **Anúncios / Banners:** `requestAd` (midgame/rewarded), `requestBanner`, `requestResponsiveBanner`, `clearBanner`, `clearAllBanners`.
- **Analytics / Compras Reais:** `analytics.trackOrder` (cristais do jogo são moeda gratuita interna, não IAP real).
- **Leaderboard:** `leaderboard.submitScore` bloqueado por política (`leaderboardEnabled: false`).

---

## 3. Classificação Oficial de Status

### IMPLEMENTADO E TESTADO
- Carregamento único e assíncrono do script `crazygames-sdk-v3.js` em `index.html`.
- Inicialização única via `await SDK.init()` com proteção contra timeout, rejeição e ausência do SDK.
- Bloqueio rigoroso de qualquer chamada ao módulo `SDK.data`, `SDK.game` ou `SDK.leaderboard` antes de `SDK.init()` concluir.
- Separação modular nos 6 gerenciadores especializados em `src/platform/`.
- Modo standalone/local totalmente funcional quando `window.CrazyGames` não existe ou `environment === 'disabled'`.
- Verificação automatizada de ausência de APIs proibidas (Auth, Ads, Banners, Multiplayer, `trackOrder`).

### IMPLEMENTADO, MAS AINDA NÃO TESTADO NA CRAZYGAMES
- Execução real dentro do ambiente de preview/QA da CrazyGames (`games.crazygames.com` / Developer Portal) validando a inicialização com o script oficial servido pela CDN da plataforma.
- Validação do detector automático de módulos do SDK da CrazyGames no upload do ZIP de produção.

### NÃO APLICÁVEL AO JOGO
- APIs de Multiplayer (`inviteLink`, `showInviteButton`, `hideInviteButton`, lobbies): *Serpent Rush: Neon Wilds* é um endless runner 3D single-player.
- `SDK.analytics.trackOrder`: o jogo não possui compras com dinheiro real / Xsolla IAP.
- Anúncios (`ad.requestAd`, `banner.*`): não integrados no escopo de Basic Launch.

### DEPENDE DE CONFIGURAÇÃO NO PAINEL DA CRAZYGAMES
- **Ativar "Progress Save" (Data Module)** nas configurações do jogo no CrazyGames Developer Portal; sem essa ativação, o SDK retorna erro `dataModuleDisabled` em produção.

### DEPENDE DE LIBERAÇÃO OU CONVITE DA PLATAFORMA
- Monetização com anúncios (Midgame/Rewarded Ads), Leaderboard oficial da plataforma e integração completa de Conta CrazyGames após aprovação do Basic Launch.

### PENDENTE DE CORREÇÃO
- Nenhum bloqueador identificado nesta auditoria local.
