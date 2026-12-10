# SERPENT RUSH: NEON WILDS — AUDITORIA DO SISTEMA DE LETRAS SECRETAS E DESBLOQUEIO

## 1. Diagnóstico dos Bugs Críticos Identificados

A auditoria do fluxo completo (`TrackGenerator` -> `WordCollectionManager` -> `CollisionSystem` -> `Game.ts` -> `CustomizationManager` -> `LocalStorageAdapter` / `SaveManager` -> `SecretWordsModal` / `HUD`) identificou cinco causas raízes para falhas no desbloqueio das cobras secretas:

1. **Duplicação de slots em trânsito (segmentos pré-gerados):** o gerador mantém `~165 m` de pista à frente do jogador e podia sortear o mesmo `(characterId, slotIndex)` em segmentos consecutivos antes de o jogador coletar ou ultrapassar a letra.
2. **Possibilidade de spawn após conclusão de todas as palavras:** `pickSpawnLetter` fazia fallback para o catálogo quando não havia letras pendentes, em vez de interromper o spawn.
3. **Fallback silencioso em ID inválido:** `collectLetter` com `characterId` desconhecido caía silenciosamente no primeiro personagem do catálogo (`SECRET_CHARACTER_CATALOG[0]`), corrompendo o progresso do primeiro sigilo.
4. **Dessincronização entre palavras completas e `unlockedCharacters`:** em saves legados (formatos `string[]`, índices numéricos ou mapa de contagem) e em merges nuvem+local (`LocalStorageAdapter.mergeSnapshots`), letras eram mescladas por `OR` lógico sem reconciliar o desbloqueio da cobra secreta correspondente, deixando cobras permanentemente travadas mesmo com `100%` das letras coletadas.
5. **Ausência de validador centralizado de ocorrências múltiplas:** 7 das 13 palavras secretas contêm letras legitimamente repetidas (`ANCIENT`, `TEMPEST`, `GUARDIAN`, `INFERNO`, `ECLIPSE`, `CELESTIAL`, `INFINITY`), exigindo validação exata de multiplicidade sem permitir contagem excedente.

---

## 2. Arquitetura Corrigida

### 2.1 `src/progression/SecretWordValidator.ts` (Novo Validador Centralizado)
- `countLetterOccurrences(word)` calcula o mapa exato de multiplicidade exigida por palavra.
- `validateSecretWordProgress(characterId, slots, unlockedIds)` verifica rigorosamente se todas as ocorrências requeridas foram coletadas (`isComplete`), gera `missingCounts` e informa `incompleteReason` para diagnóstico DEV.
- `migrateLegacyWordProgress(raw)` migra com segurança formatos `boolean[]`, `string[]`, `number[]` e `Record<string, number>`, descartando chaves inexistentes, índices fora de faixa e letras inválidas.
- `reconcileSecretCharacterUnlocks(wordMap, unlockedIds)` garante invariante absoluto: toda palavra completa tem seu `characterId` presente em `unlockedCharacters`.
- `buildSecretWordDiagnosticsReport(...)` alimenta exclusivamente o painel DEV (`import.meta.env.DEV && diagnosticsVisible`).

### 2.2 `src/progression/WordCollectionManager.ts` e `src/game/TrackGenerator.ts`
- Separação explícita entre slots requeridos, disponíveis, **em trânsito (`inFlightSlots`)**, coletados e concluídos.
- `tryPickSpawnLetter(rng, ctx)` com seleção probabilística ponderada (nunca ordem fixa) retorna `null` quando todas as palavras estão completas ou quando todos os slots faltantes já estão em trânsito na pista.
- `TrackGenerator` usa `tryPickSpawnLetter(..., { registerInFlight: true })` nos dois pontos de geração (plataforma elevada e fileira normal), não criando o coletável caso o retorno seja `null`.
- `Game.ts` libera slots não coletados quando segmentos são reciclados (`wordCollectionManager.releaseSegmentLetters(recycled.collectibles)`).
- `collectLetter` rejeita IDs/letras inválidas (`invalidWordOrLetter: true`), resolve corretamente letras repetidas para o próximo slot livre correspondente, bloqueia duplicação/contagem excessiva e libera imediatamente a reserva `inFlight`.

### 2.3 Desbloqueio Atômico, Reconciliação e Persistência (`Game.ts`, `LocalStorageAdapter.ts`)
- Schema de save elevado para `SAVE_SCHEMA_VERSION = 3`.
- `LocalStorageAdapter.load()`, `save()` e `mergeSnapshots()` executam `reconcileSecretCharacterUnlocks()`.
- `Game` executa `reconcileCompletedSecretWords()` no construtor e em `hydrateFromPersisted()`.
- Ao coletar a letra final, `Game.ts` desbloqueia a cobra secreta atomicamente, dispara `audioManager.playRareUnlock()`, chama `platform.happyTime()`, incrementa `metaCacheVersion`, executa `persistAll()` e atualiza a UI imediatamente.
- A UI do jogador (`SecretWordsModal.tsx`, `HUD.tsx`) continua exibindo apenas slots mascarados sem spoilers antes da conclusão; o diagnóstico detalhado aparece exclusivamente no monitor DEV (`F9`).

---

## 3. Matriz de Testes Automatizados (`tests/SecretUnlockSystem.test.ts` + Regressão)

| Caso de Teste | Arquivo / Cenário | Status |
| :--- | :--- | :--- |
| 1. Coleta de letra faltante avança progresso corretamente | `SecretUnlockSystem 1` | `PASSOU` |
| 2. Letra repetida / inválida / ID inexistente não corrompe nem excede contagem | `SecretUnlockSystem 2` | `PASSOU` |
| 3. Palavras com letras legitimamente repetidas (`INFINITY`, `ANCIENT`, `TEMPEST`, etc.) exigem multiplicidade exata | `SecretUnlockSystem 3` | `PASSOU` |
| 4. Conclusão de palavra desbloqueia imediatamente a cobra secreta | `SecretUnlockSystem 4 & 5` | `PASSOU` |
| 5. Cobra secreta desbloqueada torna-se selecionável/equipável | `SecretUnlockSystem 4 & 5` | `PASSOU` |
| 6. Desbloqueio e seleção persistem após salvar e recarregar | `SecretUnlockSystem 6` | `PASSOU` |
| 7. Palavras concluídas param de gerar letras; 100% concluído retorna `null` | `SecretUnlockSystem 7` | `PASSOU` |
| 8. Controle `inFlightSlots` evita spawn duplicado em segmentos pré-gerados e libera na reciclagem | `SecretUnlockSystem 8` | `PASSOU` |
| 9. Múltiplas palavras incompletas progridem sem interferência cruzada | `SecretUnlockSystem 9` | `PASSOU` |
| 10. Seleção probabilística ponderada sem ordem fixa | `SecretUnlockSystem 10 & 11` | `PASSOU` |
| 11. Respeito a distância mínima, bioma e cooldown entre letras | `SecretUnlockSystem 10 & 11`, `Prompt10Requirements` | `PASSOU` |
| 12. Coleta em alta velocidade com CCD swept-Z sem tunneling | `SecretUnlockSystem 12` | `PASSOU` |
| 13. Migração de save legado (`string[]`, `number[]`, mapa de contagem) + auto-reconciliação de desbloqueio | `SecretUnlockSystem 13` | `PASSOU` |
| 14. Relatório de diagnóstico DEV preciso (oculto em produção) | `SecretUnlockSystem 14` | `PASSOU` |
| 15. Teste visual interativo de desbloqueio em navegador real | Requer execução manual em navegador com WebGL | `NÃO TESTADO` |
