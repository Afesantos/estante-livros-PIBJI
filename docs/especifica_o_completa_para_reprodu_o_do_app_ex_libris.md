# Blueprint Técnico: Ex Libris (Sistema de Catalogação e Gestão de Biblioteca Pessoal)

> **Instrução para a IA:** Utilize este documento como especificação única e definitiva para recriar fielmente o aplicativo **Ex Libris** utilizando **React + TypeScript + Vite + Tailwind CSS + Lucide Icons**. Siga rigorosamente a paleta de cores, tipografia, estrutura de dados, regras de responsividade mobile e fluxos de câmera/scanner descritos abaixo.

---

## 1. Visão Geral do Produto
O **Ex Libris** é um Progressive Web App (PWA) em **Português do Brasil (pt-BR)** para catalogar, localizar fisicamente em estantes reais, emprestar e gerar etiquetas imprimíveis (A4) para livros de uma biblioteca pessoal.

---

## 2. Stack Tecnológica e Bibliotecas
- **Core:** React 18+, TypeScript, Vite
- **Estilização:** Tailwind CSS
- **Ícones:** `lucide-react` + SVGs ilustrados realistas customizados para ações de câmera/capa
- **Leitura de Código de Barras / QR:** `html5-qrcode`
- **Geração de QR Code:** `qrcode`
- **Geração de Código de Barras:** Componente `BarcodeDisplay` (ex: `jsbarcode` ou SVG EAN-13/Code128)
- **OCR de Capa (integrado):** `tesseract.js`
- **APIs de Consulta ISBN (fallback em cascata):** BrasilAPI (CBL), Google Books API, Open Library API, Apple Books API.

---

## 3. Design System (Identidade Visual Editorial)

### Paleta de Cores (Hexadecimais exatos)
- **Fundo Principal / Papel:** `#FBF7F0` / `#F2EBE0` (e `#FFFFFF` puro nos fluxos **Layout 4** de registro/resultados em tela cheia)
- **Superfícies / Cards / Modais:** `#FFFDF9` (e `#FAFAFA` sutil com borda `#EAEAEA` nos botões de busca do Layout 4)
- **Bordas Suaves:** `#E2D9C9`, `#D8CEBC` e `#EFECE6`
- **Divisórias Internas:** `#EFE9DE`
- **Texto Primário (Tinta):** `#1D221F`
- **Texto Secundário:** `#4B534E`
- **Texto Muted / Placeholders:** `#767E78`
- **Primária (Verde Floresta):** `#24473A` (hover: `#1B362C`, fundo claro: `#E3ECE7`)
- **Destaque / Ação (Terracota):** `#B85C38` (hover: `#97482A`)
- **Alerta / Atraso:** `#B4372F` / `#9A2E26` (fundo: `#FBE9E7`, borda: `#E4B4AD`)
- **Atenção / Emprestado / Avaliação:** `#C48A3A` / `#875813` (fundo: `#F7EFE0`, borda: `#E6CE9E`)

### Tipografia
- **Títulos / Display:** Classe `font-display` (fonte serifada editorial, ex: *Playfair Display* ou *Newsreader*)
- **Corpo / UI:** Fonte sans-serif limpa (*Inter* ou sistema)
- **Códigos / ISBN / Localização:** `font-mono`

### Cores de Estantes e Lombadas
- `SHELF_ACCENTS`: `['#24473A', '#B85C38', '#2C4259', '#6E5849', '#4A3856', '#8C6239']`

---

## 4. Modelo de Dados (TypeScript)

