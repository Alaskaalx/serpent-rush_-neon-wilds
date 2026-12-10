# CHROME_PERFORMANCE_REPORT — Serpent Rush: Neon Wilds

## 1. Resumo Executivo

Foi realizada uma otimização estrutural focada no pipeline de execução e renderização no Google Chrome (CPU hot-path, alocação de objetos/GC, pooling de malhas 3D, custo de shader/material, adaptação automática de qualidade por frame-time e cache de snapshots para React), mantendo intactos o visual, todos os 20 biomas, modelos 3D, hitboxes (`PLAYER_HITBOX`, `OBSTACLE_SPECS`) e dificuldade de gameplay.

---

## 2. Gargalos Diagnosticados na Auditoria

1. **Alocações por frame no loop principal (`Game.tick` / `stepGameplay`)**:
   - Chamadas a `sampleTrackSurfaceState`, `sampleTunnelConstraints`, `CollisionSystem.resolve` e montagem do objeto `visualState` alocavam novos objetos/arrays a 60 Hz, aumentando a pressão no Garbage Collector (V8 Scavenger) no Chrome.
2. **Alocação e destruição repetida de grupos 3D de obstáculos e coletáveis durante streaming de pista (`EnvironmentManager`)**:
   - Cada novo segmento recriava modelos 3D de obstáculos/coletáveis em vez de reutilizá-los por pooling, gerando picos de CPU/memória na entrada de segmentos.
3. **Shader custoso `MeshPhysicalMaterial` com clearcoat em pickups de habilidade (`ModelFactory`)**:
   - `createAbilityPickupModel` usava `MeshPhysicalMaterial`, que exige passagem extra de compilação/avaliação de shader no ANGLE/WebGL do Chrome.
4. **Alocações desnecessárias em `Game.getSnapshot()` durante `PLAYING`**:
   - Recriação repetida de registros estáticos de meta-progressão (`abilities`, `inventory`, listas `unlockedSkins/Hats/Effects/Characters`) a 15 Hz mesmo sem alteração de estado.
5. **Adaptação automática de qualidade (`QualityManager`) insensível a picos sustentados de `avgFrameTimeMs`**:
   - O sistema reagia apenas a `rollingFps`, podendo demorar a reduzir carga gráfica sob frame-time irregular no Chrome.
6. **Auditoria de CSS/DOM (`backdrop-filter` / `backdrop-blur`)**:
   - Confirmado via busca completa em `src/ui`, `src/index.css` e `src/App.tsx`: **0 ocorrências** de `backdrop-blur`/`backdrop-filter` no projeto.

---

## 3. Otimizações Implementadas

| Arquivo | Otimização Estrutural |
| --- | --- |
| `src/environments/EnvironmentManager.ts` | - Implementado pool de `THREE.Group` para obstáculos (`obstaclePool`) e coletáveis (`collectiblePool`) via `acquireObstacleVisual`, `acquireCollectibleVisual`, `releaseMountedSegmentVisual` e `getPoolStats()`.<br>- `syncSegments()` migrado para `sampleTunnelConstraintsInto()` sem alocações. |
| `src/game/TrackPath.ts` | - Adicionados `MutableTunnelConstraintSample` e `sampleTunnelConstraintsInto()` com paridade exata a `sampleTunnelConstraints()`. |
| `src/game/CollisionSystem.ts` | - Adicionados `MutableCollisionResolution` e `resolveInto()` com zero alocações por frame, mantendo AABB e CCD swept-Z 100% idênticos. |
| `src/core/Game.ts` | - Reutilização de objetos scratch (`surfaceScratch`, `tunnelScratch`, `collisionScratch`, `visualStateScratch`) em `tick()`, `stepGameplay()` e `performSafeRevive()`.<br>- Cache por versão (`metaCacheVersion`) de `abilities`, `inventory` e listas de desbloqueios em `getSnapshot()` durante `PLAYING` (invalidado automaticamente em `persistAll()` e mutações de meta).<br>- Envio de `avgFrameTimeMs` para `qualityManager.recordPerformanceSample()`. |
| `src/graphics/ModelFactory.ts` | - Substituído `MeshPhysicalMaterial` (clearcoat) em `createAbilityPickupModel` por `MeshStandardMaterial` preservando brilho emissivo e leitura visual. |
| `src/graphics/QualityManager.ts` | - `recordPerformanceSample(rollingFps, dt, avgFrameTimeMs?)` agora rebaixa qualidade sob pressão sustentada de `avgFrameTimeMs > 26.5 ms` e só promove acima quando `avgFrameTimeMs <= 19.5 ms`, sem alterar hitboxes nem dificuldade. |
| `src/environments/models/EnvironmentModels.ts` | - `createSolidCurvedWallGeometry` otimizado com buffers planos `Float32Array` e `sampleSegmentWorldPoseInto` (zero objetos temporários por vértice). |

