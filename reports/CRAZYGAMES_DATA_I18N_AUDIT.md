# SERPENT RUSH: NEON WILDS — RELATÓRIO DE AUDITORIA: CRAZYGAMES DATA SDK, ÁUDIO DA PLATAFORMA E INTERNACIONALIZAÇÃO

**Data da Auditoria:** 2026-11-19  
**Escopo:** Integração oficial do módulo Data do CrazyGames SDK v3, suporte ao silenciamento de áudio da plataforma (`muteAudio`), internacionalização completa (`en` padrão / `pt-BR` alternativo), persistência de idioma e validação automatizada e em navegador headless.  
**Escala de Status Utilizada:** Exclusivamente `APROVADO`, `REPROVADO` e `NÃO TESTADO`.

---

## 1. RESUMO EXECUTIVO

| Área Auditada | Status | Observação |
|---|---|---|
| CrazyGames Data SDK v3 (integração de código, métodos oficiais, fallback e mesclagem) | **APROVADO** | Implementado exclusivamente com métodos oficiais `getItem`, `setItem`, `removeItem` e `clear` após `await SDK.init()`, centralizado em `SaveManager`. |
| Silenciamento de Áudio da Plataforma (`muteAudio`) | **APROVADO** | Lê `SDK.game.settings.muteAudio`, escuta `addSettingsChangeListener` / `removeSettingsChangeListener`, suporta `?muteAudio=true` local e impõe prioridade absoluta sobre música de corrida, música da águia, SFX, pausa, retomada e anúncios. |
| Internacionalização (`en` padrão / `pt-BR` alternativo) | **APROVADO** | 508 chaves em `en` e 508 chaves em `pt-BR` (paridade 100%, 0 chaves ausentes, fallback seguro para `en`, zero vazamento de chaves brutas ou palavras secretas). |
| Seletor de Idioma (`Language / Idioma`) e Persistência | **APROVADO** | Botões textuais `English` e `Português (Brasil)` disponíveis em Configurações e no Menu de Pausa; troca imediata sem reiniciar corrida; persistência validada após recarregamento em Chromium headless. |
| Compatibilidade Visual e Responsiva (Desktop e Mobile) | **APROVADO** | Validado em `1440×900`, `1280×720` e `390×844` nos dois idiomas, sem overflow horizontal, sem sobreposição de botões e preservando modelos 3D, animações e gameplay. |
| Testes Automatizados Unitários (97 testes) | **APROVADO** | 97/97 aprovados (`npx tsx --test tests/*.test.ts`), compilação Vite (`npm run build`) e checagem TypeScript (`tsc --noEmit`) sem erros. |
| Validação em Produção no Portal Oficial CrazyGames (nuvem multi-dispositivo, botão de mudo do shell e entrega real de anúncios) | **NÃO TESTADO** | Requer publicação/teste no ambiente real do portal CrazyGames (`environment: "crazygames"`). |

---

## 2. INTEGRAÇÃO DO CRAZYGAMES DATA SDK v3

### 2.1. Arquitetura Centralizada e Métodos Oficiais Utilizados
- **Módulos envolvidos:** `src/platform/CrazyGamesAdapter.ts`, `src/platform/PlatformAdapter.ts`, `src/storage/SaveManager.ts`, `src/storage/LocalStorageAdapter.ts`, `src/core/Game.ts`.
- **Métodos oficiais utilizados (SDK v3):**
  - `await window.CrazyGames.SDK.init()` antes de qualquer operação no módulo `data` ou ciclo de vida.
  - `window.CrazyGames.SDK.data.getItem(key)`
  - `window.CrazyGames.SDK.data.setItem(key, value)`
  - `window.CrazyGames.SDK.data.removeItem(key)`
  - `window.CrazyGames.SDK.data.clear()`
  - `window.CrazyGames.SDK.user.getUser()`, `addAuthListener`, `removeAuthListener` para ressincronização automática em transições convidado ↔ usuário autenticado.
