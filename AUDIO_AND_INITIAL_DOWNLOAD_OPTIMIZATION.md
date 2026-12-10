# SERPENT RUSH: NEON WILDS — OTIMIZAÇÃO DE ÁUDIO E DOWNLOAD INICIAL

**Data da Medição:** 2026-11-19  
**Ambiente de Medição Real:** Build de produção Vite (`vite v8.3.8`, `npm run build`) servida via `vite preview` (`127.0.0.1:4173`) e medida em Chromium headless com cache desabilitado (`Network.setCacheDisabled(true)`).  
**Escala de Status Utilizada:** `APROVADO`, `REPROVADO`, `NÃO TESTADO`.

---

## 1. RESUMO EXECUTIVO

| Métrica | Antes | Depois (Build de Produção Real) | Economia / Variação |
|---|---|---|---|
| **Download inicial (Primeira abertura + Intro + Menu Inicial, cache limpo, HTTP sem gzip)** | **52,9 MB** (dev server) / **44,93 MB** (prod build antes) | **4,00 MB** (`3.999.561` bytes) | **-92,4%** vs dev / **-91,1%** (`-40,94 MB`) vs prod antes |
| **Download inicial estimado com Gzip CDN (JS/CSS/HTML comprimidos + mídia)** | ~43,6 MB | **~2,73 MB** | **-93,7%** |
| **Download acumulado até início da partida (Primeira abertura + Menu + `Play`)** | ~44,93 MB (prod antes) | **5,32 MB** (`5.324.335` bytes, HTTP sem gzip) | **-88,2%** (`-39,61 MB`) |
| **Download acumulado incluindo 1ª aparição da Águia (evento sob demanda)** | ~44,93 MB (prod antes) | **7,24 MB** (`7.235.865` bytes, HTTP sem gzip) | **-83,9%** (`-37,70 MB`) |
| **Tamanho do Three.js (`vendor-three`)** | ~6.000 kB (dev server com sourcemaps) | **555,58 kB** raw / **137,44 kB** gzip | **-90,7%** raw / **-97,7%** gzip |
| **Tamanho total do diretório `dist/` em disco** | ~43,3 MB | **10,0 MB** (incluindo fallbacks `.m4a` para Safari legado) | **-76,9%** (`-33,3 MB`) |

**Conclusão sobre o limite de 50 MB da CrazyGames:** Com base na medição real da build de produção com cache limpo (`4,00 MB` na primeira abertura até o Menu Inicial; `5,32 MB` ao iniciar a partida; `7,24 MB` caso a Águia seja ativada na mesma sessão; e `10,0 MB` no pacote completo `dist/`), o download inicial medido na build de produção encontra-se **abaixo de 50 MB com ampla margem de segurança (> 42 MB de folga)**. A validação final sob o CDN e empacotamento oficial da CrazyGames permanece marcada como `NÃO TESTADO` até o upload no portal.

---

## 2. COMPRESSÃO E COMPATIBILIDADE DAS MÚSICAS

### 2.1. Escolha de Codec e Estratégia de Compatibilidade (CrazyGames)
- **Formato Primário:** **Ogg Opus (`.ogg`, codec `libopus`, 48 kHz, VBR, `-compression_level 10 -application audio`)**.
  - Excelente eficiência psicoacústica (qualidade perceptível transparente em bitrates moderados, sem distorção ou clipping) e suporte nativo via `AudioContext.decodeAudioData()` em Chrome, Edge, Firefox, Opera, Android Chrome e Safari 17.4+.
- **Fallback Automático para Safari/iOS WebKit Legado:** **AAC-LC em contêiner MP4 (`.m4a`, `-movflags +faststart`)**.
  - Selecionado automaticamente via `detectPreferredAudioFormat()` (`HTMLAudioElement.canPlayType('audio/ogg; codecs="opus"')`) ou via retry transparente caso `decodeAudioData()` falhe no `.ogg`. Navegadores compatíveis com Ogg Opus **nunca** baixam os arquivos `.m4a`.
- **Backups Originais Preservados:** Os arquivos WAV originais permanecem intactos fora de `public/` (não empacotados em `dist/`) em:
  - `audio-backups/trilha-corrida-1.wav`
  - `audio-backups/trilha-aparicao-aguia.wav`
