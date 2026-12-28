# Ex Libris --- Limitações e Pontos de Melhoria

**Projeto:** Ex Libris --- Minha Biblioteca Pessoal\
**Repositório:** https://github.com/Afesantos/estante-livros-PIBJI\
**Aplicação:** https://afesantos.github.io/estante-livros-PIBJI/\
**Data do levantamento:** 26/12/2026

## 1. Objetivo deste documento

Este documento reúne limitações identificadas na análise do código-fonte
do Ex Libris e melhorias recomendadas para sua evolução.

O levantamento considera os componentes e serviços examinados, incluindo
catálogo, cadastro de livros, consulta de ISBN, estantes, empréstimos,
etiquetas e armazenamento local.

> **Nota sobre o escopo:** esta é uma análise estática do código
> consultado. Não representa uma auditoria completa, teste de carga,
> teste de segurança ou validação de todos os fluxos na aplicação
> publicada. Os itens devem ser confirmados por testes funcionais antes
> de serem tratados como defeitos definitivos.

## 2. Limitações identificadas

### 2.1. Armazenamento local e ausência de sincronização

A aplicação utiliza SQLite por meio de `sql.js`, com persistência no
IndexedDB e espelhamento no `localStorage`.

Limitações e consequências:

-   Os dados ficam associados ao navegador e ao dispositivo em que foram
    cadastrados.
-   Não há sincronização automática entre celular, tablet e computador.
-   Acessar a aplicação em outro dispositivo não disponibiliza
    automaticamente o mesmo acervo.
-   Limpar os dados do navegador, perder o dispositivo ou ocorrer
    corrupção do armazenamento pode comprometer os dados se não existir
    backup atualizado.
-   O modelo atual não oferece uma base central compartilhada por vários
    bibliotecários.

**Melhorias recomendadas:**

-   Implementar uma API e um banco de dados centralizado.
-   Criar sincronização entre dispositivos.
-   Definir uma estratégia de funcionamento offline e resolução de
    conflitos.
-   Manter exportação local como recurso complementar de segurança.
-   Exibir a data e o resultado do último backup.

### 2.2. Autenticação, usuários e permissões

Na estrutura analisada não foi identificada uma camada de autenticação e
autorização para diferentes usuários.

Consequências para uma biblioteca compartilhada:

-   Não há identificação individual de quem realizou cada operação.
-   Não é possível separar claramente as responsabilidades de
    administrador, bibliotecário e leitor.
-   Não há controle de acesso por função.
-   Não existe rastreabilidade adequada das alterações administrativas.

**Melhorias recomendadas:**

-   Implementar autenticação segura.
-   Criar perfis e permissões, por exemplo: administrador, bibliotecário
    e leitor.
-   Registrar autor, data e tipo das operações importantes.
-   Permitir desativar usuários sem apagar o histórico associado a eles.
-   Proteger operações sensíveis, como exclusão, importação e
    restauração.

### 2.3. Backup e restauração

O serviço de armazenamento oferece exportação JSON e SQLite e importação
de JSON. Na interface examinada, não foi identificada uma opção
equivalente para importar/restaurar diretamente um arquivo SQLite.

Pontos de atenção:

-   A restauração de um backup SQLite não está disponível diretamente
    pela interface observada.
-   O usuário precisa lembrar de gerar backups manualmente.
-   Não foi identificada uma rotina de backup automático.
-   A importação de arquivos precisa ser validada para evitar dados
    inconsistentes ou incompatíveis.

**Melhorias recomendadas:**

-   Implementar restauração de backup SQLite, se esse formato continuar
    sendo oferecido para exportação.
-   Criar backup automático periódico, quando houver suporte de
    armazenamento adequado.
-   Validar versão, estrutura e integridade dos arquivos antes da
    importação.
-   Apresentar uma prévia dos dados que serão importados.
-   Solicitar confirmação antes de substituir o acervo atual.
-   Oferecer cópia de segurança anterior à restauração.
-   Documentar o procedimento de recuperação.

### 2.4. Histórico de empréstimos e exclusão de livros

Na lógica examinada, a exclusão de um livro também remove os registros
de empréstimos associados a ele.

Isso pode eliminar informações históricas relevantes, como quem retirou
determinada obra e quando ocorreu a devolução.

**Melhorias recomendadas:**

-   Evitar a exclusão física de livros que possuam histórico de
    circulação.
-   Implementar arquivamento ou exclusão lógica.
-   Preservar os registros de empréstimos mesmo quando um livro deixar
    de fazer parte do acervo ativo.
-   Criar uma tela de histórico por livro e por leitor.
-   Permitir consultar empréstimos antigos, devoluções e ocorrências.

### 2.5. Consulta automática de ISBN e qualidade bibliográfica

