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
