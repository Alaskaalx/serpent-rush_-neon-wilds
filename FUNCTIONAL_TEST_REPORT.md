# SERPENT RUSH: NEON WILDS — RELATÓRIO DE TESTES FUNCIONAIS

## 1. Resumo da Execução Automatizada

- **Comando executado:** `npx --yes tsx --test tests/*.test.ts`
- **Total de casos executados:** `134`
- **Aprovados:** `134`
- **Reprovados:** `0`
- **Build de produção:** `npm run build` (`vite build`, `1,01 s`, saída `dist/` com `30` arquivos e `10,22 MB`)
- **Verificação de sintaxe/tipagem:** `compile_applet` e `lint_applet`

---

## 2. Cobertura Funcional por Subsistema

| Subsistema | Principais Cenários Verificados | Status |
| :--- | :--- | :--- |
| Movimento da Cobra e Física (`PlayerSnake`, `SnakeController`) | Troca suave de faixa sem teleporte, pulo/slide, rampas, plataformas elevadas, limites de túneis, crescimento visual sem alterar hitbox | `PASSOU` |
| Geração Procedural de Pistas (`TrackGenerator`, `TrackPath`) | Continuidade C1 em retas e curvas nos 20 biomas e 6 estágios, reparo de bloqueios impossíveis nas 3 faixas | `PASSOU` |
| Sistema de Colisão (`CollisionSystem`) | Swept-Z CCD em alta velocidade, coleta de cristais/pickups/letras, bônus de esquiva, contagem de checagens/frame | `PASSOU` |
| Sistema de Letras Secretas e Cobras Secretas | 14 cenários completos (palavras repetidas, in-flight, desbloqueio imediato, persistência, migração legada, zero spoilers) | `PASSOU` |
| Inimigos Frontais e Evento da Águia | FSM completa, telegrafia obrigatória, hitbox real, anti multi-hit, recuo no Escudo, drops à frente, limpeza de pool | `PASSOU` |
| Economia, Loja e Inventário (`ShopManager`, `CurrencyManager`, `InventoryManager`, `Game.ts`) | Trava anti duplo clique em compras (`220 ms`), cobras secretas não compráveis diretamente, consumo único de Escudo/Revive, missões padrão concedem apenas XP (`0` cristais), integridade após reload | `PASSOU` |
| Persistência e Migração (`SaveManager`, `LocalStorageAdapter`) | Schema v3, proteção contra JSON corrompido, fila contra corrida de gravação, limite `< 1 MB`, merge nuvem+local sem duplicar compras | `PASSOU` |
| Áudio e Transição Musical (`AudioManager`) | 6 estados musicais, crossfade equal-power corrida <-> águia, carregamento sob demanda, prioridade absoluta de `muteAudio` da plataforma | `PASSOU` |
| Internacionalização (`i18n`) | Inglês (`en`) como idioma padrão, português brasileiro (`pt-BR`) como alternativa, persistência de escolha explícita | `PASSOU` |
| Dispositivos Móveis / Responsividade (`deviceDetection.ts`, `InputManager.ts`) | Prioridade de `platformDeviceType` (evita UI móvel em laptop desktop com tela sensível ao toque), gestos touch preservados, sem botão customizado de fullscreen | `PASSOU` |
| Testes manuais interativos em Chrome, Edge e Opera reais | Navegadores gráficos de desktop ausentes no ambiente containerizado | `NÃO TESTADO` |
| Testes manuais em Android e iOS físicos (toque, safe area, áudio iOS Safari) | Dispositivos físicos ausentes neste ambiente | `NÃO TESTADO` |
| Validação ponta a ponta no ambiente QA / iframe oficial da CrazyGames | Requer upload no CrazyGames Developer Portal | `PENDENTE DE CONFIGURAÇÃO EXTERNA` |
