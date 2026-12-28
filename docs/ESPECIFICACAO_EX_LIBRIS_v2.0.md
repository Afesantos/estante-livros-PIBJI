# Especificação Técnica — Ex Libris (v2.0)

**Data:** 2026-12-27  
**Status:** Versão planejada (antes da implementação em código)  
**Escopo:** Evolução multiusuário com autenticação Google (escopo mínimo), estantes compartilhadas em nuvem, modo visitante e resumo de estantes compartilhadas na tela principal.

---

## 1. Resumo das Mudanças em Relação à v1.x

* **Cadastro e login via Google** com captura restrita a **nome**, **e-mail** e **telefone**.
* **Modo visitante (sem login)** com acesso somente leitura às estantes compartilhadas.
* **Múltiplas estantes por usuário** com controle de propriedade (`ownerId`) e visibilidade (`isShared`).
* **Imutabilidade de estantes alheias:** outros usuários e visitantes podem visualizar estantes e livros compartilhados, mas **não** podem editar, excluir ou alterar estantes/livros de terceiros.
* **Persistência em nuvem** como fonte única de verdade para que todos enxerguem o catálogo compartilhado.
* **Tela principal:** exibição dos **nomes das estantes compartilhadas** e do **total** delas.

---

## 2. Autenticação e Perfil de Usuário

### 2.1 Login com Conta Google
* Fluxo via provedor Google (ex.: Firebase Authentication / OAuth 2.0).
* Dados capturados e persistidos no perfil:
  * `displayName` (Nome do usuário)
  * `email` (E-mail)
  * `phone` (Telefone — coletado/confirmado no primeiro acesso ou onboarding, já que o Google nem sempre devolve telefone por padrão)
* Outros dados sensíveis ou extras não devem ser exigidos no cadastro.

### 2.2 Modo Visitante (Sem Login)
* O usuário pode entrar no aplicativo sem autenticar-se.
* Recebe apenas leitura (`read-only`) sobre estantes com `isShared === true` e respectivos livros.
* Ações de criar estante, editar, excluir, registrar livro ou alterar compartilhamento exibem CTA para entrar com Google.

---

## 3. Modelo de Dados (Nuvem)

### 3.1 `users/{uid}`
* `uid`: string (ID do provedor)
* `name`: string (obrigatório)
* `email`: string (obrigatório)
* `phone`: string (obrigatório após onboarding)
* `createdAt`: timestamp
* `updatedAt`: timestamp

### 3.2 `shelves/{shelfId}`
* `id`: string
* `ownerId`: string (`users.uid` do dono)
* `ownerName`: string (para exibição discreta de autoria, se desejado)
* `name`: string
* `code`: string
* `levels`: number
* `shelfLabels`: `Record<number, string>` (opcional)
* `isShared`: boolean (padrão `false` ou explícito na criação)
* `createdAt`: timestamp
* `updatedAt`: timestamp

### 3.3 `books/{bookId}`
* `id`: string
* `ownerId`: string (deve corresponder ao dono da estante)
* `shelfId`: string
* `isShared`: boolean (derivado/sincronizado com `shelves/{shelfId}.isShared` para consultas seguras)
* Demais campos existentes do livro (`title`, `author`, `isbn`, `coverUrl`, `spineColor`, `readStatus`, `rating`, `shelfLevel`, `position`, etc.).

---

## 4. Regras de Permissão e Segurança

* **Leitura:**
  * Usuário autenticado: pode ler suas próprias estantes/livros + estantes/livros onde `isShared == true`.
  * Visitante não autenticado: pode ler apenas estantes/livros onde `isShared == true`.
* **Escrita (criar, atualizar, excluir):**
  * Exige autenticação válida.
  * Em `shelves`: apenas `resource.data.ownerId == request.auth.uid` (e na criação, `request.resource.data.ownerId == request.auth.uid`).
  * Em `books`: apenas o dono da estante (`ownerId == request.auth.uid`).

---

## 5. Experiência de Interface (UI/UX)

### 5.1 Tela Principal
* Exibir bloco/faixa de **Estantes compartilhadas**:
  * **Total** de estantes compartilhadas (ex.: `3 estantes compartilhadas`).
  * **Lista/chips com os nomes** das estantes compartilhadas (ao clicar, pode filtrar ou abrir a estante em modo leitura quando não for do usuário).
* Indicador de sessão no topo: nome/e-mail quando logado, ou badge **Visitante** com botão **Entrar com Google**.

### 5.2 Cadastro e Gestão de Estantes
* Permitir criar múltiplas estantes por usuário.
* Toggle explícito **Compartilhar esta estante com outros usuários**.
* Em estantes de terceiros, ocultar ou desabilitar ações destrutivas/de edição.

### 5.3 Fluxo de Cadastro de Livros (Preservado)
* Mantém a arquitetura modular (`BookFormModal`, `CameraCaptureModal`, `ImageCropModal`, `BarcodeScannerModal`, `CoverIsbnScannerButton`) e os ajustes visuais já validados.