A aplicação consulta serviços externos, incluindo Google Books e Open
Library, para obter informações bibliográficas. A consulta automática
facilita o cadastro, mas depende da disponibilidade e da qualidade dos
dados fornecidos por terceiros.

Limitações:

-   Alguns livros podem não ser encontrados.
-   Os resultados podem apresentar dados incompletos ou divergentes.
-   Capas, sinopses, autores, editoras e datas podem estar ausentes ou
    incorretos.
-   A indisponibilidade de um serviço externo pode prejudicar a
    consulta.
-   Dados fornecidos por catálogos diferentes podem usar critérios
    distintos de classificação.

**Melhorias recomendadas:**

-   Exibir a origem de cada informação recuperada.
-   Permitir comparar e escolher entre resultados de diferentes fontes.
-   Destacar campos ausentes ou potencialmente inconsistentes.
-   Permitir correção manual antes de salvar.
-   Preservar os dados informados manualmente pelo usuário.
-   Implementar cache de consultas para reduzir chamadas repetidas.
-   Melhorar mensagens de erro e oferecer alternativa de cadastro
    manual.

### 2.6. Gestão de leitores

O sistema possui controle de empréstimos associado à identificação de
quem recebeu o livro, mas a evolução para uma biblioteca institucional
exige um cadastro próprio de leitores.

**Melhorias recomendadas:**

-   Criar cadastro individual de leitores.
-   Registrar nome, contato e situação do cadastro.
-   Gerar carteirinha com código de barras ou QR Code.
-   Consultar o histórico de empréstimos por leitor.
-   Identificar empréstimos ativos, atrasados e anteriores.
-   Permitir bloquear temporariamente novos empréstimos conforme regras
    administrativas.
-   Evitar duplicidade de leitores.

### 2.7. Reservas e notificações

Não foram identificados recursos completos de reserva de livros e
notificação de leitores.

**Melhorias recomendadas:**

-   Permitir reservar livros indisponíveis.
-   Criar fila de espera quando houver mais de uma reserva.
-   Definir prazo para retirada de uma reserva.
-   Avisar sobre a proximidade do vencimento.
-   Notificar sobre atrasos e disponibilidade de livros reservados.
-   Manter histórico das notificações enviadas.

### 2.8. Relatórios e indicadores gerenciais

O catálogo apresenta contagens e filtros úteis para consulta
operacional. Ainda há espaço para ampliar os relatórios gerenciais.

**Melhorias recomendadas:**

-   Quantidade total de títulos e exemplares.
-   Exemplares disponíveis, emprestados e em atraso.
-   Livros mais emprestados.
-   Livros sem movimentação.
-   Empréstimos por período.
-   Leitores mais ativos.
-   Evolução do acervo ao longo do tempo.
-   Exportação de relatórios em PDF e planilha.
-   Filtros por período, gênero, estante e situação.

### 2.9. Importação de acervos existentes

Não foi identificada, na interface examinada, uma ferramenta específica
de importação em massa por planilha.

**Melhorias recomendadas:**

-   Importar arquivos CSV e XLSX.
-   Disponibilizar um modelo de planilha.
-   Validar ISBN, campos obrigatórios e duplicidades.
-   Apresentar prévia antes da gravação.
-   Informar quais linhas foram importadas e quais apresentaram erros.
-   Permitir atualizar registros existentes sem duplicá-los
    indevidamente.

### 2.10. Gestão de múltiplas bibliotecas

A estrutura atual está orientada a uma biblioteca local. Para atender
diferentes unidades, igrejas ou organizações, será necessário separar os
acervos.

**Melhorias recomendadas:**

-   Criar cadastro de bibliotecas ou unidades.
-   Associar estantes, exemplares, leitores e empréstimos à respectiva
    unidade.
-   Definir permissões por unidade.
-   Permitir relatórios individuais e consolidados.
-   Evitar que usuários de uma unidade acessem dados de outra sem
    autorização.

## 3. Melhorias de usabilidade e operação

Além das funcionalidades novas, recomenda-se aprimorar os fluxos já
existentes.

### 3.1. Experiência em dispositivos móveis

-   Testar os principais fluxos em telas pequenas.
-   Facilitar a leitura de ISBN pela câmera.
-   Melhorar o posicionamento e o tamanho dos controles.
-   Evitar rolagem excessiva em formulários longos.
-   Exibir mensagens claras durante consultas e operações demoradas.
-   Garantir que a câmera seja liberada ao fechar o scanner ou sair da
    tela.

### 3.2. Acessibilidade

-   Garantir contraste adequado.
-   Permitir navegação por teclado.
-   Associar rótulos aos campos.
-   Fornecer textos acessíveis para ícones e botões.
-   Não depender exclusivamente de cores para indicar estados.
-   Testar leitores de tela.

### 3.3. Tratamento de erros