```ts
export type ReadStatus = 'lido' | 'lendo' | 'nao_lido';
export type CatalogLayout = 'grid' | 'list' | 'table';
export type SortOption =
  | 'titulo_asc'
  | 'titulo_desc'
  | 'autor_asc'
  | 'localizacao'
  | 'recentes'
  | 'paginas_desc'
  | 'ano_desc';
export type GroupOption = 'nenhum' | 'autor' | 'estante' | 'status' | 'genero';
export type LabelTemplate = 'completa' | 'lombada' | 'prateleira';

export interface Bookshelf {
  id: string;
  code: string; // Ex: 'A', 'B', 'E1' (máx 4 chars, uppercase)
  name: string;
  room: string;
  levels: number; // 1 a 8 (ou até 20 no cadastro rápido)
  accentColor: string;
  description?: string;
  shelfLabels?: Record<number, string>; // Rótulo por prateleira (ex: { 1: 'Ficção' })
}

export interface Book {
  id: string;
  title: string;
  subtitle?: string;
  author: string;
  isbn: string;
  publisher?: string;
  year?: number;
  pages?: number;
  genre: string;
  language?: string;
  coverUrl?: string;
  spineColor: string;
  readStatus: ReadStatus;
  rating?: number; // 1 a 5
  synopsis?: string;
  notes?: string;
  shelfId: string;
  shelfLevel: number; // 1 = topo
  position: number;   // 1 = esquerda
  createdAt: string;
  finishedAt?: string;
}

export interface LoanRecord {
  id: string;
  bookId: string;
  borrowerName: string;
  borrowerContact?: string;
  loanDate: string;    // YYYY-MM-DD
  dueDate: string;     // YYYY-MM-DD
  returnedAt?: string; // YYYY-MM-DD
  notes?: string;
}
```

---

## 5. Estrutura de Diretórios
```text
public/
  └── scan-me.jpeg              # Imagem ilustrativa do scanner e tela de carregamento
src/
  ├── components/
  │   ├── BarcodeScannerModal.tsx
  │   ├── BookFormModal.tsx
  │   ├── BookshelfMapView.tsx
  │   ├── CameraCaptureModal.tsx
  │   ├── CatalogView.tsx
  │   ├── CoverIsbnScannerButton.tsx
  │   ├── ImageCropModal.tsx
  │   ├── InstallAppButton.tsx
  │   ├── LabelsView.tsx
  │   ├── LendModal.tsx
  │   ├── LoansView.tsx
  │   └── QrCodeDisplay.tsx
  ├── hooks/
  │   └── useUsbScanner.ts      # Validação isValidIsbn13
  ├── services/
  │   ├── coverSearch.ts        # OCR na imagem recortada da capa (tesseract.js)
  │   └── isbnLookup.ts         # Busca em cascata por ISBN
  └── utils/
      └── location.ts           # Formatação de códigos, datas, ordenação
```

---

## 6. Especificação Detalhada dos Componentes

### 6.1 `CatalogView.tsx` (Catálogo Principal)
- **KPI Strip (4 cards):** Total no acervo, Livros lidos (com %), Não lidos / Fila, Emprestados (com badge de atrasados).
- **Barra de Filtros e Busca:**
  - Busca textual por título, autor, ISBN, editora, gênero, local, nome da estante, cômodo ou nome de quem pegou emprestado.
  - Selects: Estante, Gênero, Ordenação (`A-Z`, `Z-A`, `Autor`, `Localização`, `Recentes`, `Mais páginas`, `Ano`), Agrupamento (`Autor`, `Estante`, `Leitura`, `Gênero`).
  - Chips de status com contadores: Todos, Lidos, Lendo, Não lidos, Emprestados, Atrasados (destaque vermelho quando > 0).
- **3 Modos de Visualização:**
  - `grid`: Cards em grade responsiva (`grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6`). Localização acima da capa (`A · P1 · 01`).
  - `list`: Cards horizontais com ações rápidas (Localizar, Emprestar/Devolver).
  - `table`: Tabela com `overflow-x-auto` e select inline para alterar `readStatus`.

### 6.2 `BookshelfMapView.tsx` (Mapa Visual de Estantes)
- **Localizador:** Campo de busca que destaca (`book-spine-highlight`) e faz `scrollIntoView` suave até a lombada do livro.
- **Renderização Física:** Cada estante mostra prateleiras de madeira (`.shelf-back`, `.shelf-plank`) com lombadas verticais (`writing-mode: vertical-rl; transform: rotate(180deg)`).
  - Largura proporcional ao número de páginas (`28 + pages / 28`, limitado entre `30px` e `54px`).
  - Altura com leve variação baseada no tamanho do título.
  - Livros emprestados aparecem com borda tracejada (`border-dashed`) e indicador `E` (vaga reservada na estante).
