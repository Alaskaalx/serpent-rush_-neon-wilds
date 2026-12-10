# CRAZYGAMES AUDIO MUTE REPORT — SERPENT RUSH: NEON WILDS

**Arquivos auditados:** `src/platform/CrazyGamesAudioManager.ts`, `src/audio/AudioManager.ts`, `src/core/Game.ts`, `src/ui/StartupSequence.tsx`, `src/App.tsx`

---

## 1. Prioridade Absoluta do `muteAudio` da Plataforma

O suporte ao silenciamento oficial da CrazyGames (`window.CrazyGames.SDK.game.settings.muteAudio`) opera com **prioridade máxima** sobre todos os canais de áudio do jogo:

1. **Leitura inicial:** Logo após `await SDK.init()`, `Game.initializePlatformSession()` consulta `platform.getGameSettings()` e aplica `audioManager.setPlatformMuted(currentSettings.muteAudio)`.
2. **Escuta em tempo real:** `CrazyGamesAudioManager` registra um único listener em `SDK.game.addSettingsChangeListener()` (suportando tanto assinatura `(key, value)` quanto payload de objeto `{ muteAudio }`) e remove corretamente via `removeSettingsChangeListener()` quando sem assinantes.
3. **Cobertura completa de todos os canais:**
   - **Trilha normal de corrida** (`trilha-corrida-1.ogg` / `.m4a`): parada e ganho zerado imediatamente (`MUSIC_MUTED`).
   - **Trilha de batalha da Águia** (`trilha-aparicao-aguia.ogg` / `.m4a`): parada e ganho zerado imediatamente, inclusive durante transições de crossfade.
   - **Efeitos sonoros (SFX) e sons de interface (UI):** `AudioManager.playTone()` verifica `this.isEffectivelyMuted()` antes de instanciar qualquer oscilador Web Audio.
   - **Vídeo de apresentação da CrazyGames (`StartupSequence.tsx`):** correção aplicada nesta auditoria — agora recebe `muted={Boolean(snapshot?.platformMuted || snapshot?.audioMuted)}` de `App.tsx`, força `video.muted = true` antes de `video.play()` (e ao vivo via `useEffect`) e jamais tenta reproduzir com som quando a plataforma está silenciada.
4. **Preservação das preferências salvas do jogador:**
   - Ativar/desativar `platformMuted` nunca sobrescreve `audioMuted`, `musicEnabled`, `masterVolume`, `musicVolume` nem `sfxVolume` persistidos do jogador.
   - Durante `platformMuted === true`, pausar, retomar, reiniciar ou tentar desmutar no menu mantém o jogo 100% silencioso.
   - Quando a plataforma desativa `muteAudio`, o áudio retorna exatamente ao estado desejado pelo jogador (mantendo mudo caso o jogador tenha silenciado manualmente no jogo).

---

## 2. Suspensão em Aba Oculta (`visibilitychange`)

Ao alternar de aba no navegador (`document.hidden === true`), `AudioManager.setVisibilitySuspended(true)` silencia imediatamente as fontes e suspende o `AudioContext`, restaurando ao retornar à aba sem alterar preferências salvas e mantendo respeito total a `platformMuted`.

---

## 3. Classificação Oficial de Status

### IMPLEMENTADO E TESTADO
- Leitura inicial e listener em tempo real de `SDK.game.settings.muteAudio`.
- Prioridade absoluta sobre trilha de corrida, trilha da águia, SFX, sons de UI e vídeo introdutório.
- Persistência intacta das preferências internas de áudio do jogador ao ativar/desativar mute da plataforma.
- Manutenção do silêncio através de pausa, retomada, reinício e retorno de aba (`tests/CrazyGamesComplianceFull.test.ts` — Cenário 14 e `tests/CrazyGamesDataI18n.test.ts`).

### IMPLEMENTADO, MAS AINDA NÃO TESTADO NA CRAZYGAMES
- Teste interativo com o botão real de mute da barra superior da CrazyGames em Chrome, Edge e dispositivos móveis (iOS Safari / Android Chrome) durante vídeo de introdução, menu, corrida e perseguição da águia.

### NÃO APLICÁVEL AO JOGO
- Controle de áudio de chat de voz ou streams multiplayer (jogo single-player).

### DEPENDE DE CONFIGURAÇÃO NO PAINEL DA CRAZYGAMES
- Nenhuma configuração adicional no portal; o botão de mute da plataforma envia eventos automaticamente via SDK v3.

### DEPENDE DE LIBERAÇÃO OU CONVITE DA PLATAFORMA
- Não aplicável (suporte a `muteAudio` é requisito obrigatório de lançamento).

### PENDENTE DE CORREÇÃO
- Nenhum item pendente.
