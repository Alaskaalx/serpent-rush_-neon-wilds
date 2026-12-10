# SERPENT RUSH: NEON WILDS — AUDITORIA DE PERFORMANCE E OTIMIZAÇÃO

## 1. Diagnóstico do Pipeline de Renderização e Memória

A auditoria cobriu inicialização do renderer Three.js, geometria/materiais, pooling de objetos, loop de simulação, colisão, carregamento progressivo e monitor de diagnóstico DEV.

### Pontos Validados e Otimizados no Código Atual

1. **Loop Único e Estabilidade de Passo Físico (`src/core/GameLoop.ts`, `src/core/Game.ts`):**
   - Loop único `requestAnimationFrame` com clamping de `dt` e sub-step determinístico para quadros > `22,5 ms` (mantém física consistente em 60/120/144/165 Hz).
   - Cache de meta-snapshot (`metaCacheVersion`) evita reconstrução de listas pesadas (ranking, missões completas, histórico) a 15 Hz durante `PLAYING`.
   - Reuso de buffers `MutableWorldPose` e `MutableTrackSurfaceSample` (`sampleTrackPathWorldPoseInto`, `sampleTrackSurfaceStateInto`) para evitar alocações de vetores/objetos por frame no caminho crítico.
2. **Pool de Projéteis e Reciclagem de Segmentos:**
   - `ChaserManager` mantém pool pré-alocado de `DROP_POOL_CAPACITY = 8` projéteis (`EagleDropHazard`) sem alocações por frame e limpa projéteis não pousados no encerramento (`EVENT_COMPLETE`).
   - `Game.ts` recicla segmentos antigos (`activeSegments.shift()`) e libera reservas de letras secretas em trânsito (`wordCollectionManager.releaseSegmentLetters(recycled.collectibles)`), impedindo acúmulo de entradas órfãs em `inFlightSlots`.
   - `Game.dispose()` remove todos os listeners (`visibilitychange`, `pointerdown`, `keydown`, `online`, `pagehide`, `pageshow`, `focus`), desinscreve callbacks de plataforma/input, para o `GameLoop` e libera `SceneManager` e `AudioManager`.
3. **Colisão Broad-Phase + Swept-Z CCD (`src/game/CollisionSystem.ts`):**
   - Rejeição rápida por eixo Z (`broadMinZ` / `broadMaxZ`) antes de avaliar AABB estreita.
   - Adicionada instrumentação leve `lastCheckCount` + `getLastCheckCount()` para exibir `Col checks/frame` no monitor DEV.
4. **Monitor de Diagnóstico Estritamente DEV (`src/ui/HUD.tsx`, `src/core/Game.ts`):**
   - Ativável via `F9` somente quando `import.meta.env.DEV` é verdadeiro (`Game.toggleDiagnostics()` retorna imediatamente em produção e `HUD.tsx` renderiza sob `{import.meta.env.DEV && snapshot.diagnosticsVisible && ...}`).
   - Exibe: FPS atual/médio, frame time médio e pior pico (`Spike`), tempo de tick CPU, draw calls, triângulos, objetos/malhas visíveis, segmentos ativos, obstáculos ativos, partículas ativas, inimigos ativos, checagens de colisão/frame, geometrias, texturas, JS Heap (ou `N/A`), modo/ambiente SDK, backend/status/tamanho do save e diagnóstico completo das palavras secretas.
   - Em build de produção (`NODE_ENV=production vite build`), o bloco de diagnóstico DEV é eliminado por tree-shaking / constante `import.meta.env.DEV === false`.

---

## 2. Métricas Reais de Empacotamento e Download (`dist/`)

Medição real executada em `dist/` após `npm run build` (Vite 8.3.8, `1,01 s`):

| Artefato / Grupo | Tamanho Bruto | Gzip | Carregamento |
| :--- | ---: | ---: | :--- |
| `dist/index.html` | 5,82 KB | 2,17 KB | Inicial |
| `dist/assets/index-*.css` | 70,21 KB | 12,41 KB | Inicial |
| `dist/assets/index-*.js` | 662,81 KB | 174,34 KB | Inicial |
| `dist/assets/vendor-three-*.js` | 559,90 KB | 138,55 KB | Inicial |
| `dist/assets/vendor-react-*.js` | 218,90 KB | 68,28 KB | Inicial |
| `dist/assets/balanceConfig-*.js` | 7,75 KB | 3,03 KB | Inicial |
| `dist/assets/aistudio/CrazyGames_Logo_Stacked_White_*.png` | 35,29 KB | — | Inicial |
| **Subtotal Download Inicial Crítico** | **~1,56 MB** | **~398 KB** | **Inicial** |
| Modais lazy (`Customization`, `Ranking`, `Abilities`, `Shop`, `Missions`, `GameOver`, `Credits`, `Legal`, `SecretWords`) | ~88,6 KB | ~25,6 KB | Sob demanda |
| Modelos 3D diferidos (`ChaserModels`, `FrontalAdversaryModels`) | ~24,3 KB | ~7,9 KB | Pós-`gameplayStart` |
| Vídeo intro CrazyGames (`CrazyGames_LogoAnim_OnGreen_HD_*.mp4`) | 2,25 MB | — | Apresentação (1x/sessão) |
| Áudio corrida (`trilha-corrida-1.{ogg,m4a}`) | 1,32 MB / 1,27 MB | — | Sob demanda (apenas 1 codec) |
| Áudio batalha águia (`trilha-aparicao-aguia.{ogg,m4a}`) | 1,91 MB / 1,75 MB | — | Sob demanda (apenas 1 codec) |
| **Total completo `dist/` (30 arquivos)** | **10,22 MB (`9,74 MiB`)** | — | — |

---

## 3. Tabela de Verificação de Performance

| Item Auditado | Resultado / Observação | Status |
| :--- | :--- | :--- |
| Build de produção Vite + code splitting | 30 arquivos, `9,74 MiB` total, modelos de inimigos e modais carregam sob demanda | `PASSOU` |
| Suíte `tests/PerformanceOptimization.test.ts` | Validação de limites de sombras, DPR, orçamento de partículas, pool de projéteis e escalonamento de qualidade | `PASSOU` |
| Contagem de checagens de colisão por frame | `CollisionSystem.getLastCheckCount()` validado em testes unitários | `PASSOU` |
| Monitor de diagnóstico DEV (`F9`) | Implementado em `HUD.tsx` com todas as métricas solicitadas e bloqueado em produção | `PASSOU` |
| Limpeza de timers/listeners em `Game.dispose()` | Todos os listeners `window`/`document` e assinaturas SDK são removidos | `PASSOU` |
| Medição de FPS estável em PC com 4 GB RAM / GPU integrada | Hardware físico não disponível neste container Linux | `NÃO TESTADO` |
| Profiling longo (15–30 min) de heap no Chrome DevTools | Navegador gráfico não disponível neste container Linux | `NÃO TESTADO` |
| Teste de estabilidade térmica e FPS em celulares reais | Dispositivos móveis físicos não disponíveis neste ambiente | `NÃO TESTADO` |
