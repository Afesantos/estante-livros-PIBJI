# Roteiro de QA Final — Ex Libris

## 1. Autenticação e Permissões
- [ ] Entrar com a conta Admin (`afesantos@hotmail.com`) e confirmar toast e selo **Usuário Administrador** na Configuração.
- [ ] Entrar como Visitante Anônimo e confirmar que apenas estantes compartilhadas / demonstração aparecem e que criar/editar/excluir é bloqueado.

## 2. Estantes
- [ ] Criar a primeira estante real e confirmar que a **Estante de Demonstração** desaparece para o usuário autenticado.
- [ ] Excluir uma estante e recarregar a página: confirmar que ela não reaparece (tombstone `ex-libris:deleted-shelves:v1`).
- [ ] Testar quantidade de prateleiras inválida (`0`, `-2`, `3.8`, `99`): confirmar normalização entre `1` e `20`.

## 3. Livros e ISBN
- [ ] Tentar salvar com todos os campos em branco: confirmar bloqueio.
- [ ] Tentar salvar com título `Livro ISBN ...` ou autor `Autor não informado`: confirmar bloqueio.
- [ ] Buscar ISBN brasileiro `978-6556893464` (BrasilAPI + fallback ISBN-10).
- [ ] Usar o botão `Buscar na Amazon` quando uma base não retornar metadados.

## 4. Limpeza Total (Admin)
- [ ] Executar **Limpar todos os dados** na Configuração.
- [ ] Confirmar que livros, estantes, empréstimos, metadados locais e cache são zerados e a tela de Configuração mostra `Nenhuma estante cadastrada.`.

## 5. Modo 100% Online e PWA
- [ ] Desativar a rede (`Offline` no DevTools) e tentar salvar/excluir livro, estante ou empréstimo: confirmar bloqueio pelo `ensureOnline`.
- [ ] Abrir no iPhone (Safari) e confirmar exibição do passo a passo no `InstallAppBanner` (Compartilhar → Adicionar à Tela de Início).