- **Integridade Musical:** Composição, duração e estrutura musical preservadas integralmente (confirmado via `ffprobe` e `volumedetect`).

### 2.2. Comparação de Tamanho — Antes vs Depois

| Trilha | Original WAV (`audio-backups/`) | Comprimido Primário (`.ogg` Opus) | Fallback Safari (`.m4a` AAC) | Economia (WAV → Ogg Opus) | Duração / Canais / Volume (`volumedetect`) |
|---|---|---|---|---|---|
| **Música de Corrida** (`trilha-corrida-1`) | **18.345.644 bytes** (18,35 MB — `pcm_f32le`, 44,1 kHz, mono, 1411 kbps) | **1.324.774 bytes** (1,32 MB — Opus 96k VBR / 101,9 kbps médio, 48 kHz, mono) | **1.272.742 bytes** (1,27 MB — AAC 96k, 44,1 kHz, mono) | **-17.020.870 bytes (-92,78%)** | 104,00 s · 1 canal · mean `-15,5 dB` / max `-1,6 dB` (orig. `-1,7 dB`) |
| **Música da Águia** (`trilha-aparicao-aguia`) | **20.558.816 bytes** (20,56 MB — `pcm_s16le`, 48 kHz, estéreo, 1536 kbps) | **1.911.530 bytes** (1,91 MB — Opus 128k VBR / 142,8 kbps médio, 48 kHz, estéreo) | **1.749.045 bytes** (1,75 MB — AAC 128k, 48 kHz, estéreo) | **-18.647.286 bytes (-90,70%)** | 107,08 s · 2 canais · mean `-14,0 dB` / max `0,0 dB` (orig. `-0,3 dB`) |
| **Total (2 trilhas primárias)** | **38.904.460 bytes (38,90 MB)** | **3.236.304 bytes (3,24 MB)** | **3.021.787 bytes (3,02 MB)** | **-35.668.156 bytes (-91,68%)** | Sem cortes, sem alteração de duração ou estrutura |

---

## 3. CARREGAMENTO SOB DEMANDA E EXCLUSIVIDADE MUSICAL

### 3.1. Momento Exato de Carregamento de Cada Áudio

| Evento / Fase do Jogo | Música de Corrida (`trilha-corrida-1.ogg`) | Música da Águia (`trilha-aparicao-aguia.ogg`) | Observação |
|---|---|---|---|
| **1. Primeira abertura / Tela de Carregamento** | **Não carregada** (0 bytes) | **Não carregada** (0 bytes) | Removido pré-carregamento bloqueante de áudio em `Game.runRealAssetBootstrap()` e removido download duplicado do vídeo de introdução. |
| **2. Menu Inicial (`TitleScreen`)** | **Não carregada** (0 bytes) | **Não carregada** (0 bytes) | Nenhuma trilha é baixada enquanto o jogador está nos menus. |
| **3. Início da Partida (`Play` → `startMusic()`)** | **Carregada sob demanda 1×** (1,32 MB) e salva em cache | **Não carregada** (0 bytes) | Baixada exatamente uma vez; em navegadores com bloqueio de autoplay/mobile, o `ArrayBuffer` é salvo em cache e decodificado/iniciado automaticamente no primeiro gesto (`unlockFromUserGesture`). |
| **4. Reinicialização / Nova Partida** | **Reutilizada do cache em memória** (0 bytes) | **Não carregada** (0 bytes) | Nenhuma requisição HTTP duplicada. |
| **5. Ativação do Evento da Águia (`setEagleMusicActive(true)`)** | Permanece em cache; sofre fade-out suave e pausa salvando offset exato | **Carregada sob demanda 1×** (1,91 MB) e salva em cache | Transição equal-power (`BATTLE_TRANSITION_IN` → `BATTLE_MUSIC`) sem tocar ambas em volume integral. |
| **6. Retorno à Música de Corrida (`setEagleMusicActive(false)`)** | **Retomada do cache em memória** (0 bytes) do ponto salvo | Fade-out completo e parada; permanece em cache | Zero requisições de rede; transições suaves (`BATTLE_TRANSITION_OUT` → `RACE_MUSIC`). |
| **7. 2ª+ Aparição da Águia** | Reutilizada do cache (0 bytes) | **Reutilizada do cache em memória** (0 bytes) | Zero downloads duplicados em toda a sessão. |