---

## 6. Plano de Implementação Sugerido

1. **Camada de nuvem e regras:** configurar SDK/cliente de nuvem (ex.: Firestore) + regras de segurança por `ownerId` e `isShared`.
2. **Auth & Onboarding:** implementar login Google + modal/etapa para confirmar `phone` (com `name` e `email` pré-preenchidos).
3. **Migração do estado local:** sincronizar `shelves` e `books` com listeners em tempo real e fallback de leitura pública para visitantes.
4. **Tela principal e permissões de UI:** adicionar contador + nomes das estantes compartilhadas e bloquear edição em itens de outros donos.
5. **Versionamento:** atualizar `package.json` / exibir versão na tela de Configurações.

---

## 7. Atualizações Implementadas (v34 – v50)

### 7.1 Interface e Experiência de Uso (UX)
* **Rolagem automática ao topo:** após carregar ou exibir dados alcançados na tela de detalhes/formulário, a visualização rola automaticamente para o topo.
* **Corte obrigatório de capa (`ImageCropModal`):** ao fotografar a capa de um livro, o usuário passa pela etapa de recorte obrigatório antes de salvar.
* **Visualização de capa em tela cheia (`BookDetailDrawer`):** toque na capa para expandir em tela cheia, com botão **Fechar** dedicado.
* **Remoção de URL/busca online em `BookDetailDrawer`:** simplificação da tela de detalhes removendo campos de URL externa e busca online.
* **Botão `Fechar` no rodapé (`BookDetailDrawer` — v39):** adicionado botão **Fechar** ao lado de **Editar livro** no rodapé da tela de detalhes.
* **Cards de resumo clicáveis (`CatalogView` — v49):** os quatro cards superiores (**Total no acervo**, **Livros lidos**, **Não lidos / Fila** e **Emprestados**) agora funcionam como botões de filtro interativos:
  * **Total no acervo** → `todos`
  * **Livros lidos** → `lido`
  * **Não lidos / Fila** → `fila` (`nao_lido` + `lendo`)
  * **Emprestados** → `emprestado`
* **Marca no cabeçalho (`App.tsx` — v46):** o ícone ao lado do texto **Ex Libris** na tela principal passou a usar `public/logo_app.png`.

### 7.2 Capas e Metadados (ISBN)
* **Fallback em cadeia para capas (`isbnLookup.ts` / `BookFormModal.tsx` — v35):** busca secundária combinando Google Books, Open Library e placeholders locais quando a capa principal não é encontrada.

### 7.3 Tela de Configuração (`SettingsModal.tsx` — v44 / v45 / v50)
* **Camada (`z-index`) corrigida (`z-[90]`):** evita conflito de sobreposição com outros drawers/modais e garante abertura limpa (fechando o menu lateral/overflow ao abrir).
* **Alinhamento à v2.0:** seções de **Conta e Acesso** (status conectado Google ou modo visitante, nome, e-mail e telefone), **Resumo da Biblioteca** (incluindo contador de estantes compartilhadas), **Versão do Ex Libris** e **Zona de perigo** (limpeza de dados com confirmação em duas etapas).
* **Instalação sempre visível (v50):** o card **Instalar aplicativo** permanece sempre visível na tela de Configuração — exibindo o botão **Instalar** quando não instalado, ou o selo **Instalado** + botão **Ver aviso** quando já instalado.

### 7.4 PWA e Instalação em Dispositivos Móveis (v40 – v48)
* **Manifesto e Service Worker (`v47` / `v48`):**
  * `public/manifest.webmanifest` com `display: "standalone"`, `start_url: "./"`, `scope: "./"`, cores `#F6F2EA` / `#24473A` e ícones `192×192` (`any`) e `512×512` (`maskable`) apontando para `./logo_app.png`.
  * `public/sw.js` com cache mínimo e handler `fetch` para atender aos critérios de instalabilidade móvel.
  * `index.html` atualizado com `theme-color`, meta tags iOS/Android, `favicon`, `apple-touch-icon` e `<link rel="manifest" href="./manifest.webmanifest" />`.
* **Captura global de `beforeinstallprompt` (`src/utils/pwaInstall.ts` — v48):** inicializada em `src/main.tsx` antes da montagem do React para evitar perda do evento no Android/Chrome.
* **Aviso temporário (`src/components/InstallAppBanner.tsx` — v40 / v41 / v42 / v44 / v48):**
  * Desce sobre a tela principal (`z-[100]`) após `8000 ms` (com animações `slideDown` e `fadeIn` em `src/index.css`).
  * Botão **Instalar** sempre presente, com fallback interativo de instruções para Android/Chrome e iOS/Safari quando o prompt nativo não estiver disponível.
  * Opção **Não mostrar novamente esta tela** persistida em `localStorage`.
  * Não abre automaticamente se o app já estiver instalado (`standalone` / `appinstalled`).
