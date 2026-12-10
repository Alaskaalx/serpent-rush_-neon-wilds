# CRAZYGAMES COMPLETION REPORT — SERPENT RUSH: NEON WILDS

**Módulo implementado:** `src/platform/CrazyGamesProgressManager.ts` (integrado via `CrazyGamesAdapter` e `Game.ts`)  
**API oficial verificada (SDK HTML5 v3):** `window.CrazyGames.SDK.game.reportGameCompletedPercentage(percentage)` (intervalo `0..100`)

---

## 1. Catálogos Reais Auditados no Jogo

A porcentagem de conclusão é calculada **exclusivamente** a partir dos catálogos reais de cobras permanentes em `src/config/customizationConfig.ts`:

| Catálogo | Total Real | Excluído da Meta | Cobras Adquiríveis | Cobras Raras+ (`RARA`, `EPICA`, `LENDARIA`, `MITICA`, `ESPECIAL`, `SECRETA`) |
| --- | --- | --- | --- | --- |
| `BODY_SKIN_CATALOG` | 107 | 1 (`emerald`, inicial gratuita) | **106** | **96** |
| `SECRET_CHARACTER_CATALOG` | 13 | 0 | **13** | **13** |
| **Total Consolidado** | **120** | **1** | **119** | **109** |

---

## 2. Fórmula Matemática Determinística

```text
snakeCollectionProgress = (unlockedAcquirableSnakes / 119) * 100
rareCollectionProgress  = (unlockedRareSnakes       / 109) * 100
completionPercentage    = clamp((snakeCollectionProgress * 0.70) + (rareCollectionProgress * 0.30), 0, 100)
```

### Regras de Integridade Implementadas
- **Zero inflação:** não conta a skin inicial gratuita (`emerald`), IDs bloqueados, IDs desconhecidos, duplicatas no array de save, troca de skin equipada, ganho de cristais, XP ou corridas repetidas.
- **Disparo exclusivo por mudança real:**
  - Para jogadores novos (`0%`), define a linha de base sem disparar chamada desnecessária de `0%`.
  - Para jogadores que carregam progresso salvo > `0%`, sincroniza uma única vez após `SDK.init()` + `syncFromPlatform()`.
  - Dispara novamente **somente** quando um novo desbloqueio real altera `completionPercentage` (`buyBodySkin`, `evaluateCosmeticUnlocks` com skin, ou conclusão de palavra secreta em `unlockSecretCharacterFromWord`) ou em reset explícito de dados.
  - Em marcos permanentes de 25%, 50%, 75% e 100%, aciona `happytime()` respeitando o cooldown de 15 s.

---

## 3. Classificação Oficial de Status

### IMPLEMENTADO E TESTADO
- Cálculo determinístico exato sobre os 119 itens adquiríveis e 109 itens raros+ dos catálogos reais.
- Proteção contra duplicatas, IDs inválidos e eventos sem mudança real de coleção.
- Integração com `SDK.game.reportGameCompletedPercentage()` após `SDK.init()`, com fallback silencioso se a função não existir no ambiente (`tests/CrazyGamesComplianceFull.test.ts` — Cenário 22).

### IMPLEMENTADO, MAS AINDA NÃO TESTADO NA CRAZYGAMES
- Verificação do recebimento e registro da métrica `reportGameCompletedPercentage` no painel/telemetria ao vivo da CrazyGames durante testes de QA.

### NÃO APLICÁVEL AO JOGO
- Progresso linear de fases/capítulos de campanha (trata-se de um endless runner cuja meta de conclusão permanente é a coleção completa de cobras).

### DEPENDE DE CONFIGURAÇÃO NO PAINEL DA CRAZYGAMES
- Nenhuma configuração bloqueante exigida além do SDK v3 ativo.

### DEPENDE DE LIBERAÇÃO OU CONVITE DA PLATAFORMA
- Não aplicável.

### PENDENTE DE CORREÇÃO
- Nenhum item pendente.