### 3.2. Proteções Implementadas no `AudioManager` (Preservando 100% a Arquitetura Atual)
- **Verificação de estado de carregamento:** `getTrackLoadState('RUN' | 'EAGLE')` (`'IDLE' | 'LOADING' | 'READY' | 'FAILED'`), `isTrackLoaded()`, `ensureTrackLoaded()` e `getSelectedAudioFormat()`.
- **Cache em dois níveis:** `ArrayBuffer` bruto (pré-gesto / compatível com mobile e autoplay) → `AudioBuffer` decodificado (com liberação do buffer bruto após decodificação para economizar RAM).
- **Prevenção de downloads duplicados:** Deduplicação simultânea via `runFetchPromise`/`eagleFetchPromise` (rede) e `runLoadPromise`/`eagleLoadPromise` (decodificação).
- **Tratamento de falhas:** Retry automático para `.m4a` caso `.ogg` falhe no fetch ou `decodeAudioData`; falha total de rede define `'FAILED'` com cooldown de 3 s sem travar nem quebrar gameplay ou SFX.
- **Exclusividade e controles preservados:** Máquina de 6 estados, crossfade equal-power, pausa/retomada, sliders independentes (Geral/Música/Efeitos), mute local, `setAdMuted()` (anúncios CrazyGames) e prioridade absoluta de `platformMuted` (`SDK.game.settings.muteAudio`).

---

## 4. ANÁLISE DO THREE.JS E BUILD DE PRODUÇÃO (VITE 8 / ROLLDOWN)

### 4.1. Causa dos ~6.000 kB Reportados Anteriormente
Confirmado que os ~6 MB de `three.module` medidos anteriormente eram artefato exclusivo do **servidor de desenvolvimento Vite (`npm run dev`)**, que entrega `node_modules/.vite/deps/three.module-*.js` sem minificação (**1,9 MB**) acompanhado de sourcemap inline/externo (**3,0 MB**) e chunks auxiliares (`react-dom_client.js` 891 kB + `.map` 1,6 MB).

### 4.2. Auditoria de Dependências, Tree-Shaking e Code Splitting
- **Dependências duplicadas:** Nenhuma versão duplicada de `three` (`0.187.0`), `react` ou `react-dom` no bundle.
- **Dependências não utilizadas em runtime:** `@google/genai`, `motion`, `lucide-react`, `express` e `dotenv` não possuem imports em `src/` e são 100% descartadas pelo tree-shaking (0 bytes no bundle final).
- **Minificação e Sourcemaps:** `build.sourcemap: false` e target `es2022` ativos em produção.
- **Code Splitting (`vite.config.ts` + `src/App.tsx`):**
  - Chunks de vendor separados: `vendor-three` e `vendor-react`.
  - 9 modais secundários convertidos para `React.lazy()` (`CustomizationModal` incluindo `SnakePreview3D`, `RankingModal`, `AbilitiesModal`, `MissionsStatsModal`, `ShopInventoryModal`, `GameOverModal`, `CreditsModal`, `SecretWordsModal`, `LegalModal`), removendo **118,8 kB** do carregamento inicial até serem efetivamente abertos.
- **Correção adicional de rede descoberta na auditoria:** `Game.preloadVideoMetadata()` estava baixando o vídeo `CrazyGames_LogoAnim_OnGreen_HD_3e6d5427.mp4` (`2,25 MB`) uma primeira vez durante o loading antes de `StartupSequence.tsx` baixá-lo novamente (`1,92 MB`). A remoção desse pré-carregamento redundante economizou **1,92 MB** adicionais na abertura inicial, mantendo o vídeo oficial idêntico.

### 4.3. Tamanhos Reais dos Chunks na Build de Produção (`npm run build`)