- **Ausência de métodos inventados:** Nenhum método fora da especificação oficial da documentação do CrazyGames SDK v3 foi utilizado.
- **Prevenção de conflito entre `localStorage` e `SDK.data`:** Quando `SDK.data` está ativo (`isDataStorageAvailable() === true`), `SaveManager.save()` persiste exclusivamente via `SDK.data.setItem(...)` e só recorre ao fallback local caso a escrita no SDK falhe com exceção. Fora do CrazyGames (modo standalone/offline/dev sem SDK), o jogo usa `LocalStorageAdapter` de forma transparente.
- **Proteção contra perda de progresso e corrupção:**
  - JSON corrompido ou truncado em `SDK.data` jamais sobrescreve dados locais válidos.
  - `LocalStorageAdapter.mergeSnapshots(local, remote)` preserva o maior avanço (`highScore`, `totalCrystals`, `walletCrystals`, `xp`, `level`, níveis de habilidades, inventário, estatísticas, progresso de missões e ranking), faz união de itens desbloqueados e letras secretas coletadas, e deduplica `purchaseHistory` (por `id`) e `processedRewardTxIds`.
  - Migração automática de saves legados (v1 sem `schemaVersion` ou sem campo `language`) para `schemaVersion: 2`, adotando `language: "en"` e `languageExplicitlySet: false`.
  - Nenhum segredo, token privado ou chave de API é armazenado ou exposto no cliente.

### 2.2. Campos Persistidos (`PersistedPlayerData` — `schemaVersion: 2`)
- **Metadados & Preferência de Idioma:** `schemaVersion`, `language` (`'en' | 'pt-BR'`), `languageExplicitlySet`, `updatedAtMs`.
- **Economia & Progressão:** `highScore`, `totalCrystals`, `walletCrystals`, `xp`, `level`, `purchaseHistory`, `lastRewardedAdTimestampMs`, `processedRewardTxIds`.
- **Customização & Coleção Secreta:** `selectedSkinId`, `unlockedSkins`, `selectedHatId`, `unlockedHats`, `selectedEffectId`, `unlockedEffects`, `selectedCharacterId`, `unlockedCharacters`, `collectedLettersByWord`, `runsSinceLastLetter`, `lastSpawnedWordId`, `lastSpawnedLetter`, `lastLetterTimestampMs`.
- **Habilidades & Inventário:** `abilities` (9 habilidades, níveis 1–10), `equippedAbilityId`, `inventory` (incluindo cargas de Escudo e Revive), `shieldEquipped`, `shieldConsumedNotice`.
- **Missões, Estatísticas & Ranking:** `missions`, `activeRunMissionIds`, `recentMissionIds`, `dailyCycleKey`, `weeklyCycleKey`, `stats`, `rankingState`.
- **Áudio, Controles & Gráficos:** `audioMuted`, `musicEnabled`, `masterVolume`, `musicVolume`, `sfxVolume`, `doubleTapWindowMs`, `quality`.

---

## 3. SILENCIAMENTO DE ÁUDIO DA PLATAFORMA (`muteAudio`)

- **APIs oficiais utilizadas:**
  - Leitura inicial de `window.CrazyGames.SDK.game.settings?.muteAudio` após `await SDK.init()`.
  - Assinatura dinâmica via `window.CrazyGames.SDK.game.addSettingsChangeListener(...)` e limpeza garantida em `dispose()` via `removeSettingsChangeListener(...)`.
  - Suporte ao parâmetro local `?muteAudio=true` para simulação determinística em testes fora do portal.
- **Hierarquia estrita em `src/audio/AudioManager.ts`:**
  - `isEffectivelyMuted()` retorna `true` sempre que `platformMuted || adMuted || muted`.
  - Enquanto `platformMuted === true`:
    - Música principal de corrida (`Trilha de corrida 1.wav`), música de batalha da águia (`trilha de aparicação da aguia.wav`), crossfades equal-power e efeitos sonoros (SFX Web Audio) ficam completamente silenciados (`MUSIC_MUTED`).
    - Alterações internas de volume, desmutar manual, pausa/retomada de corrida, transição de bioma, início/fim de batalha da águia e término de anúncios **nunca** reativam o áudio.
    - A interface (`AudioControlPopover.tsx`, `HUD.tsx`, `TitleScreen.tsx`, `PauseModal.tsx`) exibe aviso claro de silenciamento pela plataforma (`Platform Muted` / `Plataforma Muda`) e desabilita o controle de reativação local até que a plataforma libere o som.
  - Quando a plataforma desativa `muteAudio` via listener, o estado interno configurado pelo jogador (volumes e mudo local) é restaurado automaticamente sem instâncias duplicadas de áudio.

---

## 4. INTERNACIONALIZAÇÃO (`en` PADRÃO / `pt-BR` ALTERNATIVO)

- **Estrutura criada em `src/i18n/`:**
  - `src/i18n/types.ts` — tipagem estrita `LocaleId = 'en' | 'pt-BR'`, `DEFAULT_LOCALE = 'en'`.
  - `src/i18n/locales/en.ts` — **508 chaves** em inglês natural (idioma padrão em primeira abertura e em saves legados).
  - `src/i18n/locales/pt-BR.ts` — **508 chaves** em português brasileiro natural (idioma alternativo).
  - `src/i18n/index.ts` — motor `i18n` com interpolação `{var}`, fallback automático para `en`, sincronização de `document.documentElement.lang`, `formatNumber`, `formatPercent` e hook reativo `useI18n()`.
  - `src/i18n/catalogTranslations.ts` — tradução completa de biomas, estágios, missões, habilidades, skins, chapéus, efeitos, loja, requisitos de desbloqueio, perseguidores e nomes públicos não-vazadores dos personagens secretos.
