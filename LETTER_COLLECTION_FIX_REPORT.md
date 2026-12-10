# LETTER_COLLECTION_FIX_REPORT — Serpent Rush: Neon Wilds

## 1. Resumo Executivo

Foi executada a auditoria completa e a correção definitiva do sistema de seleção, distribuição, coleta, contabilização e persistência de letras secretas diretamente na arquitetura existente (`WordCollectionManager`, `LocalStorageAdapter` e `Game`), sem alterar o catálogo de palavras/personagens secretos nem quebrar saves legados.

---

## 2. Causas Raiz Identificadas na Auditoria

1. **Perda de histórico anti-repetição entre corridas (`WordCollectionManager.onRunStarted`)**:
   - O método resetava `recentSpawnedWords` e `recentSpawnedLetters` no início de cada partida, fazendo o sistema "esquecer" letras recém-geradas na corrida anterior.
2. **Viés multiplicativo de letras com multiplicidade (ex.: `INFINITY` com 3x `I`, `ANCIENT` com 2x `N`, `TEMPEST` com 2x `T`/`E`)**:
   - Candidatos eram avaliados por slot individual sem deduplicação prévia `(palavra, letra)`, amplificando artificialmente a chance de letras repetidas na mesma palavra.
3. **Aprisionamento por filtro rígido de distância/streak (`eligibleByDistance`)**:
   - Quando `streak === 0` (ex.: início de corrida ou após perda de escudo) e as poucas palavras elegíveis restavam com apenas 1 letra pendente (ex.: `O`), o filtro rígido impedia a expansão para outras palavras incompletas e gerava repetições consecutivas (`O, O, O, O`).
4. **Ausência de bloqueio de letra em trânsito (`in-flight`) entre segmentos pré-gerados**:
   - O rastreamento `inFlightSlots` bloqueava apenas `(characterId, slotIndex)` exatos, permitindo que a mesma letra fosse gerada simultaneamente em segmentos consecutivos para outra palavra ou outro slot.
5. **Ausência de deduplicação por `eventId` na coleta (`collectLetter`)**:
   - Eventos duplicados de colisão/coleta em palavras com letras repetidas (ex.: dois `N` em `ANCIENT`) podiam preencher acidentalmente o segundo slot da mesma letra a partir de um único item.
6. **Persistência incompleta do histórico entre sessões**:
   - `LocalStorageAdapter` persistia apenas `lastSpawnedWordId` e `lastSpawnedLetter`, sem salvar `recentSpawnedWordIds`, `recentSpawnedLetters`, `letterSpawnCounts` e `wordSpawnCounts`.
7. **Revalidação repetida em `getActiveTargetWord()`**:
   - Cada leitura do HUD (15 Hz) revalidava todas as palavras do catálogo sem cache por mutação.

---

## 3. Alterações Implementadas

| Arquivo | Mudanças Principais |
| --- | --- |
| `src/progression/WordCollectionManager.ts` | - Estendido `WordCrossRunState` com campos opcionais retrocompatíveis: `recentSpawnedWordIds`, `recentSpawnedLetters`, `letterSpawnCounts`, `wordSpawnCounts`.<br>- Adicionado `inFlightLetterCounts` sincronizado automaticamente em `registerSpawnedSlot`, `releaseSpawnedSlot`, `releaseSegmentLetters` e `clearInFlightSpawns`.<br>- Preservado o histórico anti-repetição em `onRunStarted()` entre corridas.<br>- Reescrito `tryPickSpawnLetter()` com pontuação unificada de **9 critérios** sobre candidatos deduplicados `(palavra, letra)`: (1) letras faltantes, (2) multiplicidade pendente, (3) letras já coletadas, (4) raridade, (5) distância/streak com expansão segura quando houver `< 2` letras frescas distintas, (6) afinidade de bioma, (7) tempo decorrido (`nowMs`), (8) frequência histórica + cascata anti-repetição rígida (em trânsito -> 3 recentes + última letra -> 6 recentes), (9) progresso global do jogador.<br>- Adicionada deduplicação por `eventId` (`processedEventIds`, limite 256) em `collectLetter()`.<br>- Adicionado cache de `cachedActiveTargetWord` invalidado em mutações.<br>- Adicionado trace diagnóstico restrito a `DEV` (`getDevDiagnosticsTrace()`), sem custo em produção. |
| `src/storage/LocalStorageAdapter.ts` | - Adicionados, sanitizados, persistidos e mesclados (`mergeSnapshots`) os campos `recentSpawnedWordIds`, `recentSpawnedLetters`, `letterSpawnCounts` e `wordSpawnCounts` com compatibilidade total para saves antigos. |
| `src/core/Game.ts` | - Conectados os 4 campos cross-run na inicialização, hidratação e `persistAll()`.<br>- Passado `item.id` como `eventId` em `collectLetter(...)` e protegido processamento de recompensa contra `invalidWordOrLetter`, `wasDuplicate` e `!progressChanged`. |
| `tests/SecretLetterDefinitiveFix.test.ts` | - Nova suíte automatizada cobrindo todos os 10 cenários obrigatórios. |

---

## 4. Matriz de Validação

| Cenário Validado | Status | Evidência Real |
| --- | --- | --- |
| 1. Palavra com letras únicas (`STORM`) | `PASSOU` | `SecretLetterFix 1` (`tests/SecretLetterDefinitiveFix.test.ts`) |
| 2. Palavras com letras repetidas (`INFINITY`, `TEMPEST`, `ANCIENT`) | `PASSOU` | `SecretLetterFix 2` + `SecretUnlockSystem 3` |
| 3. Evento duplicado (`eventId`) não preenche 2º slot de letra repetida | `PASSOU` | `SecretLetterFix 3` |
| 4. Persistência anti-repetição entre corridas (`onRunStarted`) | `PASSOU` | `SecretLetterFix 4` |
| 5. Atualização imediata de progresso + cache `getActiveTargetWord()` sem spoilers | `PASSOU` | `SecretLetterFix 5` |
| 6. Desbloqueio único de personagem secreto sem duplicação (`DRAGON`) | `PASSOU` | `SecretLetterFix 6` + `SecretUnlockSystem 4 & 5` |
| 7. Persistência completa após simulação de reload (`LocalStorageAdapter` + `SaveManager`) | `PASSOU` | `SecretLetterFix 7` + `SecretUnlockSystem 6` |
| 8. Distribuição inteligente 9 fatores (36 spawns multi-bioma: **0 repetições consecutivas**, **13 letras únicas**, **>= 6 palavras**) | `PASSOU` | `SecretLetterFix 8` |
| 9. Zero letras úteis restantes interrompe geração (`null`/`false`) | `PASSOU` | `SecretLetterFix 9` + `SecretUnlockSystem 7` |
| 10. Múltiplos objetivos simultâneos `in-flight` sem duplicação e liberação no recycle | `PASSOU` | `SecretLetterFix 10` + `SecretUnlockSystem 8` |
| 11. Verificação visual em sessão interativa no Google Chrome | `NÃO TESTADO` | Binário do Chrome indisponível no container; validar em runtime local/CrazyGames QA. |