- **Ações da Estante:** Reordenar A–Z, Reordenar por Autor, Imprimir Etiquetas, Editar estante, Nova estante, Excluir estante vazia.
- **Modal Criar/Editar Estante:**
  - Campos: Código, Nome, Cômodo, Nº de prateleiras (1–8), Descrição, Paleta de cores (`flex-wrap`), Rótulo opcional para cada prateleira (`P1..Pn`).
  - **Regra mobile obrigatória:** Corpo com `overflow-x-hidden` e linhas `P{lvl}` com `min-w-0` no container e no `<input className="flex-1 min-w-0 ...">`.

### 6.3 `BarcodeScannerModal.tsx` (Scanner de Código de Barras / ISBN)
- **Integração com `html5-qrcode`:**
  - Mantém o acionamento explícito por gesto direto do usuário (**Ativar câmera / Ler código**) para evitar bloqueios do navegador após limpar dados/permissões do app.
  - Lembra preferência de abertura automática (`ex_libris_camera_auto_start`) e `deviceId` da câmera traseira (`ex_libris_camera_device_id`) no `localStorage`.
  - Checa permissão via `navigator.permissions.query({ name: 'camera' })`.
- **Modo Câmera Ativa (Tela Cheia Escura):**
  - Quando a câmera está ligada (`cameraActive`), o modal ocupa a tela inteira (`fixed inset-0 bg-[#1D221F]`), ocultando cabeçalho, campo de digitação e demais blocos.
  - O botão **Parar câmera** fica isolado em uma barra fixa no rodapé escuro.
- **Regra Crítica de Câmera (Antes da Busca):**
  - Ao iniciar qualquer busca em `handleSearchCode` (digitando, bipando USB, clicando em exemplo ou lendo pela câmera), **chamar `await stopCamera();` imediatamente antes da consulta**.
- **Tela Negra de Carregamento (`loading`):**
  - Exibe overlay `fixed inset-0 z-[70] bg-black` ocupando toda a tela, com a imagem `scan-me.jpeg` (`${import.meta.env.BASE_URL || './'}scan-me.jpeg`) ao fundo, círculo girando (`Loader2` com `animate-spin`), mensagem **"Aguarde, buscando dados do livro..."** e o número do ISBN consultado.
- **Livro Não Encontrado:**
  - Exibe aviso com dois botões lado a lado: **Escanear novamente** (limpa o erro e reabre a câmera) e **Cadastrar manualmente**.
- **Tela de Resultado (Tela Cheia):**
  - Oculta botões de pesquisa quando há resultado.
  - Foca e rola automaticamente para a **miniatura da capa**.
  - Exibe todos os campos editáveis exigidos para cadastro e seleção de **Estante**, **Prateleira** e **Posição**.
- **ISBNs de teste rápido:** `9788522031443` (O Pequeno Príncipe), `9788576653721` (O Alquimista), `9788535916430` (Mãos de cavalo).

### 6.4 `BookFormModal.tsx` (Cadastro / Edição de Livro — Layout 4)
- **Visual Tela Cheia (Layout 4):**
  - Fundo **branco puro (`#FFFFFF`)** ocupando a tela inteira (`fixed inset-0`), cabeçalho e rodapé fixos.
  - **Fluxo Progressivo:** Ao abrir um novo cadastro (`showDetails === false`), exibe **apenas as opções de busca**:
    1. **Usar câmera** (card discreto com ícone SVG realista de câmera/smartphone lendo código de barras + subtítulo *"Aponte para o código de barras na contracapa"*).
    2. **Tirar Foto da Capa** (via `CoverIsbnScannerButton` aceitando `children` com ícone SVG realista de livro capa dura + subtítulo *"Fotografe a capa do livro para buscar os dados"*).
    3. Campo **Código de Barras do Livro** com botão **Preencher**, link **Gerar código interno** e opção discreta **Não encontrou o ISBN? Preencher manualmente**.
  - **Rodapé Fixo Limpo:** Contém **apenas o botão Cancelar** centralizado.
- **Etapa de Resultado (`showDetails === true`):**
  - Revelada apenas após busca de ISBN, foto da capa, edição ou preenchimento manual.
  - Exibe a capa real do livro (`coverUrl`) ou placeholder com `spineColor` (**nunca** usar `scan-me.jpeg` aqui).
  - Contém todos os campos de cadastro, seleção de estante/prateleira/posição, campo **Exemplares** (1–50) e o botão **Adicionar à estante** junto aos dados do livro.
