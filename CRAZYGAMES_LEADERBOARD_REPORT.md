# CRAZYGAMES LEADERBOARD REPORT — SERPENT RUSH: NEON WILDS

**Arquivos auditados:** `src/platform/CrazyGamesLeaderboardManager.ts`, `src/config/platformConfig.ts`, `src/platform/CrazyGamesAdapter.ts`, `src/core/Game.ts`, `src/ranking/RankingService.ts`

---

## 1. Política Oficial para o Basic Launch

Para manter conformidade estrita com o **Basic Launch** da CrazyGames (evitando chamadas não autorizadas ou detecção de recursos não habilitados no painel):

- `CRAZYGAMES_BASIC_LAUNCH = true` define `leaderboardEnabled: false` em `src/config/platformConfig.ts`.
- `CrazyGamesLeaderboardManager.isEnabled()` retorna `false` por padrão.
- Nenhuma chamada a `SDK.leaderboard.submitScore()` é realizada durante o Basic Launch (comprovado no Cenário 23 dos testes automatizados).
- O jogo mantém seu sistema local de recordes pessoais e histórico de corridas válidas (`RankingService`) funcionando integralmente offline e sem dependência da plataforma.

---

## 2. Arquitetura Pronta para Ativação Futura

Quando o leaderboard oficial for configurado e liberado na CrazyGames, o módulo `CrazyGamesLeaderboardManager` já implementa:
- Validação rigorosa de pontuação: exige número finito positivo, converte via `Math.round()`, rejeita `NaN`, `Infinity`, `0` e negativos.
- Deduplicação por `runId` (`submittedRunIds`): impede envios duplicados da mesma partida ao fim de `finalizeGameOver()`.
- Proteção contra ausência de `SDK.leaderboard.submitScore` ou rejeição de rede sem impactar a tela de Game Over.
- Sincronização de ranking remoto em segundo plano (`runRealAssetBootstrap`) executada somente **após** `loadingStop()` para nunca atrasar a abertura do jogo.

---

## 3. Classificação Oficial de Status

### IMPLEMENTADO E TESTADO
- Desativação completa de envios para o SDK da CrazyGames no modo Basic Launch (`leaderboardEnabled: false`).
- Validação de inteiros positivos e deduplicação por `runId` quando explicitamente habilitado (`tests/CrazyGamesComplianceFull.test.ts` — Cenário 23).
- Preservação do ranking pessoal local e estatísticas de corrida sem dependência de servidor externo.

### IMPLEMENTADO, MAS AINDA NÃO TESTADO NA CRAZYGAMES
- Envio real de distância para o Leaderboard oficial da CrazyGames (somente testável após habilitação no portal e ativação da flag `leaderboardEnabled`).

### NÃO APLICÁVEL AO JOGO
- Envio de scores artificiais, moedas/cristais como placar de leaderboard ou rankings em tempo real multiplayer.

### DEPENDE DE CONFIGURAÇÃO NO PAINEL DA CRAZYGAMES
- Criação e vinculação do leaderboard oficial no CrazyGames Developer Portal (quando decidido para pós-Basic Launch).

### DEPENDE DE LIBERAÇÃO OU CONVITE DA PLATAFORMA
- Liberação do módulo de Leaderboard oficial na CrazyGames após aprovação do Basic Launch.

### PENDENTE DE CORREÇÃO
- Nenhum item pendente.
