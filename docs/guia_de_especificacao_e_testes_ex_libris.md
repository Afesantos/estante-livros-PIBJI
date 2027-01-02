# Guia de Especificação e Testes — Ex Libris

**Última atualização:** Janeiro de 2027  
**Aplicação:** Ex Libris — Sistema de Gestão de Biblioteca Pessoal (PWA)  
**Repositório / Hospedagem:** GitHub Pages (`estante-livros-PIBJI`) + Firebase (Auth & Firestore)

---

## 1. Arquitetura e Persistência de Dados

A aplicação utiliza uma arquitetura híbrida **Cloud-First com Cache Offline** para garantir sincronização entre dispositivos (PC e Android) e fluidez na interface.

### 1.1. Camada Local (`src/services/storage.ts`)
* **Engine Principal Local:** SQLite em memória (`sql.js`) persistido em **IndexedDB**.
* **Espelho Legado:** `localStorage` com proteção de tamanho máximo (`LOCALSTORAGE_MAX_CHARS = 2.000.000`). Caso o JSON ultrapasse esse limite (ex.: muitas capas em Base64), a chave é removida para evitar `QuotaExceededError` e travamentos no Android.
* **Desempenho (Debounce):** `saveLibraryData(data)` aplica *debounce* de **450 ms** e fila assíncrona (`flushSqliteSave`) para evitar bloqueio da thread principal na exportação do SQLite.
* **Controle de Seed:** A flag `ex_libris_initialized_v1` impede o repovoamento automático de dados de demonstração após a limpeza de cache ou inicialização. Quando não há dados salvos, o app inicia com um acervo vazio (`books: []`, `shelves: []`, `loans: []`).

### 1.2. Camada em Nuvem (`src/services/firestoreLibrary.ts`)
* **Autenticação:** Firebase Auth (`src/services/firebaseAuth.ts`) com persistência local (`browserLocalPersistence`) e fallback para sessão.
* **Sincronização do Acervo:**
  * Leitura inicial: `fetchUserLibraryFromFirestore(uid)` carrega o estado completo de `users/{uid}/library/state` ao autenticar.
  * Gravação automática: `syncUserLibraryToFirestore(uid, data, ownerMeta)` envia alterações (`shelves`, `books`, `loans`) com *debounce* de **900 ms** para usuários autenticados (não anônimos).
* **Propriedade de Estantes e Livros:** Mantém funções de consulta e transferência de propriedade (`fetchShelfOwnersFromFirestore` e `transferShelfOwnershipInFirestore`) nas coleções `shelves` e `books`.

### 1.3. Regras Recomendadas do Firestore
```text
rules_version = '2';
service cloud.firestore {
  match /databases/{database}/documents {
    match /users/{userId}/library/{docId} {
      allow read, write: if request.auth != null && request.auth.uid == userId;
    }
    match /shelves/{shelfId} {
      allow read, write: if request.auth != null;
    }
    match /books/{bookId} {
      allow read, write: if request.auth != null;
    }
  }
}
```

---

## 2. Especificações Funcionais Implementadas

### 2.1. Autenticação e Sessão (`AuthModal.tsx` & `App.tsx`)
* **Persistência ao recarregar:** O uso da referência `explicitLogoutRef` diferencia um logout intencional (clique em **Sair**) de recarregamentos de página (`F5` / *pull-to-refresh*). Atualizar a tela principal mantém o usuário conectado.
* **Limpeza no Logout:** Ao sair, a chave `ex-libris:remember-email:v1` é removida do `localStorage`, os campos são zerados e `autoComplete="off"` / `"new-password"` são aplicados para bloquear o preenchimento automático indevido de credenciais salvas no navegador.

### 2.2. Gestão de Estantes (`MyShelvesShelfView.tsx` & `App.tsx`)
* **Edição via Modal:** O ícone de **lápis** abre o modal completo **Editar Estante**, permitindo alterar *Nome*, *Cômodo/Local*, *Código* e *Número de prateleiras (1–20)*.
* **Validação de Prateleiras:** Não é permitido reduzir o número de prateleiras abaixo da maior prateleira que já contenha livros cadastrados.
* **Exclusão Restrita:** O ícone de **lixeira** só permite excluir estantes vazias (`0` livros). Estantes com livros exibem o botão desabilitado e validam novamente no handler antes da remoção.

### 2.3. Catálogo (`CatalogView.tsx`)
* **Exibição de Proprietário:** O nome do proprietário do livro é exibido nas visualizações em **Capas (Grid)**, **Lista** e **Tabela** (nova coluna `Proprietário`).
* **Busca Textual:** O nome do proprietário foi incluído no índice de pesquisa (`haystack`) do catálogo.

---

## 3. Roteiro de Testes e Validação

### CT-01: Sincronização Multi-dispositivo (PC ↔ Android)
1. Faça login com a mesma conta no computador e no celular.
2. No PC, cadastre uma nova estante ou livro e aguarde ~1 segundo (debounce do Firestore).
3. Recarregue a página no Android.
* **Resultado esperado:** O registro criado no PC aparece automaticamente no Android.

### CT-02: Persistência de Sessão no Reload
1. Com o usuário logado, pressione `F5` (PC) ou puxe para atualizar (Android).
* **Resultado esperado:** A aplicação mantém o usuário logado e não abre o modal de login.

### CT-03: Logout e Limpeza do E-mail
1. Clique em **Sair** na aplicação.
2. Abra novamente o modal de login.
* **Resultado esperado:** A sessão é encerrada e o campo **E-mail ou Usuário** inicia completamente vazio, sem resgatar o último e-mail ou contas antigas.

### CT-04: Salvamento sem Travamento no Android
1. No Android, cadastre ou edite um livro adicionando uma foto de capa.
2. Toque em **Salvar**.
* **Resultado esperado:** O modal fecha imediatamente e o toast de confirmação é exibido sem congelar a interface (sem `QuotaExceededError` no console).

### CT-05: Edição e Exclusão de Estantes
1. Acesse **Estantes → Minhas Estantes**.
2. Clique no **lápis** de uma estante e altere nome, cômodo, código e prateleiras. Tente reduzir as prateleiras abaixo de uma posição ocupada.
3. Clique na **lixeira** de uma estante com livros e depois em uma estante vazia.
* **Resultado esperado:** O modal salva alterações válidas e bloqueia reduções inválidas de prateleiras. Apenas estantes vazias podem ser excluídas.

### CT-06: Proprietário no Catálogo
1. Acesse o **Catálogo** e alterne entre **Capas**, **Lista** e **Tabela**.
2. Pesquise pelo nome do proprietário na barra de busca.
* **Resultado esperado:** O proprietário é exibido corretamente nos três modos e a busca filtra os livros correspondentes.

### CT-07: Ausência de Seed Automático
1. Limpe os dados locais ou inicialize em aba anônima sem conta na nuvem.
* **Resultado esperado:** A aplicação inicia com o acervo vazio, sem repovoar estantes de demonstração automaticamente.

---

## 4. Comandos Úteis (Deploy e Manutenção)

Executar no **PowerShell** na raiz do projeto:

```powershell
# Limpar eventuais pastas residuais duplicadas
if (Test-Path .\src\src) { Remove-Item .\src\src -Recurse -Force }
if (Test-Path .\src\firestore.rules) { Remove-Item .\src\firestore.rules -Force }

# Validar build local
npm run build

# Publicar alterações no GitHub
git status -sb
git add .
git commit -m "docs: atualizar especificacoes e testes com sync do Firestore"
git pull --rebase origin main
git push origin main
```