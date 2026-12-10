# Serpent Rush: Neon Wilds — Documento de Identidade Visual

Este documento define os padrões visuais obrigatórios para todos os cenários, personagens, coletáveis e interfaces do projeto.

## 1. Paleta de Cores ("Neon Wilds" / Ruínas Bioluminescentes)

- **Fundo / Horizonte / Névoa**: `#0B1215` (Crepúsculo Obsidiana-Jade)
- **Pedra das Ruínas (Base)**: `#1A262B` (Ardósia Escura Mineral)
- **Pedra Secundária / Borda**: `#2B3D44` (Rocha Talhada Iluminada)
- **Trilha Principal (Piso)**: `#132026` com sulcos de pista em `#1E343D`
- **Destaque de Pista / Energia Bioluminescente**: `#10B981` (Esmeralda Selvagem) e `#06B6D4` (Ciano Cristalino)
- **Luz Chave (Key Light) / Detalhe Arquitetônico**: `#F59E0B` (Âmbar Dourado Solar)
- **Perigo / Obstáculo Crítico**: `#EF4444` (Rubi Incandescente) e `#92400E` (Madeira/Pedra Ancestral)

## 2. Materiais (PBR)

- **Pedra / Ruína**: `MeshStandardMaterial`, `roughness: 0.78–0.88`, `metalness: 0.08`, micro-relevo procedural via `CanvasTexture`.
- **Bordas Metálicas / Bronze Ancestral**: `MeshStandardMaterial`, `roughness: 0.32`, `metalness: 0.72`.
- **Cristais Luminosos**: `MeshPhysicalMaterial`, `roughness: 0.14`, `metalness: 0.1`, `clearcoat: 1.0`, `emissiveIntensity: 0.45`.
- **Escamas da Serpente (Etapa 2)**: `MeshPhysicalMaterial`, `roughness: 0.25`, `clearcoat: 0.75`, contraste com ventre fosco (`roughness: 0.65`).

## 3. Estilo de Iluminação

- Contraste quente/frio obrigatório:
  - **Key Light (`DirectionalLight`)**: Quente (`#FFE4B5`, intensidade `1.8`), sombra suave ajustada ao corredor ativo.
  - **Fill (`HemisphereLight`)**: Céu frio (`#38BDF8`) e solo mineral (`#0F1E22`), intensidade `0.85`.
  - **Rim Light (`DirectionalLight`)**: Recorte traseiro ciano/esmeralda (`#2DD4BF`, intensidade `0.9`) sem projeção de sombra adicional.
- **Reflexos Ambientais**: `RoomEnvironment` processado via `PMREMGenerator`.
- **Névoa de Horizonte**: `THREE.FogExp2(0x0B1215, 0.014)` sincronizada com `scene.background`.

## 4. Sistema de Coordenadas e Proporções

- **Largura total da plataforma**: `12` unidades (`X` de `-6` a `+6`).
- **Pistas fixas**: Esquerda `X = -3`, Centro `X = 0`, Direita `X = +3` (largura útil de `3.0` por pista).
- **Comprimento padrão de segmento**: `40` unidades (`entryZ = 0`, `exitZ = -40` em espaço local).
- **Piso**: `Y = 0` no topo da superfície transitável (`floorHeight = 0`).
- **Direção de avanço**: `-Z`.