| Arquivo em `dist/` | Tamanho Raw | Tamanho Gzip | Carregado na Abertura Inicial? |
|---|---:|---:|---|
| `dist/index.html` | 1,84 kB | 0,77 kB | Sim |
| `dist/assets/index-*.css` | 64,02 kB | 10,92 kB | Sim |
| `dist/assets/index-*.js` (núcleo do jogo) | 659,61 kB | 169,30 kB | Sim |
| `dist/assets/vendor-three-*.js` (**Three.js + RoomEnvironment**) | **555,58 kB** | **135,92 kB** | Sim |
| `dist/assets/vendor-react-*.js` (React + ReactDOM) | 425,68 kB | 128,10 kB | Sim |
| `dist/assets/balanceConfig-*.js` | 7,75 kB | 3,04 kB | Sim |
| `dist/assets/CustomizationModal-*.js` (lazy) | 27,21 kB | 6,92 kB | Não (sob demanda) |
| `dist/assets/RankingModal-*.js` (lazy) | 19,31 kB | 3,61 kB | Não (sob demanda) |
| `dist/assets/AbilitiesModal-*.js` (lazy) | 16,00 kB | 3,76 kB | Não (sob demanda) |
| `dist/assets/MissionsStatsModal-*.js` (lazy) | 13,33 kB | 2,99 kB | Não (sob demanda) |
| `dist/assets/ShopInventoryModal-*.js` (lazy) | 12,26 kB | 3,05 kB | Não (sob demanda) |
| `dist/assets/GameOverModal-*.js` (lazy) | 9,17 kB | 2,27 kB | Não (sob demanda) |
| `dist/assets/CreditsModal-*.js` (lazy) | 8,15 kB | 2,30 kB | Não (sob demanda) |
| `dist/assets/SecretWordsModal-*.js` (lazy) | 6,79 kB | 2,13 kB | Não (sob demanda) |
| `dist/assets/LegalModal-*.js` (lazy) | 6,58 kB | 2,15 kB | Não (sob demanda) |
| `dist/assets/aistudio/CrazyGames_Logo_Stacked_White_*.png` | 35,29 kB | — | Sim |
| `dist/assets/aistudio/CrazyGames_LogoAnim_OnGreen_HD_*.mp4` | 2.249,79 kB | — | Sim (1× na 1ª sessão) |

---

## 5. DOWNLOAD INICIAL REAL MEDIDO — ANTES VS DEPOIS (BUILD DE PRODUÇÃO, CACHE LIMPO)

### Antes (Build de Produção Anterior, antes da otimização)
- `index.html`: `1.586` bytes
- `index-*.css`: `60.811` bytes
- `index-*.js` (monolítico): `1.760.698` bytes
- `CrazyGames_Logo_Stacked_White_*.png`: `35.291` bytes
- `CrazyGames_LogoAnim_OnGreen_HD_*.mp4` (2 requisições `206`): `4.171.906` bytes (`2.249.793` + `1.922.113`)
- `trilha-corrida-1.wav` (carregado na inicialização): `18.345.644` bytes
- `trilha-aparicao-aguia.wav` (carregado na inicialização): `20.558.816` bytes
- **Total transferido inicial (prod antes, raw):** **`44.934.752` bytes (~44,93 MB)** *(e **52,9 MB** na medição original em dev server)*.

### Depois (Build de Produção Atual, `vite preview`, cache limpo via CDP)
- **Fase 1 — Primeira abertura + Intro + Menu Inicial:**
  - `index.html`: `1.839` bytes
  - `index-*.css`: `64.016` bytes
  - `balanceConfig-*.js`: `7.752` bytes
  - `vendor-react-*.js`: `425.680` bytes
  - `index-*.js`: `659.610` bytes
  - `vendor-three-*.js`: `555.580` bytes
  - `CrazyGames_Logo_Stacked_White_*.png`: `35.291` bytes
  - `CrazyGames_LogoAnim_OnGreen_HD_*.mp4` (1 requisição `206`): `2.249.793` bytes
  - Áudios baixados: **0 requisições (`0` bytes)**
  - Modais lazy baixados: **0 requisições (`0` bytes)**
  - **Total Fase 1 (raw):** **`3.999.561` bytes (~4,00 MB)** *(**~2,73 MB** com Gzip CDN)*
- **Fase 2 — Clique em `Play` (Início da Partida):**
  - `/audio/trilha-corrida-1.ogg`: `1.324.774` bytes (1 requisição)
  - `/audio/trilha-aparicao-aguia.*`: **0 requisições (`0` bytes)**
  - **Total acumulado (Fase 1 + Fase 2, raw):** **`5.324.335` bytes (~5,32 MB)**
