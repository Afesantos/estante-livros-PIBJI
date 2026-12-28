# Especificação Ex Libris v2.0

Documento vivo de arquitetura, fluxos e requisitos de UI/UX do aplicativo **Ex Libris — Biblioteca Pessoal**.

## 1. Visão Geral e Arquitetura

* **Stack:** React + TypeScript + Vite + Tailwind CSS.
* **Persistência local:** `localStorage` / SQLite (`sql.js`) com exportação e importação em JSON e `.sqlite`.
* **Leitura de código de barras:**
  * Câmera do dispositivo via `BarcodeScannerModal` (`BarcodeDetector` API).
  * Leitor de mão USB (HID) via hook `useUsbScanner`.
  * Busca por foto da capa/contracapa com OCR via `CoverIsbnScannerButton` (`Tesseract.js`).

## 2. Fluxo de Consulta de ISBN (`src/services/isbnLookup.ts`)

Para evitar travamentos da interface e maximizar a taxa de retorno de metadados (título, autor, editora, ano, páginas, sinopse e capa):

1. **Controle de tempo (`fetchWithTimeout`):**
   * `AbortController` com timeout de **4,2 s** para consultas principais (ajustado após a redução para 2,8 s ter causado abortos em redes móveis) e timeouts curtos (`3,0 s`) para resolvers auxiliares.
2. **Consulta em paralelo por etapas (`Promise.allSettled`):**
   * **Etapa 1 (Principal):** BrasilAPI (`/api/isbn/v1/{isbn}`), Google Books API e Open Library API para o ISBN principal.
   * **Etapa 2 (Fallbacks):** Google Books (busca livre), Open Library (`/search.json`) e Mercado Livre (`MLB`), incluindo conversão ISBN-10 quando aplicável, executados apenas se faltar título, autor ou capa.
   * **Etapa 3 (Inferência de autor, capa e fallback local):**
     * Se o título for encontrado sem autor, realiza busca complementar por título (`intitle:`).
     * **Etapa 3b (v35):** se o livro vier sem `coverUrl`, faz consulta secundária no Google Books usando `intitle:` + primeiro autor para resgatar miniatura de outra edição compatível.
     * `KNOWN_ISBN_FALLBACKS` é aplicado apenas quando nenhuma fonte retornar título completo.
3. **Normalização de Autores e Capas:**
   * `cleanAuthorText` e deduplicação em `extractAuthors` (incluindo objetos aninhados `{ author: { name } }`).
   * `mergeLookupResult` preserva autor, capa e demais metadados já encontrados quando fontes secundárias retornam campos vazios.
   * `normalizeCoverUrl` força HTTPS, remove borda do Google Books (`edge=curl`), prioriza `info.cover?.large` na Open Library e usa fallback direto (`https://covers.openlibrary.org/b/isbn/{isbn}-L.jpg`) se nenhuma API retornar imagem.

## 3. Fluxo de Scanner e Cadastro de Livros

### 3.1 `BarcodeScannerModal.tsx` e integração com `App.tsx`

* **Início imediato:** câmera traseira (`facingMode: 'environment'`) com suporte a lanterna (`torch`) quando disponível.
* **Tela de espera (`Consultando ISBN...`):**
  * Fundo cinza (`#4A4E52` / card `#3A3D40`), imagem `/scan-me.jpeg` com opacidade reduzida (`opacity-20`) e ocultação automática via `onError` caso ausente.
  * Código ISBN ampliado e em destaque (`text-xl sm:text-2xl font-bold tracking-wider`).
  * Ação manual **Abrir cadastro agora** para transição imediata quando desejado.
* **Contrato de props alinhado (v33):** `BarcodeScannerModal` recebe `existingBooks`, `shelves`, `onSelectLookupResult`, `onAddCopyOfExisting`, `onRegisterManualIsbn` e `onLocateExistingBook` do `App.tsx`, verificando duplicidade, executando `lookupBookByIsbn(cleaned)` e abrindo o `BookFormModal` automaticamente ao concluir (ou em caso de falha/timeout).

### 3.2 `BookFormModal.tsx`

* **Abertura obrigatória e rolagem ao topo (v34):**
  * `setShowDetails(true)` é acionado tanto em sucesso quanto em falha, resultado vazio ou timeout de **8 s**.
  * Sempre que a tela abre para exibir os dados alcançados (`fetching` concluído / `prefillLookup`), executa rolagem reforçada para o topo (`mainScrollRef.current.scrollTop = 0`, `window.scrollTo({ top: 0 })`, `requestAnimationFrame` + timers curtos de `60 ms` e `180 ms`).
* **Feedback visual condicional (fundo do `<main>`):**
  * **Sucesso (`fetchMsg.type === 'ok'`):** fundo verde meio opaco (`bg-[#D7EFE0]/80`).
  * **Sem retorno / erro / timeout (`fetchMsg.type === 'err'`):** fundo vermelho meio opaco (`bg-[#FADBD8]/80`) acompanhado de banner explicativo orientando o preenchimento manual.
  * Transição suave com `transition-colors duration-300`.
* **Fallback automático e captura de capa (v35):**
  * `handleCoverImageError()` na prévia do resumo e do formulário tenta em sequência: `covers.openlibrary.org/b/isbn/{isbn13}-L.jpg` → `isbn10` → placeholder limpo **Sem capa**.
  * Atalho direto **Foto / Capa** logo abaixo da miniatura no resumo para capturar ou substituir a imagem na hora (com corte via `ImageCropModal`).
