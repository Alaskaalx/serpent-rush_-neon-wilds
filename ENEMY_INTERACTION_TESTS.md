# SERPENT RUSH: NEON WILDS — RELATÓRIO DE INTERAÇÃO E ATAQUES DE INIMIGOS E ÁGUIA

## 1. Melhorias Implementadas na Máquina de Estados e Combate

### 1.1 Estado Comportamental Unificado (`src/game/EnemyBehaviorState.ts`)
Foi introduzida a máquina de estados canônica `EnemyBehaviorState` compartilhada pelo adversário frontal e pela águia:
`IDLE` -> `DETECT_PLAYER` -> `APPROACH` -> `OBSERVE` -> (`REPOSITION`) -> `PREPARE_ATTACK` -> `ATTACK` -> `RECOVER` -> `RETREAT` -> `EVENT_COMPLETE` (além de `PURSUE` e `DEFEATED`).

### 1.2 Adversário Frontal (`src/game/FrontalAdversaryManager.ts`, `src/graphics/FrontalAdversaryModels.ts`, `src/core/Game.ts`)
- **Telegrafia obrigatória antes do ataque:** a fase `DECIDING_HESITATION` (`behaviorState = 'PREPARE_ATTACK'`) impõe janela legível mínima (`MIN_TELEGRAPH_SECONDS = 0,52 s`) em todo encontro normal antes de confirmar `CHARGING` (`ATTACK`).
- **Hitbox real vs posição contínua do jogador + guarda anti multi-hit:** `update()` agora recebe `{ playerHitbox, playerX }` reais de `PlayerSnake`, realiza interseção AABB contínua (varredura em `Z` contra a geometria real `[halfW: 0.72, height: 2.45, halfD: 0.9]`) e usa a trava `attackHitResolved` garantindo no máximo um impacto por ataque.
- **Reação ao Escudo e Pós-Esquiva (`RECOVER` -> `RETREAT` -> `EVENT_COMPLETE`):**
  - Ao ser bloqueado pelo Escudo ou Guarda, `Game.ts` aciona `frontalAdversaryManager.onShieldBlocked()`, causando recuo físico curto e animação de cambaleio (`RECOVER`) seguida de retirada escalonada (`RETREAT`) em `FrontalAdversaryVisualManager.sync()`.
  - Após desvio limpo ou bloqueio por estrutura sólida, o inimigo concede a recompensa uma única vez e transita suavemente por `RECOVER` -> `RETREAT` -> `EVENT_COMPLETE` sem sumir instantaneamente.
- **Navegação espacial segura:** validação contínua por sub-steps (`<= 0,45 m`) impede atravessar paredes laterais, pilares, partes inferiores de plataformas elevadas ou túneis estreitos (aborto limpo em túnel de 1 faixa) e preserva no mínimo 1 faixa de fuga válida ao jogador.

### 1.3 Evento da Águia (`src/game/ChaserManager.ts`)
- **Zero ataques instantâneos em mergulho:** corrigidos os dois pontos onde o mergulho entrava diretamente em `DIVE_ATTACK` (cooldown de mergulho e penalidade por tropeço). Todo ataque de mergulho ou arremesso passa obrigatoriamente por `PREPARING_ATTACK` (`behaviorState = 'PREPARE_ATTACK'`, `0,45 s – 0,62 s`).
- **Arremesso sempre à frente do jogador:** `computeEagleDropLeadDistance` escala com velocidade e dificuldade, garantindo distância de queda + tempo de reação e validando curvas, rampas, plataformas e túneis antes da soltura.
- **Higiene do pool ao encerrar evento:** em `EVENT_COMPLETE`, timers pendentes são zerados e projéteis ainda no ar (não pousados) são desativados para evitar lixo residual entre encontros.

---

## 2. Matriz de Testes Automatizados (`tests/EnemyInteraction.test.ts` + Regressão)

| Caso de Teste | Cobertura | Status |
| :--- | :--- | :--- |
| Ciclo completo FSM do adversário frontal (`DETECT_PLAYER` -> `APPROACH` -> `OBSERVE` -> `PREPARE_ATTACK` -> `ATTACK` -> `RECOVER` -> `RETREAT` -> `EVENT_COMPLETE`) | `EnemyInteraction 1` | `PASSOU` |
| Telegrafia obrigatória (`>= 0,5 s`) antes de investida frontal (zero ataques instantâneos) | `EnemyInteraction 1` | `PASSOU` |
| Colisão via `playerHitbox`/`playerX` real sem hit fantasma em troca de faixa e trava anti multi-hit | `EnemyInteraction 2` | `PASSOU` |
| Recuo ao bloqueio por Escudo (`onShieldBlocked()` -> `RECOVER` -> `RETREAT` -> `EVENT_COMPLETE`) | `EnemyInteraction 3` | `PASSOU` |
| Garantia de rota de fuga (`>= 1` faixa livre) e bloqueio contra obstáculos sólidos | `EnemyInteraction 4`, `Prompt13Requirements`, `Prompt14Requirements` | `PASSOU` |
| Alinhamento correto do inimigo frontal em rampas e plataformas elevadas (sem entrar por baixo) | `Prompt13Requirements`, `Prompt14Requirements` | `PASSOU` |
| Rejeição limpa em túnel estreito de 1 faixa | `Prompt13Requirements` | `PASSOU` |
| Águia telegrafa obrigatoriamente (`PREPARING_ATTACK`) antes de todo `DIVE_ATTACK` | `EnemyInteraction 5` | `PASSOU` |
| Lançamento de objetos da águia sempre à frente da cobra escalando com velocidade | `EnemyInteraction 5`, `Prompt12Requirements`, `Prompt14Requirements` | `PASSOU` |
| Limpeza do pool de projéteis em `EVENT_COMPLETE` | `EnemyInteraction 5` | `PASSOU` |
| Transição musical de batalha da águia (crossfade equal-power) | `Prompt14Requirements` | `PASSOU` |
| Avaliação subjetiva de sensação visual/sonora das animações em 60 FPS no navegador | Requer execução manual em navegador gráfico | `NÃO TESTADO` |
