# CRAZYGAMES ACCOUNT INTEGRATION REPORT — SERPENT RUSH: NEON WILDS

**Escopo:** Basic Launch — Experiência 100% Guest-First (Convidado)  
**Arquivos auditados:** `src/config/platformConfig.ts`, `src/platform/CrazyGamesSDKManager.ts`, `src/platform/CrazyGamesAdapter.ts`, `src/core/Game.ts`, `src/ui/TitleScreen.tsx`

---

## 1. Conformidade para Basic Launch (Modo Convidado)

O jogo foi configurado e auditado para funcionar **integralmente em modo convidado** desde o primeiro segundo, sem exigir cadastro, login, criação de conta externa ou vinculação de conta:

- `CRAZYGAMES_BASIC_LAUNCH = true` em `src/config/platformConfig.ts`.
- `getDefaultPlatformPublicationPolicy()` define explicitamente `userAuthEnabled: false`.
- `Game.initializePlatformSession()` verifica `!this.platform.isBasicLaunchMode?.()` antes de qualquer leitura de `getUser()` ou assinatura de `subscribeAuthChanges()`.
- **0 chamadas** em runtime para:
  - `SDK.user.showAuthPrompt()`
  - `SDK.user.showAccountLinkPrompt()`
  - `SDK.user.getUser()`
  - `SDK.user.getUserToken()`
  - `SDK.user.getXsollaUserToken()`
  - `SDK.user.addAuthListener()`
- Nenhum formulário de e-mail/senha, OAuth externo (Google/Facebook/Discord) ou tela de login bloqueante existe no jogo.
- O jogador convidado tem acesso completo à corrida, missões, loja com cristais, customização de cobras/chapéus/efeitos, palavras secretas e salvamento via `SDK.data`.

---

## 2. Preparação para Futura Evolução (Pós-Basic Launch)

A arquitetura mantém a camada de perfil de plataforma desacoplada (`PlatformUserProfile` em `PlatformAdapter.ts` e `CrazyGamesAdapter.ts`) para permitir adoção futura opcional de conta CrazyGames apenas após aprovação e liberação da plataforma, sem precisar reescrever o sistema de save.

---

## 3. Classificação Oficial de Status

### IMPLEMENTADO E TESTADO
- Jogabilidade completa como convidado sem telas ou prompts de login.
- Bloqueio garantido de `showAuthPrompt`, `showAccountLinkPrompt`, `getUser`, `getUserToken`, `getXsollaUserToken` e `addAuthListener` no modo Basic Launch (`tests/CrazyGamesComplianceFull.test.ts` — Cenário 13).
- Varredura estática em `src/` confirmando 0 chamadas proibidas de autenticação externa ou Account Linking.

### IMPLEMENTADO, MAS AINDA NÃO TESTADO NA CRAZYGAMES
- Confirmação no ambiente de QA da CrazyGames de que nenhum alerta de uso indevido do módulo `User` aparece no relatório automático do portal.

### NÃO APLICÁVEL AO JOGO
- Autenticação externa (OAuth, e-mail/senha, contas proprietárias de terceiros) e tokens Xsolla (`getXsollaUserToken`).

### DEPENDE DE CONFIGURAÇÃO NO PAINEL DA CRAZYGAMES
- Nenhuma configuração de autenticação obrigatória para o Basic Launch (o Data Module com "Progress Save" já salva progresso tanto para convidados quanto para usuários logados na CrazyGames automaticamente).

### DEPENDE DE LIBERAÇÃO OU CONVITE DA PLATAFORMA
- Integração avançada de Conta CrazyGames (`SDK.user.getUser`, avatar/nome oficial e prompts opcionais de login) caso seja solicitada após o lançamento básico.

### PENDENTE DE CORREÇÃO
- Nenhum item pendente.
