# SERPENT RUSH: NEON WILDS — RELATÓRIO DE CONFORMIDADE CRAZYGAMES BASIC LAUNCH

## 1. Resumo Executivo

Este relatório audita a conformidade do projeto **Serpent Rush: Neon Wilds** (build Web HTML5 / Three.js / Vite 8) frente aos requisitos oficiais de **CrazyGames Basic Launch**, com base em inspeção direta do código-fonte, build de produção real (`npm run build`) e execução da suíte automatizada (`134/134` testes aprovados).

- **Modo de Plataforma Atual (`src/config/platformConfig.ts`):** `CRAZYGAMES_BASIC_LAUNCH = true`
- **Tamanho Total da Build (`dist/`):** `10.218.271 bytes` (`~9,74 MiB` / `~10,22 MB`) — limite: `<= 50 MB`
- **Download Inicial Crítico (HTML + CSS + JS inicial + Logo PNG):** `~1,56 MB` bruto (`~398 KB` gzip); incluindo vídeo de introdução sob demanda (`2,25 MB`): `~3,81 MB` — limite: `<= 50 MB`
- **Total de Arquivos em `dist/`:** `30` arquivos — limite: `<= 1.500`
- **Caminhos em `dist/index.html`:** 100% relativos (`./assets/...`, `./favicon.svg`, `./manifest.webmanifest`), compatível com subdiretório e `iframe`.

---

## 2. Matriz de Conformidade CrazyGames Basic Launch

| Requisito | Evidência / Implementação | Status |
| :--- | :--- | :--- |
| Build total `<= 50 MB` | `dist/` mede `10.218.271 bytes` (`9,74 MiB`) após `npm run build` | `PASSOU` |
| Download inicial `<= 50 MB` | Core JS/CSS/HTML `~1,56 MB` (`~398 KB` gzip); músicas carregam sob demanda | `PASSOU` |
| Total de arquivos `<= 1.500` | `30` arquivos em `dist/` | `PASSOU` |
| Caminhos relativos (`base: './'`) | `dist/index.html` sem caminhos absolutos locais (`/`), compatível com `iframe` | `PASSOU` |
| Execução sem erro sem SDK (standalone/local) | `CrazyGamesAdapter` faz fallback seguro para modo local sem bloquear boot | `PASSOU` |
| Anúncios desativados no Basic Launch | `adsEnabled: false`, `isMidgameAdAvailable() === false`, `isRewardedAdAvailable() === false`, zero chamadas `requestAd` ou banners e zero botões de anúncio na UI | `PASSOU` |
| `Game.loadingStart` / `Game.loadingStop` | Chamados após `await SDK.init()`, pareados exatamente uma vez na carga inicial | `PASSOU` |
| `Game.gameplayStart` / `Game.gameplayStop` | Pareados em `startGame`, `pauseGame`, `resumeGame`, `returnToMenu`, `finalizeGameOver`; protegidos contra duplicidade; `visibilitychange` só chama `gameplayStop` ao pausar corrida ativa | `PASSOU` |
| `Game.muteAudio` (prioridade absoluta) | `AudioManager.setPlatformMuted()` + listener de `settings` sobrepõem controles locais; `toggleMute`/`restoreDefaultVolumes` não desmutam nem tocam SFX quando plataforma está mutada | `PASSOU` |
| `Game.happytime` apenas em marcos relevantes | Disparado exclusivamente em novo recorde (`finalizeGameOver`) e desbloqueio de cobra secreta (`Game.ts`) | `PASSOU` |
| `User` desativado no Basic Launch (guest-first) | `userAuthEnabled: false`, zero chamadas a `showAuthPrompt`/`getUser`/`getUserToken`/`getXsollaUserToken`; jogável 100% como convidado | `PASSOU` |
| `Leaderboard` desativado no Basic Launch | `leaderboardEnabled: false`, zero chamadas a `submitScore`; ranking local funcional | `PASSOU` |
| `Data` (`getItem`, `setItem`, `removeItem`) | Persistência versionada (`SAVE_SCHEMA_VERSION = 3`) < 1 MB, merge antes de gravar, sem `clear()` em inicialização ou migração | `PASSOU` |
| Sem botão próprio de tela cheia | Nenhum botão customizado de fullscreen na UI (delegado ao player da CrazyGames) | `PASSOU` |
| Sem link externo quebrado / tela branca | Sem erros de boot; zero blocos `catch {` sem parâmetro em `src/` | `PASSOU` |
| Controles Mobile / Touch / QR Code | `useDeviceProfile` prioriza `platformDeviceType` (evita controles móveis em laptop desktop com touchscreen); safe areas preservadas | `PASSOU` |
| Validação no CrazyGames QA Tool / Developer Portal | Depende de upload do pacote ZIP e inspeção no portal CrazyGames | `PENDENTE DE CONFIGURAÇÃO EXTERNA` |
| Ativação de "Progress Save" / "QR Code" no Portal | Configurações habilitadas manualmente no painel CrazyGames Developer Portal | `PENDENTE DE CONFIGURAÇÃO EXTERNA` |
| Teste manual em Chrome, Edge e Opera reais | Navegadores gráficos de desktop não disponíveis no container Linux | `NÃO TESTADO` |
| Teste manual via QR Code em Android e iOS físicos | Dispositivos móveis físicos não disponíveis neste ambiente | `NÃO TESTADO` |

---

## 3. Verificações Específicas de Política de Dados e Áudio

1. **Silenciamento da Plataforma (`muteAudio`):**
   - `Game.initializePlatformSession()` lê `platform.getGameSettings()` imediatamente após `init()` e inscreve `subscribeSettingsChanges()`.
   - `AudioManager.isEffectivelyMuted()` combina `muted || adMuted || platformMuted`.
   - `Game.toggleMute()`, `toggleMusic()`, `setMusicVolume()` e `restoreDefaultVolumes()` bloqueiam desmute e reprodução de SFX/música enquanto `isPlatformMuted() === true`.
2. **Módulo `Data`:**
   - `SaveManager.syncFromPlatform()` lê `getItem`, faz merge seguro com estado local (`LocalStorageAdapter.mergeSnapshots`) e reconcilia automaticamente personagens secretos concluídos antes de gravar via `setItem`.
   - `Game.resetLocalProgress()` (reset explícito pelo usuário) utiliza `SaveManager.reset()` -> `removeItem(storageKey)`.
   - `clear()` nunca é chamado na inicialização ou durante migração de schema.
   - Proteção contra corrida de escrita em `SaveManager.save()` (trava de reentrância + fila `pendingPartial`).

---

## 4. Conclusão

Todos os requisitos de código, empacotamento, tamanho de build, isolamento de SDK para Basic Launch, áudio e persistência estão **conformes e validados por 134 testes automatizados**. Os únicos itens restantes dependem de execução externa no portal CrazyGames e em navegadores/dispositivos físicos.
