# CRAZYGAMES DATA SAVE REPORT — SERPENT RUSH: NEON WILDS

**Módulos auditados:** `src/platform/CrazyGamesDataManager.ts`, `src/storage/SaveManager.ts`, `src/storage/LocalStorageAdapter.ts`, `src/core/Game.ts`  
**Status da validação local:** 175/175 testes automatizados aprovados

---

## 1. Arquitetura de Persistência

O jogo utiliza o **Módulo Data oficial do CrazyGames SDK v3** (`window.CrazyGames.SDK.data`) como backend principal sempre que o SDK estiver inicializado e o Data Module estiver habilitado:

- **Chave principal:** `serpent_rush_neon_wilds_v1`
- **Chave de controle de migração:** `serpent_rush_cg_migrated_v1`
- **Chaves legadas monitoradas para migração segura:**
  - `serpent_rush_save_v1`
  - `serpent_rush_progress_v1`
  - `serpent_rush_data_v1`
  - `neon_wilds_save_v1`

### Dados Salvos Integralmente
- Cristais na carteira (`walletCrystals`), total histórico (`totalCrystals`) e histórico de compras (`purchaseHistory`)
- Recorde (`highScore`), XP, nível e estatísticas acumuladas (`stats`)
- Cobras desbloqueadas (`unlockedSkins`), cobras secretas desbloqueadas (`unlockedCharacters`), chapéus (`unlockedHats`), efeitos corporais (`unlockedEffects`) e seleções equipadas
- Progresso de letras secretas (`collectedLettersByWord`), objetivo secreto ativo (`activeObjectiveSnakeId`) e histórico anti-repetição entre corridas
- Inventário de itens/consumíveis (`inventory`, incluindo escudos e revives), upgrades de habilidades (`abilities`) e estado do escudo equipado (`shieldEquipped`)
- Missões e ciclos (`missions`, `activeRunMissionIds`, `dailyCycleKey`, `weeklyCycleKey`)
- Ranking local e preferências do jogador (`language`, `languageExplicitlySet`, `quality`, `audioMuted`, `musicEnabled`, `masterVolume`, `musicVolume`, `sfxVolume`, `doubleTapWindowMs`)

---

## 2. Garantias de Integridade, Limite de 1 MB e Migração Segura

1. **Ordem correta de inicialização:** `SaveManager.syncFromPlatform()` é executado **somente após `await this.platform.init()`** concluir, e antes do jogador iniciar qualquer partida.
2. **Sem duplicação paralela de armazenamento:** Quando `SDK.data` está ativo (`CRAZYGAMES_DATA`), `SaveManager` grava exclusivamente no `SDK.data`, evitando divergência com `localStorage`. O fallback para `localStorage` entra automaticamente apenas fora da CrazyGames ou se o Data Module retornar `dataModuleDisabled`.
3. **Proteção contra JSON corrompido:** `LocalStorageAdapter.parseSerialized()` agora retorna `null` em qualquer JSON inválido ou estrutura não-objeto, impedindo que um dado corrompido sobrescreva progresso legítimo com valores padrão.
4. **Migração segura de chaves legadas com validação pós-escrita:**
   - Lê todas as chaves legadas existentes;
   - Mescla com segurança preservando o maior progresso (sem duplicar cristais nem cobras);
   - Grava o payload consolidado em `SDK.data`;
   - **Relê imediatamente de `SDK.data` e valida o parse** antes de gravar `serpent_rush_cg_migrated_v1 = "1"` e remover as chaves obsoletas via `removeItem()` controlado.
5. **Agrupamento/throttling de gravações (`saveDeferred` / `flushPendingSave`):**
   - Sliders de alta frequência (volume master, música, SFX, janela de duplo toque) usam `saveDeferred()` com coalescência (450 ms);
   - Eventos críticos (fim de corrida, compras, desbloqueios, `visibilitychange`, `pagehide`, `dispose`) chamam `flushPendingSave()` + gravação imediata.
6. **Validação de tamanho (limite 1 MB):** `CrazyGamesDataManager.setItem()` mede o tamanho UTF-8 via `TextEncoder` e recusa gravações acima de `1.048.576 bytes`. Um save real completo do jogo ocupa tipicamente ~4–12 KB (< 1,5% do limite).
7. **Uso seguro de `removeItem()` e `clear()`:**
   - `SDK.data.clear()` **nunca** é chamado automaticamente pelo jogo; só pode ser acionado por ação explícita do usuário em "Resetar Dados" (`SaveManager.reset()`).
   - `SDK.data.removeItem()` é usado apenas para limpeza controlada de chaves legadas migradas ou via `SaveManager.removeObsoleteKey()`.

---

## 3. Classificação Oficial de Status

### IMPLEMENTADO E TESTADO
- Leitura e escrita via `SDK.data.getItem` / `setItem` somente após `SDK.init()`.
- Bloqueio de chamadas a `SDK.data` antes de `SDK.init()`.
- Migração controlada de chaves legadas com verificação de leitura pós-gravação e limpeza via `removeItem()`.
- Proteção contra duplicação de cristais, cobras, chapéus e letras secretas.
- Proteção contra JSON corrompido (nunca sobrescreve progresso válido).
- Coalescência de gravações (`saveDeferred` / `flushPendingSave`) e verificação do limite de 1 MB.
- Recuperação completa simulando recarregamento de navegador com `localStorage` vazio.
- Ausência de chamadas automáticas a `SDK.data.clear()`.

### IMPLEMENTADO, MAS AINDA NÃO TESTADO NA CRAZYGAMES
- Persistência em nuvem real entre sessões/dispositivos de uma conta logada na CrazyGames (requer execução no ambiente oficial da plataforma).
- Verificação de persistência de convidado nos cookies/storage gerenciados pelo iframe da CrazyGames.

### NÃO APLICÁVEL AO JOGO
- Sincronização de estado de servidor externo próprio para inventário/economia (o progresso do jogador é mantido no Data Module oficial da CrazyGames).

### DEPENDE DE CONFIGURAÇÃO NO PAINEL DA CRAZYGAMES
- **Habilitar explicitamente a opção "Progress Save" (Data Module)** no CrazyGames Developer Portal antes da revisão de QA. Se permanecer desativada, o SDK emitirá `dataModuleDisabled` e o jogo cairá automaticamente para o fallback local seguro.

### DEPENDE DE LIBERAÇÃO OU CONVITE DA PLATAFORMA
- Não aplicável ao Data Module básico (disponível mediante configuração no painel).

### PENDENTE DE CORREÇÃO
- Nenhum item pendente no código-fonte.
