# SCENERY_ALIGNMENT_REPORT — Serpent Rush: Neon Wilds

## 1. Resumo Executivo

Foram auditados e corrigidos diretamente na geometria e nos cálculos de posicionamento (`TrackGenerator`, `EnvironmentModels`, `BiomeBackdrop`, `EnvironmentManager`) os desvios de encaixe de pista em curva, sombreado diagonal nas quinas do piso, conectores laterais com potencial Z-fighting, pilares e portais flutuantes sobre o vale, alinhamento de rampas/plataformas elevadas e extrapolação de landmarks de fundo além do trecho gerado.

Nenhum problema foi mascarado com neblina, props maiores ou efeitos visuais.

---

## 2. Desalinhamentos Identificados na Auditoria

1. **Desvio entre ângulo físico (`TrackPath`) e chave de cache visual (`EnvironmentModels`)**:
   - `EnvironmentModels` quantizava `curveKey = Math.round(curveAngleRad * 50)` (passo de `0.02 rad`), enquanto `TrackGenerator` gerava ângulos contínuos. Em 42 m de comprimento, até `0.01 rad` de desvio produzia deslocamento lateral visível (~0.21 m) na costura entre segmentos consecutivos.
2. **Normais borradas a 45° e pontas abertas no deck curvo (`createCurvedRibbonGeometry`)**:
   - A malha indexada compartilhava vértices entre o tampo horizontal e as paredes verticais, gerando sombreamento quebrado nas bordas e extremidades abertas sem tampas frontais/traseiras.
3. **Sobre-posição / Z-fighting entre conectores laterais e a pista principal**:
   - Conectores laterais invadiam a faixa `|x| <= 6.0` e partilhavam planos coplanares com o deck.
4. **Pilares laterais e portais de transição de bioma flutuando acima do fundo do vale (`valleyFloor = -16.5`)**:
   - Os arcos de transição (`isTransitionGateway`) não possuíam fundação/pilares inferiores até o vale, ficando visualmente suspensos fora da pista.
5. **Decorações de bioma com base deslocada**:
   - Cogumelos (`forest_shroom`) sem caule de ancoragem ao piso; falésias de `storm_desert` afundadas parcialmente abaixo do piso; base de gelo (`ice_base`) desalinhada em Y.
6. **Rampas e pilares de plataformas elevadas**:
   - Chaves de cache de geometria de plataforma não diferenciavam `startLocalS`/`endLocalS`/`rampLength`; altura dos pilares e encaixe de entrada/saída da rampa precisavam ser rentes a `floorY = 0`.
7. **Extrapolação de chunks de `BiomeBackdrop` e base de landmarks de fundo**:
   - Chunks distantes podiam ser criados à frente da extensão realmente gerada de `segments`, extrapolando em linha reta antes de curvas ainda não geradas; landmarks terrestres podiam ficar com base acima de `valleyFloor = -16.5`.

---

## 3. Correções Geométricas e Estruturais Aplicadas

| Arquivo | Correções Aplicadas |
| --- | --- |
| `src/game/TrackGenerator.ts` | - `chooseCurveAngleForSegment()` quantizado para passos canônicos exatos de `0.001 rad` (`Math.round(rawAngle * 1000) / 1000`), garantindo alinhamento exato (`< 1e-9 rad`) com a geometria em cache. |
| `src/environments/models/EnvironmentModels.ts` | - `curveKey` elevado de `* 50` para `* 1000` (`0.001 rad`) com limiar `Math.abs(curveAngleRad) > 1e-4` em deck, guias, faixas, plataformas e túneis.<br>- `createCurvedRibbonGeometry` e `createCurvedRangeRibbonGeometry` migrados para `createSolidCurvedWallGeometry` (geometria sólida não-indexada com normais planas `(0, 1, 0)` no topo e tampas frontais/traseiras fechadas) usando `Float32Array` e `sampleSegmentWorldPoseInto` sem alocações.<br>- Guias laterais (`curbTotalH = curbTopH + 0.4`) rentes à aba externa (`|x| = 6.00..6.58`); conectores laterais posicionados exatamente em `x = ±7.3`, largura `2.6` (borda interna em `±6.00`, `y = -0.305`) eliminando Z-fighting; pilares laterais (`BoxGeometry(1.4, 18.0, 1.4)` em `y = -9.6`, base em `-18.6`) ancorados `2.1 m` abaixo de `valleyFloor = -16.5`.<br>- Adicionados conectores de fundação + pilares profundos (`y = -9.6`, base `-18.6`) sob ambas as colunas dos portais de transição (`isTransitionGateway`).<br>- Rampas de plataforma ajustadas rentes a `floorY + 0.005` com espessura `0.26`, pilares `pierHeight = max(0.4, deckHeight - 0.34)` apoiados em `floorY = 0` e chave de cache incluindo `startLocalS`/`endLocalS`/`rampLength`.<br>- Decorações ancoradas: `forest_shroom_stem` sob `forest_shroom`, `cliffWall` de `storm_desert` em `y = 4.75` (base `0.0`) e `lateralX = 8.0`, `ice_base` em `y = 0.68`. |
| `src/environments/models/BiomeBackdrop.ts` | - Landmarks terrestres (médio e longo alcance) ancorados em `baseEmbedY = -17.0` (`0.5 m` abaixo de `valleyFloor = -16.5`) com compensação de `hScale`, preservando ilhas celestes flutuantes intencionais em `CELESTIAL`.<br>- `maxChunk` limitado à extensão gerada da pista (`segments[segments.length - 1].path.exitDistanceS`) para impedir extrapolação reta em curvas futuras. |
| `src/environments/EnvironmentManager.ts` | - `localS` clamped dentro dos limites válidos do segmento durante `mountSegment()`. |
| `tests/SceneryAlignment.test.ts` | - Nova suíte validando quantização, continuidade vértice-a-vértice entre segmentos, normais planas, ancoragem nos 20 biomas, rampas/plataformas e `BiomeBackdrop`. |

---

## 4. Resultados da Validação

| Verificação | Status | Evidência Real |
| --- | --- | --- |
| Quantização canônica `0.001 rad` em 65 segmentos | `PASSOU` | `SceneryAlignment 1` (`tests/SceneryAlignment.test.ts`) |
| Costura contínua centro + borda esquerda + borda direita (`< 1e-4 m`) em 24 segmentos + `TrackValidation` | `PASSOU` | `SceneryAlignment 2` + `TrackGenerator.test.ts` |
| Deck curvo sólido não-indexado com normais de topo estritamente `(0, 1, 0)` e `y ∈ [-0.8, 0.0]` | `PASSOU` | `SceneryAlignment 3` |
| Todos os 20 biomas + portais de transição com `>= 6` bases distintas de pilares ancoradas em `y <= -16.5` e zero `NaN` | `PASSOU` | `SceneryAlignment 4` |
| Rampas de plataforma rentes ao piso no pé (`<= 0.05 m`), subida suave no meio e deck alinhado com `sampleTrackSurfaceState` | `PASSOU` | `SceneryAlignment 5` + `Prompt11Requirements.test.ts` |
| `BiomeBackdrop` ancorado em `valleyFloor` (`<= -16.5`) e sem extrapolação além de `maxGeneratedS` | `PASSOU` | `SceneryAlignment 6` |
| Inspeção visual em tempo real no Google Chrome (câmera de jogo e transições de bioma) | `NÃO TESTADO` | Navegador Chrome ausente no ambiente do container; validar visualmente em preview local. |