- **Regra mobile obrigatória:** Corpo com `overflow-x-hidden`, linha do ISBN com `flex-col sm:flex-row` e input com `min-w-0`.

### 6.5 `CameraCaptureModal.tsx` e `ImageCropModal.tsx`
- **`CameraCaptureModal`:** Usa `getUserMedia` com alternância entre câmera traseira (`environment`) e frontal (`user`), botão "Capturar foto" e fallback para escolher arquivo da galeria.
- **`ImageCropModal`:** Recorte por arraste direto (Pointer Events, funciona com dedo e mouse) nas 4 bordas (`top`, `right`, `bottom`, `left`), com limite mínimo de `10%`, botão "Restaurar" e exportação em `canvas.toDataURL('image/jpeg', 0.9)`.

### 6.6 `CoverIsbnScannerButton.tsx`
- **Suporte a `children`:** Permite renderizar o layout customizado do botão **Tirar Foto da Capa** (ícone realista + título + subtítulo) vindo do `BookFormModal.tsx`.
- **Fluxo em 4 passos:**
  1. Abre diretamente o **`CameraCaptureModal`** em tela cheia para fotografar a capa/contracapa.
  2. Abre o `ImageCropModal` para isolar o ISBN ou título.
  3. Executa OCR via `searchBookByCoverImage` (`tesseract.js`) com modal de barra de progresso.
  4. Se houver 1 resultado exato por ISBN, preenche direto; se houver múltiplos, exibe lista para seleção (com botão **Tirar outra foto** reabrindo o `CameraCaptureModal`).

### 6.7 `LoansView.tsx` e `LendModal.tsx`
- **KPIs:** Emprestados agora, Atrasados, Vencem em até 3d, Devolvidos.
- **Abas:** `Ativos` e `Histórico`.
- **Ações:** `+7 dias` (prorrogar prazo) e `Registrar devolução`.
- **`LendModal`:** Seleção de livro (se aberto globalmente), nome, contato, data de saída, previsão de devolução, botões rápidos de prazo (`+7d`, `+15d`, `+30d`, `+60d`) e observações.

### 6.8 `LabelsView.tsx` (Gerador de Etiquetas A4)
- **3 Modelos:**
  1. `completa`: Capa/interna com localização, título, autor, código de barras e QR Code.
  2. `lombada`: Compacta com estante, prateleira, posição e código Cutter do autor.
  3. `prateleira`: Placas grandes de identificação de setor/prateleira com QR Code.
- **Opções:** Filtrar por estante, ativar/desativar código de barras, QR Code, cor da estante, guias de corte, e slider para **pular espaços já usados na folha adesiva (`0..12`)**.
- **Impressão:** Botão aciona `window.print()`; classes `.no-print` ocultam controles e `.print-sheet` / `.label-card-print` formatam a folha A4.

### 6.9 `InstallAppButton.tsx`
- Escuta `beforeinstallprompt` e `appinstalled`.
- Oculta automaticamente quando em modo `standalone`.
- Exibe dica específica para iOS/Safari (*Compartilhar → Adicionar à Tela de Início*).

---

## 7. Checklist Obrigatório de Responsividade Mobile e Deploy
1. Container do modal: `w-full max-w-* max-h-[92vh] flex flex-col overflow-hidden` (ou `fixed inset-0` nos fluxos tela cheia).
2. Corpo rolável: `overflow-y-auto overflow-x-hidden flex-1`.
3. Toda linha `flex` que contenha `<input className="flex-1">` deve ter **`min-w-0`** no input e usar `flex-col sm:flex-row` quando houver botão ao lado.
4. Paletas de botões/cores e chips de filtro devem usar `flex-wrap` ou `overflow-x-auto`.
5. Caminhos de imagens em `public/` devem usar `${import.meta.env.BASE_URL || './'}nome-do-arquivo.ext` para compatibilidade com subdiretórios (ex: GitHub Pages).
6. Confirmar que `tesseract.js` está listado nas dependências do `package.json` e `package-lock.json` antes do deploy no GitHub Pages.