- **Cobertura de interface:** 100% dos fluxos localizados (`index.html`, `StartupSequence`, `TitleScreen`, `HUD`, `PauseModal`, `GameOverModal`, `ShopInventoryModal`, `AbilitiesModal`, `CustomizationModal`, `SecretWordsModal`, `MissionsStatsModal`, `RankingModal`, `CreditsModal`, `LegalModal`, `AudioControlPopover`, além de notificações e mensagens dinâmicas em `Game.ts`).
- **Seletor de idioma:** Rótulo bilíngue `Language / Idioma` com botões textuais claros `English` e `Português (Brasil)` (sem dependência exclusiva de bandeiras), presente tanto em Configurações do Menu Principal quanto no Menu de Pausa, aplicando mudança imediata sem reiniciar a partida em andamento.
- **Integridade de segredos:** Auditoria automatizada e visual confirmou que nenhuma das 13 palavras secretas, dicas, pistas ou identidades de personagens bloqueados é exposta em `en` ou `pt-BR`, e até os nomes desbloqueados em inglês foram desenhados sem colidir com nenhum código secreto.
- **Preservação de créditos:** Todos os créditos oficiais (`AlaskaLx`, compositor `Beda Beda` com SoundCloud e os 9 testadores oficiais) permanecem intactos nos dois idiomas.

---

## 5. MATRIZ DE TESTES EXECUTADOS

### 5.1. Cenários Obrigatórios (Unitários + Navegador Headless)

| # | Cenário Testado | Evidência / Método | Status |
|---|---|---|---|
| 1 | Primeira abertura em inglês (`en`) por padrão | `CrazyGamesDataI18n.test.ts` + Chromium `1440×900` (`i18n-r1-en-desktop.png`) | **APROVADO** |
| 2 | Troca de idioma para `Português (Brasil)` com atualização imediata | Settings (`i18n-r1-pt-settings-desktop.png`) + PauseModal (`i18n-r1-mobile-pause-pt.png`) | **APROVADO** |
| 3 | Recarregamento da página mantém `Português (Brasil)` | Reload via Chromium headless após troca em Settings e após troca no PauseModal | **APROVADO** |
| 4 | Retorno para `English` e persistência após recarregamento | Reload via Chromium headless + `CrazyGamesDataI18n.test.ts` | **APROVADO** |
| 5 | Salvamento com usuário convidado via `SDK.data` (`getItem`, `setItem`, `removeItem`, `clear`) | `CrazyGamesDataI18n.test.ts` (mock oficial SDK v3) + SDK v3 em modo `local` no Chromium | **APROVADO** |
| 6 | Salvamento e sincronização com usuário autenticado (`getUser`, `addAuthListener`, mesclagem sem duplicação) | `CrazyGamesDataI18n.test.ts` (mock oficial SDK v3) | **APROVADO** |
| 7 | Fallback local seguro sem CrazyGames SDK / modo offline | `CrazyGamesDataI18n.test.ts` + `LocalStorageAdapter.test` | **APROVADO** |
| 8 | Resiliência a falha de leitura/escrita e JSON corrompido no `SDK.data` | `CrazyGamesDataI18n.test.ts` (dados válidos preservados sem sobrescrita) | **APROVADO** |
| 9 | Migração de save legado sem campo `language` para `en` + `schemaVersion: 2` | `CrazyGamesDataI18n.test.ts` | **APROVADO** |
| 10 | Paridade de chaves `en` / `pt-BR` (508/508), fallback para `en` e zero chaves brutas | `CrazyGamesDataI18n.test.ts` + verificação de contagem (508/508) | **APROVADO** |
| 11 | Sigilo absoluto de palavras secretas, dicas e silhuetas nos dois idiomas | `CrazyGamesDataI18n.test.ts` + `Prompt13Requirements.test.ts` + inspeção Workshop no Chromium | **APROVADO** |
| 12 | `muteAudio: true` da plataforma silencia música, batalha da águia e SFX acima dos controles internos | `CrazyGamesDataI18n.test.ts` + Chromium `?muteAudio=true&autostart=1` (`i18n-r1-platform-mute.png`, `i18n-r2-verify.png`) | **APROVADO** |
| 13 | Crossfade de batalha da águia, anúncios, pausa e retomada respeitam prioridade do `muteAudio` | `CrazyGamesDataI18n.test.ts` (testes 13–15) | **APROVADO** |
| 14 | Troca de idioma durante corrida pausada sem perder progresso nem reiniciar partida | Chromium Mobile `390×844` (`i18n-r1-mobile-pause-pt.png`) + Desktop `1280×720` | **APROVADO** |
| 15 | Layout responsivo sem overflow ou corte em Desktop (`1440×900`, `1280×720`) e Mobile (`390×844`) | Inspeção visual de capturas + `scrollWidth <= innerWidth` + 0 erros de console | **APROVADO** |
| 16 | Regressão: salvamento não-relacionado a idioma antes de `await SDK.init()` nunca sobrescreve `pt-BR` da nuvem | `CrazyGamesDataI18n.test.ts` (teste 16) + reload validado em Chromium headless | **APROVADO** |