- **Fase 3 — Reinicialização (`Pause → Restart → Pause → Menu → Play`):**
  - Requisições extras de áudio: **0** (total acumulado de `trilha-corrida-1.ogg` mantido em **1**; águia em **0**).
- **Fase 4 — Abertura do modal `Workshop`:**
  - `/assets/CustomizationModal-*.js`: `27.206` bytes carregado sob demanda sem erro.

---

## 6. MATRIZ DE TESTES

| # | Cenário de Teste | Método / Evidência | Status |
|---|---|---|---|
| 1 | Conversão das duas trilhas WAV para Ogg Opus + fallback M4A sem distorção ou perda de duração | `ffmpeg` + `ffprobe` + `volumedetect` + decodificação real via Web Audio `decodeAudioData()` no Chromium (`104,00 s` mono / `107,08 s` estéreo) | **APROVADO** |
| 2 | Preservação dos arquivos WAV originais como backup fora de `dist/` | `audio-backups/trilha-corrida-1.wav` e `trilha-aparicao-aguia.wav` intactos; removidos de `public/audio/` e `dist/audio/` (`AudioOptimization.test.ts`) | **APROVADO** |
| 3 | Primeira abertura + Menu inicial em build de produção com cache limpo | `vite preview` + Chromium CDP `setCacheDisabled(true)`: **4,00 MB** raw, **0** requisições de áudio, **0** modais lazy | **APROVADO** |
| 4 | Início da partida carrega `trilha-corrida-1.ogg` sob demanda 1× e mantém águia em 0 requisições | Chromium em build de produção + `AudioOptimization.test.ts` | **APROVADO** |
| 5 | Reinicialização do jogo (`Restart` e `Menu → Play`) reutiliza cache sem downloads duplicados | Chromium em build de produção (contagem mantida em `1` requisição para corrida e `0` para águia) + `AudioOptimization.test.ts` | **APROVADO** |
| 6 | Ativação do evento da águia baixa `trilha-aparicao-aguia.ogg` sob demanda 1×, faz crossfade exclusivo e reutiliza cache na 2ª aparição | `AudioOptimization.test.ts` + `Prompt14Requirements.test.ts` (máquina de 6 estados e equal-power crossfade) + decodificação real no Chromium | **APROVADO** |
| 7 | Retorno à música de corrida restaura offset salvo sem novas requisições de rede | `AudioOptimization.test.ts` + `Prompt14Requirements.test.ts` | **APROVADO** |
| 8 | Tratamento de falhas de rede, fallback `.ogg → .m4a` e compatibilidade com autoplay/mobile | `AudioOptimization.test.ts` (testes de 404 fallback, offline total e pré-gesto) | **APROVADO** |
| 9 | Respeito a pausa, mute local, volume, anúncios e `muteAudio` da plataforma | `Prompt14Requirements.test.ts` + `CrazyGamesDataI18n.test.ts` | **APROVADO** |
| 10 | Análise do Three.js, tree-shaking, minificação e code splitting na build de produção | `vite build` (`vendor-three` = **555,58 kB** raw / **135,92 kB** gzip; 9 modais lazy; 0 avisos) | **APROVADO** |
| 11 | Suíte completa de testes unitários e checagem TypeScript | `npx tsx --test tests/*.test.ts` (**100/100 aprovados**), `npm run build` e `tsc --noEmit` (0 erros) | **APROVADO** |
| 12 | Reprodução física auditiva em dispositivo iOS Safari legado (fallback `.m4a`) | Requer hardware iOS físico / Safari WebKit legado | **NÃO TESTADO** |
| 13 | Medição final de rede sob empacotamento ZIP e CDN de produção do portal CrazyGames | Requer upload no painel de desenvolvedor da CrazyGames | **NÃO TESTADO** |
| 14 | Acionamento aleatório natural da águia durante uma corrida longa em produção no portal | Probabilidade aleatória a partir de 210 m; fluxo do `AudioManager` e decodificação real do arquivo da águia validados em unitários e Chromium, mas encontro aleatório ao vivo no portal aguarda QA final | **NÃO TESTADO** |
