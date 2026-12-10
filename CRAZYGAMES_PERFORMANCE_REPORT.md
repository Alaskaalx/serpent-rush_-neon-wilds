# CRAZYGAMES PERFORMANCE REPORT — SERPENT RUSH: NEON WILDS

**Build medida:** `npm run build` (Vite 8.3.8, `NODE_ENV=production`)  
**Arquivos otimizados nesta auditoria:** `index.html`, `src/core/Game.ts`, `src/storage/SaveManager.ts`, `src/audio/AudioManager.ts`

---

## 1. Métricas Reais da Build de Produção (`dist/`)

Medição real executada diretamente sobre o diretório `dist/` gerado após todas as alterações:

| Métrica | Valor Real Medido | Limite CrazyGames | Status |
| --- | --- | --- | --- |
| Quantidade total de arquivos em `dist/` | **30 arquivos** | — | Compacto |
| Tamanho total de `dist/` (sem compressão) | **9,78 MB** | ≤ 250 MB total | Aprovado com ampla margem |
| Tamanho total de `dist/` (gzip) | **8,53 MB** | — | Aprovado |
| Download inicial completo (incl. vídeo intro MP4) | **3,66 MB** (uncompressed) / **2,55 MB** (gzip) | ≤ 50 MB (≤ 20 MB mobile homepage) | **Aprovado (7,3% do limite de 50 MB)** |
| Download inicial sem vídeo (sessão recorrente) | **1,52 MB** (uncompressed) / **0,42 MB** (gzip) | ≤ 20 MB | Excelente |

### Detalhamento do Download Inicial (antes do primeiro `gameplayStart()`)

| Asset | Tamanho Bruto | Tamanho Gzip |
| --- | --- | --- |
| `assets/aistudio/CrazyGames_LogoAnim_OnGreen_HD_3e6d5427.mp4` | 2.197,06 KB | 2.184,35 KB |
| `assets/index-b8g616W-.js` | 683,21 KB | 177,81 KB |
| `assets/vendor-three-BI3bdjAG.js` | 546,78 KB | 134,38 KB |
| `assets/vendor-react-B9ba6PoC.js` | 213,77 KB | 65,96 KB |
| `assets/index-DQ6NTIvp.css` | 69,48 KB | 12,17 KB |
| `assets/aistudio/CrazyGames_Logo_Stacked_White_7752beec.png` | 34,46 KB | 33,55 KB |
| `index.html` | 6,01 KB | 2,18 KB |
| `favicon.svg` + `manifest.webmanifest` | 0,80 KB | 0,56 KB |

### Assets Carregados Sob Demanda (Fora do Download Inicial)
- **Trilha de corrida:** `trilha-corrida-1.ogg` (1,3 MB) / `.m4a` (1,3 MB) — carregada somente sob demanda ao iniciar reprodução musical.
- **Trilha da Águia:** `trilha-aparicao-aguia.ogg` (1,9 MB) / `.m4a` (1,7 MB) — carregada somente quando o evento da Águia Predadora é ativado.
- **Modais de UI (9 chunks lazy):** `CustomizationModal`, `RankingModal`, `AbilitiesModal`, `MissionsStatsModal`, `ShopInventoryModal`, `GameOverModal`, `CreditsModal`, `SecretWordsModal`, `LegalModal`.
- **Modelos 3D de adversários:** `ChaserModels` (18 KB) e `FrontalAdversaryModels` (6,6 KB) pré-carregados progressivamente apenas após `gameplayStart()`.

---

## 2. Otimizações Aplicadas nesta Auditoria

1. **Remoção de bloqueio de renderização de fontes (`index.html`):** folha de estilo do Google Fonts convertida para `rel="preload" as="style"` com ativação assíncrona (`onload`) + fallback `<noscript>`, eliminando atraso de First Contentful Paint em redes lentas ou iframes restritivos.
2. **Desbloqueio do `loadingStop()` (`src/core/Game.ts`):** chamadas opcionais de rede `rankingService.flushPendingSubmissions()` e `refreshRemoteLeaderboard()` foram movidas para execução em segundo plano **após** `this.platform.loadingStop()` e `GamePhase.READY`.
3. **Agrupamento de escritas de persistência (`SaveManager.saveDeferred`):** alterações frequentes em sliders de volume e duplo toque agora coalescem em uma única chamada a `SDK.data.setItem`, evitando travamentos de I/O e excesso de chamadas ao SDK.
4. **Arquitetura 3D preservada e eficiente:** instancing, object pooling, qualidade adaptativa (`QualityManager` com suporte a WebGL software/iGPU/Chromebook), sub-stepping de física para telas 60/120/144/165 Hz e limpeza de buffers em `dispose()`.

---

## 3. Classificação Oficial de Status

### IMPLEMENTADO E TESTADO
- Tamanho total `dist/` em 9,78 MB e download inicial em 3,66 MB (2,55 MB gzip), muito abaixo do limite de 50 MB (e do limite mobile de 20 MB).
- Carregamento sob demanda de músicas (`.ogg`/`.m4a`), 9 modais React e modelos 3D de adversários.
- Fontes externas não-bloqueantes em `index.html` e `loadingStop()` não bloqueado por rede opcional.
- Estabilidade validada em simulação prolongada de múltiplas corridas/pausas/reinícios sem vazamento (`tests/CrazyGamesComplianceFull.test.ts` — Cenário 25).

### IMPLEMENTADO, MAS AINDA NÃO TESTADO NA CRAZYGAMES
- Medição real de FPS, uso de memória e tempo de abertura (TTI) em hardware físico (Chromebook, notebook com GPU integrada, tablets e celulares Android/iOS) dentro do iframe da CrazyGames em Chrome e Edge.

### NÃO APLICÁVEL AO JOGO
- Streaming de mapas/texturas externas de dezenas de megabytes (toda geometria e padrões procedurais são leves e gerados localmente).

### DEPENDE DE CONFIGURAÇÃO NO PAINEL DA CRAZYGAMES
- Compressão Brotli/Gzip automática aplicada pela CDN da CrazyGames ao distribuir o pacote ZIP de `dist/`.

### DEPENDE DE LIBERAÇÃO OU CONVITE DA PLATAFORMA
- Não aplicável.

### PENDENTE DE CORREÇÃO
- Nenhum item pendente.