### 5.2. Itens Pendentes de Validação no Portal Real CrazyGames

| Item | Motivo | Status |
|---|---|---|
| Sincronização real em nuvem CrazyGames entre dois dispositivos físicos com conta logada | Requer ambiente hospedado oficial `environment: "crazygames"` | **NÃO TESTADO** |
| Acionamento do botão físico de mudo no player shell de produção da CrazyGames | Requer iframe oficial do portal CrazyGames | **NÃO TESTADO** |
| Entrega real de anúncios `rewarded` e `midgame` em produção CrazyGames | Requer domínio aprovado e inventário de anúncios ativo no portal | **NÃO TESTADO** |

---

## 6. PROBLEMAS ENCONTRADOS E CORRIGIDOS DURANTE A AUDITORIA

1. **Colisão de nome de personagem secreto em inglês com palavra secreta (`Prompt13Requirements.test.ts`):**  
   - *Causa:* `SECRET_CHAR_EN['char_ancient'].name` continha a palavra `"Ancient"`, colidindo com um dos 13 códigos secretos protegidos.  
   - *Correção:* Refatorados todos os 13 nomes em `SECRET_CHAR_EN` (`src/i18n/catalogTranslations.ts`) para títulos míticos exclusivos sem qualquer sobreposição com os 13 códigos secretos.  
   - *Status pós-correção:* **APROVADO**

2. **Rótulo duplicado no botão de Escudo do HUD Desktop (`Shield Shop Lv.1`):**  
   - *Causa:* Detectado visualmente na captura `i18n-r1-platform-mute.png`; `src/ui/HUD.tsx` concatenava `t('menu.shop')` / `t('common.equipped')` ao lado do nome da habilidade no cabeçalho do botão desktop.  
   - *Correção:* Simplificado o cabeçalho em `src/ui/HUD.tsx` para exibir apenas `Shield Lv.1` / `Escudo Nv.1`, mantendo o detalhe de status na linha secundária. Confirmado visualmente em `i18n-r2-verify.png`.  
   - *Status pós-correção:* **APROVADO**

3. **Condição de corrida de persistência de idioma em recarregamento (`React StrictMode` + `await SDK.init()`):**  
   - *Causa:* Detectado em teste real de reload no Chromium headless: `persistAll()` enviava `language: i18n.getLocale()` e `LocalStorageAdapter.save()` convertia qualquer `partial.language` em `languageExplicitlySet: true`. Quando `dispose()` / `startRun()` rodava antes do término de `await SDK.init()`, gravava `language: "en", languageExplicitlySet: true` com timestamp mais recente, vencendo o `pt-BR` salvo no `SDK.data` durante `mergeSnapshots()`.  
   - *Correção:* Removido `language` do `persistAll()` genérico (somente `setLanguage()` altera idioma), ajustado `LocalStorageAdapter.save()` para somente ativar `languageExplicitlySet` quando passado explicitamente, adicionado guarda `platformSessionReady` em `dispose()`/`handlePageHide()`/`handleVisibilityChange()`, e adicionado teste de regressão #16 em `tests/CrazyGamesDataI18n.test.ts`. Validado em recarregamento real no Chromium.  
   - *Status pós-correção:* **APROVADO**

---

## 7. VERIFICAÇÃO TÉCNICA FINAL

- **Suíte Unitária (`npx tsx --test tests/*.test.ts`):** 97 testes executados, 97 aprovados, 0 falhas — **APROVADO**.
- **Build de Produção (`npm run build`):** Compilado sem erros — **APROVADO**.
- **Checagem de Tipos (`tsc --noEmit`):** 0 erros — **APROVADO**.
- **Console do Navegador Headless (Chromium):** 0 erros, 0 avisos — **APROVADO**.
