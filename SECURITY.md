# Segurança Web — Serpent Rush: Neon Wilds

## Controles Implementados

1. **Zero segredos no bundle**: Nenhuma chave privada, token ou credencial é armazenada ou embutida no código cliente.
2. **Sem avaliação dinâmica de código**: Proibido o uso de `eval`, `new Function` ou injeção HTML via `innerHTML` com dados externos.
3. **Validação estrita de entradas e valores numéricos**: Todas as entradas numéricas passam por verificações `Number.isFinite` e `clamp`.
4. **Persistência local sanitizada**: `LocalStorageAdapter` valida esquemas e tipos ao ler o armazenamento local, recuperando-se de JSON corrompido sem falhas.
5. **Integridade de plataforma isolada**: O `CrazyGamesAdapter` valida a presença do SDK antes de invocá-lo e nunca simula sucesso de rede quando indisponível.
6. **Limitações conhecidas**: Recordes salvos em `localStorage` destinam-se apenas ao progresso local do navegador e não devem ser considerados confiáveis para rankings competitivos sem validação em servidor.
7. **Tratamento de falhas WebGL**: Listeners de `webglcontextlost` e `webglcontextrestored` evitam travamentos silenciosos e exibem estado de recuperação seguro.