-   Padronizar mensagens de erro.
-   Diferenciar falhas de rede, câmera, armazenamento e validação.
-   Evitar que falhas silenciosas impeçam o usuário de entender o que
    ocorreu.
-   Registrar erros técnicos para diagnóstico, sem expor dados pessoais.
-   Informar quando uma operação não foi concluída.

### 3.4. Integridade dos dados

-   Validar campos obrigatórios e formatos.
-   Verificar duplicidade de ISBN e de exemplares.
-   Validar referências entre livros, estantes e empréstimos.
-   Proteger operações em caso de falha durante a gravação.
-   Criar testes para migrações e versões do banco de dados.

## 4. Priorização recomendada

A tabela abaixo sugere uma ordem de implementação. A prioridade pode
mudar conforme o uso real e o público da aplicação.

  -----------------------------------------------------------------------
  Prioridade              Melhoria                Motivo
  ----------------------- ----------------------- -----------------------
  Crítica                 Backup e restauração    Reduz risco de perda de
                          confiáveis              dados

  Alta                    Histórico preservado de Mantém a memória da
                          empréstimos             circulação

  Alta                    Autenticação e          Necessário para uso
                          permissões              compartilhado

  Alta                    Banco centralizado e    Permite vários
                          sincronização           dispositivos e
                                                  operadores

  Alta                    Cadastro de leitores    Estrutura a circulação
                                                  de obras

  Média                   Reservas e notificações Melhora o atendimento

  Média                   Relatórios gerenciais   Apoia decisões sobre o
                                                  acervo

  Média                   Importação CSV/XLSX     Facilita implantação de
                                                  acervos existentes

  Média                   Gestão de múltiplas     Permite expansão
                          unidades                

  Contínua                Acessibilidade e        Melhora a experiência
                          usabilidade             de todos

  Contínua                Testes e monitoramento  Reduz regressões e
                                                  falhas
  -----------------------------------------------------------------------

## 5. Plano de evolução sugerido

### Fase 1 --- Segurança e confiabilidade

1.  Revisar os fluxos de exportação, importação e restauração.
2.  Implementar validação de arquivos de backup.
3.  Preservar histórico de empréstimos.
4.  Criar testes automatizados para cadastro, edição, exclusão e
    circulação.
5.  Melhorar mensagens de erro e recuperação de falhas.

**Resultado esperado:** aplicação local mais confiável e com menor risco
de perda de informações.

### Fase 2 --- Biblioteca compartilhada

1.  Definir backend e banco de dados centralizado.
2.  Implementar autenticação.
3.  Criar perfis e permissões.
4.  Sincronizar os dados entre dispositivos.
5.  Criar cadastro de leitores.
6.  Registrar auditoria das operações.

**Resultado esperado:** vários operadores poderão trabalhar sobre o
mesmo acervo, com controle de acesso.

### Fase 3 --- Gestão da biblioteca

1.  Implementar reservas.
2.  Criar notificações.
3.  Ampliar relatórios.
4.  Implementar importação por planilhas.
5.  Criar gestão de múltiplas unidades, se necessário.

**Resultado esperado:** sistema preparado para administrar a rotina de
uma biblioteca institucional.

## 6. Decisões técnicas antes da implementação

Antes de iniciar a evolução, recomenda-se definir:

-   Se o sistema continuará sendo uma biblioteca pessoal ou passará a
    atender a PIBJI e outras instituições.
-   Se o funcionamento offline será obrigatório.
-   Quantos usuários poderão operar simultaneamente.
-   Quem será responsável por administrar leitores e empréstimos.
-   Qual política de backup e retenção de histórico será adotada.
-   Se haverá uma ou várias unidades de biblioteca.
-   Quais dados pessoais serão armazenados e por quanto tempo.

Se a aplicação passar a armazenar dados de leitores e contatos, será
necessário considerar os princípios e obrigações aplicáveis da LGPD,
incluindo finalidade, minimização, controle de acesso e proteção dos
dados.

## 7. Conclusão

O Ex Libris já possui uma base funcional relevante: catálogo, consulta
de ISBN, organização física por estantes e prateleiras, controle de
empréstimos, etiquetas e códigos de identificação.

O principal limite da arquitetura atual é o armazenamento local, que
restringe o compartilhamento e a sincronização entre dispositivos. Para
uso institucional, também são importantes autenticação, permissões,
cadastro de leitores e preservação do histórico.

A recomendação é evoluir gradualmente, preservando os módulos existentes
e priorizando primeiro a confiabilidade dos dados. Em seguida, a
aplicação poderá receber uma infraestrutura compartilhada e recursos de
gestão mais completos.

------------------------------------------------------------------------

**Documento de referência:** análise estática do código-fonte disponível
no repositório do projeto em 26/12/2026. Os itens descritos como não
identificados devem ser confirmados por testes na versão publicada antes
de serem considerados ausências definitivas.
