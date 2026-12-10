# Relatório Administrativo — Distribuição Multiplataforma e Regras de Exclusividade

**Projeto:** Serpent Rush: Neon Wilds  
**Desenvolvedor:** AlaskaLx  
**Versão do Documento:** 1.0  
**Data de Atualização:** 19/11/2026  
**Natureza:** Documento administrativo interno (não substitui assessoria jurídica especializada nem os termos vigentes apresentados no portal de cada plataforma).

---

## 1. Status de Aprovação na CrazyGames

> **AVISO IMPORTANTE:** Este jogo **NÃO foi aprovado pela CrazyGames**. A aprovação técnica, editorial e comercial só pode ser confirmada exclusivamente pela própria equipe da CrazyGames após submissão formal e processo de QA no CrazyGames Developer Portal.

---

## 2. Arquitetura Multiplataforma Sem Bloqueios Artificiais

A configuração técnica padrão de **Serpent Rush: Neon Wilds** foi mantida **desacoplada** para preservar integralmente a possibilidade de distribuição em múltiplas plataformas:

- **Web / CrazyGames:** Utiliza `PlatformAdapter` com implementação `CrazyGamesAdapter` (SDK v3), degradando de forma segura (`graceful degradation`) quando executado fora do portal.
- **Web Standalone / Outros Portais HTML5:** Funciona integralmente com `LocalWebPlatformAdapter` e `localStorage`, sem trava de domínio, sem bloqueio de iframe artificial e sem dependência obrigatória do SDK da CrazyGames.
- **Apple App Store (iOS) e Google Play Store (Android):** A arquitetura SPA + Vite com caminhos estritamente relativos (`./`) e camada de plataforma abstraída permite futuro empacotamento nativo (ex.: Capacitor / WebView dedicado) com adaptadores próprios de loja, anúncios e conquistas, sem refatoração do núcleo do jogo.

Não existe no código-fonte qualquer trava técnica que impeça a publicação simultânea ou futura em outras plataformas.

---

## 3. Regras de Publicação e Exclusividade — CrazyGames

Com base na documentação e nos termos consultados da CrazyGames para jogos HTML5 de navegador:

1. **Licença de publicação não exclusiva como regra geral:**  
   Como regra padrão, publicar um jogo na CrazyGames concede licença **não exclusiva** de distribuição na plataforma de jogos web (incluindo exibição no aplicativo móvel oficial da CrazyGames, que atua como contêiner de jogos web). O desenvolvedor preserva, em regra, o direito de distribuir o jogo em outros canais compatíveis com o contrato assinado.

2. **Exclusividade temporária opcional:**  
   Caso a CrazyGames ofereça uma opção de **exclusividade temporária** (por exemplo, janela promocional de exclusividade web associada a incentivos comerciais ou divisão de receita diferenciada), essa cláusula deve ser analisada separadamente **antes de qualquer aceite**.

3. **Apple App Store e Google Play Store fora da definição de plataformas web:**  
   Nos termos consultados, lojas de aplicativos móveis nativos como **Apple App Store** e **Google Play Store** não são consideradas plataformas de jogos de navegador na definição usual de exclusividade temporária web. Ainda assim, o texto exato da cláusula apresentada no momento da contratação deve ser conferido para confirmar expressamente que versões nativas iOS/Android permanecem livres de restrição.

4. **Proibição de aceite automático de exclusividade:**  
   **Nenhuma opção de exclusividade deve ser aceita automaticamente** durante o envio ou atualização do jogo no Developer Portal. Toda concessão de exclusividade exige análise comercial e jurídica prévia e registro formal do prazo, território, escopo (web vs. mobile nativo) e contrapartida.

5. **Conferência obrigatória do contrato vigente no Developer Portal:**  
   Os termos comerciais e contratuais de plataformas digitais podem ser atualizados a qualquer momento. **Sempre verifique a versão integral do contrato efetivamente apresentado no CrazyGames Developer Portal antes de clicar em aceitar ou assinar.**

---

## 4. Diretrizes para Expansão Futura (Apple App Store e Google Play Store)

Antes da publicação nas lojas móveis nativas, observar:
- Substituir/abstrair os ativos de branding específicos da CrazyGames (tela de carregamento e vídeo introdutório) por um adaptador de marca condicional à plataforma de destino, impedindo exibição de marca de terceiros fora da CrazyGames.
- Implementar SDKs nativos de anúncios e compras (se aplicável) compatíveis com as políticas da Apple App Store (incluindo ATT / privacidade) e Google Play Store (Data Safety).
- Atualizar a Política de Privacidade e os Termos de Uso públicos caso novos SDKs, telemetria, compras no app ou contas online sejam ativados.
- Garantir que o contrato de licença musical assinado com a compositora (Beda Beda) contemple expressamente a distribuição na CrazyGames, Apple App Store, Google Play Store e demais plataformas planejadas.