* **Acessibilidade no campo ISBN / Código interno:**
  * Campo vazio mantém `text-sm font-normal`.
  * Ao começar a digitar (`isbn.trim().length > 0`), escala para **1,5×** (`text-[21px]`), **negrito** (`font-bold`) e `leading-tight`.
* **Identidade visual dos cards iniciais:** fundo bege claro (`#FAF6EE`), borda `#E2D9C9` e ícones ilustrativos para captura de código de barras, foto da capa e preenchimento manual.
* **Overlay de carregamento:** utiliza o tema escuro (`#0D100E`) com `./scan-me.jpeg` durante `fetching && showDetails`.

## 4. Tela de Detalhes do Livro (`src/components/BookDetailDrawer.tsx`)

* **Corte obrigatório de capa (v36):** ao tirar foto ou selecionar imagem da galeria para trocar a capa, o `ImageCropModal` (**"Cortar foto da capa"**) sempre é exibido antes de salvar via `onUpdateBook`.
* **Simplificação do painel `Trocar foto da capa` (v37–v38):**
  * Removido o campo para colar URL externa da imagem da capa e o botão **Aplicar**.
  * Removido o link **Buscar capa/dados online** e a função `handleSearchCorrectData` (assim como o import de `searchBooksByQuery`).
  * Adicionado o botão **Ampliar foto em tela cheia** (quando `book.coverUrl` existe), abrindo overlay escuro com a capa centralizada e apenas o botão **Fechar** no canto superior direito.
  * Mantidas as ações **Tirar foto**, **Galeria / Arquivo** e **Remover foto**.
* **Rodapé com fechamento rápido (v39):** adicionado o botão **Fechar** no rodapé, ao lado de **Editar livro**, acionando `onClose` sem necessidade de rolar até o topo.

## 5. Tela de Estante Visual (`src/components/BookshelfMapView.tsx`)

* **Exibição progressiva de prateleiras:**
  * Por padrão, exibe apenas a 1ª prateleira (`levels.slice(0, 1)`) de cada estante.
  * Botão **`+` / `−`** ao lado de **+ Nova estante** (quando `shelf.levels > 1`) para expandir ou recolher as demais prateleiras sob demanda.
* **Ações do cabeçalho da estante:**
  * Botões de ordenação (**A–Z** e **Autor**).
  * Ícone de lixeira (`Trash2`) em vermelho **no lugar do antigo botão Etiquetas**, acionando `onDeleteShelf(shelf.id)` para solicitar a exclusão da estante.
  * Edição rápida (ícone de lápis) e criação de nova estante (**+ Nova estante**).

## 6. Responsividade Mobile (`src/App.tsx`)

* **Cabeçalho principal no celular (`< sm`):**
  * Os botões de ação (**Escanear ISBN**, **+ Novo livro** e **Configuração**) utilizam largura dobrada (`px-4 py-2` em vez de `p-2`) para facilitar o toque em telas menores, mantendo os espaçamentos `sm:` e `lg:` no desktop.

## 7. Histórico Recente de Versões

| Versão | Principais alterações |
| :--- | :--- |
| **v18** | `fetchWithTimeout` (`AbortController`) e consultas em paralelo por etapas em `isbnLookup.ts`. |
| **v19–v20** | Aviso claro sem retorno da internet, abertura obrigatória do `BookFormModal` e aumento inicial da fonte do ISBN em negrito. |
| **v21** | Fundo verde meio opaco (sucesso) e vermelho meio opaco (falha/erro) no formulário. |
| **v22** | Correção da integração `BarcodeScannerModal` → `App.tsx` (`onDetected={handleCameraIsbnDetected}`). |
| **v23** | Normalização e deduplicação de autores em `isbnLookup.ts` e aplicação garantida em `BookFormModal.tsx`. |
| **v24** | Normalização HTTPS de capas, fallback Open Library por ISBN e `onError` na pré-visualização. |
| **v25** | Tema escuro (`#0D100E`) com `./scan-me.jpeg` na tela **Consultando ISBN...**. |
| **v26** | Fonte do campo ISBN **1,5× maior** (`text-[21px]`) e **negrito** após começar a digitar. |
| **v27** | Botão **`+` / `−`** para expandir/recolher prateleiras em `BookshelfMapView.tsx`. |
| **v28** | Substituição do botão **Etiquetas** pela lixeira (`Trash2`) para exclusão da estante. |
| **v29** | Botões do cabeçalho mobile com o dobro da largura horizontal (`px-4 py-2`). |
| **v30–v31** | Otimização da sequência de busca, fundo cinza com opacidade na imagem, ISBN ampliado e saída segura da espera. |
| **v32–v33** | Timeout reajustado para `4,2 s`, fallback local condicionado e alinhamento do contrato de props do scanner para consulta e abertura automática do cadastro. |
| **v34** | Rolagem reforçada para o topo ao abrir `BookFormModal` após a busca de dados. |
| **v35** | Busca secundária de capa por título + autor, cadeia de fallback `onError` no `<img>` e atalho direto **Foto / Capa** no resumo. |
| **v36** | Integração do `ImageCropModal` em `BookDetailDrawer.tsx` para permitir corte em toda foto de capa capturada ou selecionada. |
| **v37** | Remoção do campo de URL externa e adição da visualização da capa em tela cheia (apenas com botão **Fechar**). |
| **v38** | Remoção do link **Buscar capa/dados online** e da função `handleSearchCorrectData` em `BookDetailDrawer.tsx`. |
| **v39** | Botão **Fechar** adicionado ao rodapé de `BookDetailDrawer.tsx` ao lado de **Editar livro**. |