---

## 4. Medições Reais Obtidas (Ambiente Headless Node.js / V8 + Build Vite)

> Nota de transparência: medições abaixo foram executadas diretamente neste container via Node.js/V8 + Three.js headless e `vite build`. Métricas de GPU/FPS reais do Chrome Desktop e Mobile estão marcadas como `NÃO TESTADO` até validação em navegador real.

| Métrica Medida | Valor Real | Observação |
| --- | --- | --- |
| Simulação `Game.stepGameplay` (1.200 ticks a 60 Hz) — **Média** | **`0.099 ms / tick`** | `< 0.6%` do orçamento de `16.67 ms` (60 FPS) |
| Simulação `Game.stepGameplay` (1.200 ticks a 60 Hz) — **P95** | **`0.225 ms / tick`** | Alta estabilidade sem picos de GC |
| Simulação `Game.stepGameplay` (1.200 ticks a 60 Hz) — **Máximo** | **`7.752 ms`** | Inclui geração procedural de novos segmentos |
| Streaming de 60 segmentos (`EnvironmentManager.syncSegments`) — **Taxa de reuso de pool** | **`76.2%`** (`198 hits` / `62 misses`) | `17` obstáculos + `17` coletáveis prontos em pool |
| Malhas ativas em cena após 60 segmentos reciclados | **`197 meshes`** | Quantidade estável/limitada (zero vazamento) |
| Materiais cacheados em `ResourceManager` | **`70 materiais`** | Compartilhamento ativo entre segmentos |
| Tamanho total da build de produção (`dist/`) | **`9.76 MiB`** (`10.230.193 bytes`, 30 arquivos) | Muito abaixo do limite de 50 MB da CrazyGames |
| Caminhos absolutos indevidos em `dist/index.html` | **`0`** | 100% caminhos relativos compatíveis com iframe/CDN |

---

## 5. Matriz de Validação

| Item | Status | Evidência / Motivo |
| --- | --- | --- |
| Pooling de obstáculos/coletáveis em 40+ segmentos sem vazamento | `PASSOU` | `ChromePerf 1` (`tests/ChromePerformanceOptimization.test.ts`) + benchmark 60 segmentos (`76.2%` hit rate) |
| Paridade exata de `sampleTunnelConstraintsInto` e `sampleTrackSurfaceStateInto` | `PASSOU` | `ChromePerf 2` |
| Paridade exata de `CollisionSystem.resolveInto` (hitboxes/CCD intactos) | `PASSOU` | `ChromePerf 3` + `CollisionSystem.test.ts` |
| Adaptação de `QualityManager` por `avgFrameTimeMs` com invariância de hitboxes | `PASSOU` | `ChromePerf 4` + `PerformanceOptimization.test.ts` |
| Benchmark headless 600 e 1.200 ticks (`avg 0.099 ms`, `p95 0.225 ms`) | `PASSOU` | `ChromePerf 5` + script de benchmark |
| Ausência de `backdrop-blur`/`backdrop-filter` no HUD/CSS | `PASSOU` | Auditoria estática em `src/ui`, `src/index.css`, `src/App.tsx` |
| Profiling real no Google Chrome Desktop (FPS, GPU frame-time, Performance tab, Memory heap) | `NÃO TESTADO` | Sem binário Chrome/Chromium instalado no container |
| Teste real em Chrome Mobile (Android/iOS WebView) | `NÃO TESTADO` | Sem dispositivo físico ou emulador móvel no container |

### Passos Manuais Recomendados no Google Chrome
1. Servir a build de produção (`npx vite preview --port 4173`) e abrir no Google Chrome com DevTools -> **Performance** e **Rendering -> Frame Rendering Stats**.
2. Jogar por 3–5 minutos cruzando transições de bioma, plataformas, túneis, águia perseguidora e inimigo frontal; verificar estabilidade de FPS, ausência de *long frames* (`> 50 ms`) na entrada de segmentos e estabilização de heap JS no painel **Memory** após 2–3 partidas seguidas.
