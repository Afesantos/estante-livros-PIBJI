import React, { useMemo, useState } from 'react';
import {
  ArrowLeft,
  Search,
  Mic,
  BookOpen,
  Library,
  HandHeart,
  Users,
  ScanBarcode,
  Settings,
  ChevronRight,
  ChevronDown,
  MessageCircle,
  Mail,
  MoreVertical,
  X,
  CheckCircle2,
} from 'lucide-react';

interface HelpTopic {
  id: string;
  title: string;
  subtitle: string;
  icon: React.FC<{ className?: string }>;
  steps: string[];
}

interface FaqItem {
  id: string;
  question: string;
  answer: string;
  category: string;
}

interface HelpCenterModalProps {
  open: boolean;
  onClose: () => void;
  adminEmail?: string;
  onNavigateTab?: (tab: 'catalogo' | 'estantes' | 'emprestimos' | 'etiquetas') => void;
  onOpenScanner?: () => void;
  onOpenSettings?: () => void;
}

const HELP_TOPICS: HelpTopic[] = [
  {
    id: 'primeiros-passos',
    title: 'Primeiros Passos',
    subtitle: 'Aprenda a usar o app',
    icon: BookOpen,
    steps: [
      'Entre com a sua conta para acessar e manter suas estantes sempre salvas, ou use o modo visitante para apenas consultar estantes compartilhadas.',
      'Sua sessão permanece conectada mesmo ao atualizar ou fechar a tela — ela só é encerrada quando você toca em "Sair".',
      'Navegue facilmente entre Catálogo, Estantes, Empréstimos e Etiquetas pela barra superior ou inferior.',
      'Use o botão "Novo livro" para cadastrar manualmente ou "Escanear ISBN" para preencher os dados automaticamente.',
    ],
  },
  {
    id: 'minha-estante',
    title: 'Minha Estante',
    subtitle: 'Organizar, editar e excluir',
    icon: Library,
    steps: [
      'Na aba Estantes, crie novas estantes definindo nome, código, cômodo e quantidade de níveis/prateleiras.',
      'Em "Minhas Estantes", você pode editar os dados de qualquer estante sua diretamente pelo botão de edição.',
      'Para excluir uma estante, primeiro remova ou transfira todos os livros dela — apenas estantes vazias podem ser excluídas.',
      'Reorganize as posições dos livros por título ou autor e abra qualquer obra para atualizar o status de leitura ou imprimir etiquetas.',
    ],
  },
  {
    id: 'catalogo',
    title: 'Catálogo e Busca',
    subtitle: 'Capas, lista, tabela e dono',
    icon: BookOpen,
    steps: [
      'Alterne a visualização do catálogo entre Capas, Lista e Tabela conforme sua preferência.',
      'Em todos os modos de exibição você consegue ver quem é o proprietário de cada livro.',
      'Use a barra de busca para pesquisar por título, autor, ISBN ou nome do proprietário.',
      'No celular, o salvamento de livros (inclusive com foto de capa) está mais leve e fluido, sem travar a tela.',
    ],
  },
  {
    id: 'emprestimos',
    title: 'Empréstimos',
    subtitle: 'Controle de prazos e amigos',
    icon: HandHeart,
    steps: [
      'Na aba Empréstimos, registre quem retirou o livro, a data de saída e a data prevista de devolução.',
      'Use as ações rápidas para prorrogar o prazo em dias ou confirmar a devolução quando o livro voltar.',
      'Os livros emprestados ficam sinalizados tanto no catálogo quanto no mapa visual da estante.',
    ],
  },
  {
    id: 'organizacao',
    title: 'Estantes Compartilhadas',
    subtitle: 'Visualização com outras pessoas',
    icon: Users,
    steps: [
      'Nas Configurações, escolha quais estantes você deseja disponibilizar para visualização compartilhada.',
      'Visitantes no modo anônimo conseguem apenas consultar os acervos marcados como compartilhados, sem alterar dados.',
    ],
  },
  {
    id: 'codigo-barras',
    title: 'Leitor de Código de Barras',
    subtitle: 'Escaneamento e ISBN',
    icon: ScanBarcode,
    steps: [
      'Aponte a câmera para o código de barras do livro (ISBN-10/ISBN-13) ou utilize um leitor USB para leitura rápida.',
      'Se o exemplar já existir no acervo, você pode acrescentar uma nova cópia ou localizá-lo imediatamente na estante.',
      'Caso o livro não seja encontrado automaticamente, basta completar as informações manualmente.',
    ],
  },
  {
    id: 'conta-sincronizacao',
    title: 'Conta e Seus Dados',
    subtitle: 'Acesso em qualquer aparelho',
    icon: Settings,
    steps: [
      'Ao entrar com a mesma conta no computador e no celular, suas estantes, livros e empréstimos ficam disponíveis nos dois aparelhos.',
      'Você também pode salvar uma cópia de segurança dos seus dados pelo menu de opções no topo da tela.',
      'No celular, é possível instalar o app na tela inicial pelo menu do navegador para abrir com mais praticidade.',
    ],
  },
];

const FAQ_ITEMS: FaqItem[] = [
  {
    id: 'faq-1',
    question: 'Meus livros aparecem tanto no celular quanto no computador?',
    answer:
      'Sim! Basta entrar com a mesma conta nos dois aparelhos. Suas estantes, livros e empréstimos são mantidos em sincronia automaticamente.',
    category: 'Conta e Seus Dados',
  },
  {
    id: 'faq-2',
    question: 'Por que continuo conectado ao atualizar a página?',
    answer:
      'Para sua comodidade, o app mantém sua conta conectada mesmo após recarregar a tela. Quando quiser trocar de conta ou encerrar o acesso, toque em "Sair" no menu.',
    category: 'Primeiros Passos',
  },
  {
    id: 'faq-3',
    question: 'Como editar ou excluir uma estante?',
    answer:
      'Acesse a aba Estantes > Minhas Estantes e toque no botão de editar para alterar nome, código, cômodo ou número de níveis. A exclusão fica disponível somente quando a estante estiver vazia.',
    category: 'Minha Estante',
  },
  {
    id: 'faq-4',
    question: 'Como saber de quem é um livro no catálogo?',
    answer:
      'O nome do proprietário aparece nos cartões em modo Capas, Lista e Tabela. Você também pode digitar o nome da pessoa na busca do catálogo para filtrar os livros dela.',
    category: 'Catálogo e Busca',
  },
  {
    id: 'faq-5',
    question: 'Como criar uma estante compartilhada?',
    answer:
      'Abra Configurações no topo da aplicação, localize a estante desejada na seção de compartilhamento e ative a opção para torná-la visível para outras pessoas.',
    category: 'Estantes Compartilhadas',
  },
  {
    id: 'faq-6',
    question: 'Como adicionar livros pelo código de barras / ISBN?',
    answer:
      'Toque em "Escanear ISBN" (ou use um leitor USB) para ler o código da contracapa. O app tenta preencher título, autor e capa automaticamente antes de você salvar.',
    category: 'Leitor de Código de Barras',
  },
  {
    id: 'faq-7',
    question: 'Como registrar um empréstimo e definir prazo?',
    answer:
      'Abra o livro ou a aba Empréstimos, toque em registrar empréstimo, informe o nome e contato da pessoa e defina a data prevista para devolução.',
    category: 'Empréstimos',
  },
];

export const HelpCenterModal: React.FC<HelpCenterModalProps> = ({
  open,
  onClose,
  adminEmail = 'afesantos@hotmail.com',
  onNavigateTab,
  onOpenScanner,
  onOpenSettings,
}) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [activeTopicId, setActiveTopicId] = useState<string | null>(null);
  const [expandedFaqId, setExpandedFaqId] = useState<string | null>(null);
  const [menuOpen, setMenuOpen] = useState(false);
  const [voiceFeedback, setVoiceFeedback] = useState<string | null>(null);

  const normalizedQuery = searchQuery.trim().toLowerCase();

  const filteredFaqs = useMemo(() => {
    if (!normalizedQuery) return FAQ_ITEMS;
    return FAQ_ITEMS.filter(
      (item) =>
        item.question.toLowerCase().includes(normalizedQuery) ||
        item.answer.toLowerCase().includes(normalizedQuery) ||
        item.category.toLowerCase().includes(normalizedQuery)
    );
  }, [normalizedQuery]);

  const filteredTopics = useMemo(() => {
    if (!normalizedQuery) return HELP_TOPICS;
    return HELP_TOPICS.filter(
      (topic) =>
        topic.title.toLowerCase().includes(normalizedQuery) ||
        topic.subtitle.toLowerCase().includes(normalizedQuery) ||
        topic.steps.some((s) => s.toLowerCase().includes(normalizedQuery))
    );
  }, [normalizedQuery]);

  if (!open) return null;

  const activeTopic = HELP_TOPICS.find((t) => t.id === activeTopicId) || null;

  const handleVoiceSearch = () => {
    interface SpeechRecognitionInstance {
      lang: string;
      interimResults: boolean;
      onresult: ((event: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null;
      onerror: (() => void) | null;
      start: () => void;
    }
    type SpeechRecognitionConstructor = new () => SpeechRecognitionInstance;

    const speechWindow = window as unknown as {
      SpeechRecognition?: SpeechRecognitionConstructor;
      webkitSpeechRecognition?: SpeechRecognitionConstructor;
    };
    const SpeechRecognitionCtor =
      speechWindow.SpeechRecognition || speechWindow.webkitSpeechRecognition;

    if (!SpeechRecognitionCtor) {
      setVoiceFeedback('Pesquisa por voz não suportada neste navegador.');
      return;
    }

    try {
      const recognition = new SpeechRecognitionCtor();
      recognition.lang = 'pt-BR';
      recognition.interimResults = false;
      recognition.onresult = (event) => {
        const transcript = event.results?.[0]?.[0]?.transcript || '';
        setSearchQuery(transcript);
        setVoiceFeedback(null);
      };
      recognition.onerror = () => {
        setVoiceFeedback('Não foi possível capturar o áudio.');
      };
      recognition.start();
    } catch {
      setVoiceFeedback('Não foi possível iniciar o microfone.');
    }
  };

  const handleTopicAction = (topicId: string) => {
    onClose();
    if (topicId === 'catalogo') onNavigateTab?.('catalogo');
    else if (topicId === 'minha-estante') onNavigateTab?.('estantes');
    else if (topicId === 'emprestimos') onNavigateTab?.('emprestimos');
    else if (topicId === 'codigo-barras') onOpenScanner?.();
    else if (topicId === 'conta-sincronizacao' || topicId === 'organizacao') onOpenSettings?.();
  };

  const supportWhatsappUrl = `https://wa.me/5511934025514?text=${encodeURIComponent(
    'Olá! Preciso de ajuda com o aplicativo Ex Libris.'
  )}`;
  const supportMailto = `mailto:${encodeURIComponent(adminEmail)}?subject=${encodeURIComponent(
    'Suporte — Central de Ajuda Ex Libris'
  )}`;

  return (
    <div
      className="fixed inset-0 z-[105] bg-[#FAF6F1] text-[#241F1C] flex flex-col overflow-hidden no-print"
      role="dialog"
      aria-modal="true"
      aria-labelledby="help-center-title"
    >
      {/* Top App Bar */}
      <header className="sticky top-0 z-20 bg-[#FAF6F1]/95 backdrop-blur-sm border-b border-[#EAE2D7] px-4 sm:px-6 h-16 flex items-center justify-between gap-3 shrink-0">
        <div className="flex items-center gap-3 min-w-0">
          <button
            type="button"
            onClick={() => {
              if (activeTopic) {
                setActiveTopicId(null);
              } else {
                onClose();
              }
            }}
            className="p-2 -ml-2 rounded-full hover:bg-[#EFE7DC] text-[#241F1C] transition-colors cursor-pointer"
            aria-label={activeTopic ? 'Voltar aos tópicos' : 'Fechar Central de Ajuda'}
          >
            <ArrowLeft className="w-5 h-5" />
          </button>
          <div className="min-w-0 leading-tight">
            <h1 id="help-center-title" className="text-base sm:text-lg font-semibold text-[#241F1C] truncate">
              Central de Ajuda
            </h1>
            <p className="text-[11px] text-[#7A6F67] truncate">
              Ajuda, tutoriais e suporte
            </p>
          </div>
        </div>

        <div className="flex items-center gap-1 relative">
          <button
            type="button"
            onClick={() => {
              const input = document.getElementById('help-search-input') as HTMLInputElement | null;
              input?.focus();
            }}
            className="p-2 rounded-full hover:bg-[#EFE7DC] text-[#241F1C] cursor-pointer"
            aria-label="Pesquisar na Central de Ajuda"
          >
            <Search className="w-5 h-5" />
          </button>
          <button
            type="button"
            onClick={() => setMenuOpen((v) => !v)}
            className="p-2 rounded-full hover:bg-[#EFE7DC] text-[#241F1C] cursor-pointer"
            aria-label="Mais opções da ajuda"
          >
            <MoreVertical className="w-5 h-5" />
          </button>

          {menuOpen && (
            <>
              <div className="fixed inset-0 z-10" onClick={() => setMenuOpen(false)} />
              <div className="absolute right-0 top-12 w-52 rounded-2xl bg-[#FFFDF9] border border-[#E5DDD2] shadow-lg py-1.5 z-20 text-xs">
                <button
                  type="button"
                  onClick={() => {
                    setMenuOpen(false);
                    setActiveTopicId(null);
                    setSearchQuery('');
                  }}
                  className="w-full text-left px-4 py-2.5 hover:bg-[#F5EFE6] cursor-pointer"
                >
                  Ver todos os tópicos
                </button>
                <a
                  href={supportMailto}
                  onClick={() => setMenuOpen(false)}
                  className="block px-4 py-2.5 hover:bg-[#F5EFE6]"
                >
                  Enviar e-mail ao suporte
                </a>
                <button
                  type="button"
                  onClick={() => {
                    setMenuOpen(false);
                    onClose();
                  }}
                  className="w-full text-left px-4 py-2.5 text-[#B4532A] font-medium hover:bg-[#F5EFE6] cursor-pointer"
                >
                  Fechar Central de Ajuda
                </button>
              </div>
            </>
          )}
        </div>
      </header>

      {/* Scrollable Body */}
      <div className="flex-1 overflow-y-auto">
        <div className="max-w-xl mx-auto px-4 sm:px-6 pt-5 pb-28 space-y-6">
          {activeTopic ? (
            <section className="rounded-3xl bg-[#FFFDF9] border border-[#EAE2D7] p-5 sm:p-6 space-y-4 shadow-xs">
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-center gap-3">
                  <div className="w-11 h-11 rounded-2xl bg-[#F4ECE3] text-[#B4532A] flex items-center justify-center shrink-0">
                    <activeTopic.icon className="w-5 h-5" />
                  </div>
                  <div>
                    <h2 className="text-lg font-semibold text-[#241F1C]">{activeTopic.title}</h2>
                    <p className="text-xs text-[#7A6F67]">{activeTopic.subtitle}</p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setActiveTopicId(null)}
                  className="p-1.5 rounded-full hover:bg-[#EFE7DC] text-[#7A6F67] cursor-pointer"
                  aria-label="Fechar tópico"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <ol className="space-y-3 text-sm text-[#4A423D] list-decimal pl-5">
                {activeTopic.steps.map((step, idx) => (
                  <li key={idx} className="leading-relaxed">
                    {step}
                  </li>
                ))}
              </ol>

              <div className="pt-2 flex flex-wrap gap-2.5">
                <button
                  type="button"
                  onClick={() => handleTopicAction(activeTopic.id)}
                  className="inline-flex items-center gap-2 px-4 py-2.5 rounded-full bg-[#B4532A] hover:bg-[#994320] text-white text-xs font-semibold cursor-pointer"
                >
                  <CheckCircle2 className="w-4 h-4" />
                  Abrir seção relacionada
                </button>
                <button
                  type="button"
                  onClick={() => setActiveTopicId(null)}
                  className="px-4 py-2.5 rounded-full border border-[#D8CBB9] text-xs font-medium text-[#4A423D] hover:bg-[#F5EFE6] cursor-pointer"
                >
                  Voltar à Central
                </button>
              </div>
            </section>
          ) : (
            <>
              {/* Hero Greeting & Illustration */}
              <div className="text-center space-y-3">
                <h2 className="text-2xl sm:text-[26px] font-bold tracking-tight text-[#241F1C]">
                  Olá! Como podemos ajudar?
                </h2>

                <div className="mx-auto w-56 sm:w-64 py-1">
                  <svg
                    viewBox="0 0 280 150"
                    className="w-full h-auto"
                    role="img"
                    aria-label="Ilustração de apoio da Central de Ajuda"
                  >
                    <ellipse cx="140" cy="134" rx="115" ry="10" fill="#F2E7DC" />
                    {/* Bookshelf */}
                    <rect x="196" y="34" width="52" height="86" rx="6" fill="#EFE4D8" />
                    <rect x="204" y="46" width="10" height="24" rx="2" fill="#C97A57" />
                    <rect x="217" y="52" width="9" height="18" rx="2" fill="#5A7D6C" />
                    <rect x="229" y="43" width="11" height="27" rx="2" fill="#D4A373" />
                    <rect x="204" y="84" width="36" height="6" rx="3" fill="#D6C5B3" />
                    {/* Desk & Laptop */}
                    <rect x="74" y="106" width="132" height="8" rx="4" fill="#D8C3AD" />
                    <rect x="116" y="84" width="56" height="22" rx="4" fill="#6F7A78" />
                    <rect x="121" y="88" width="46" height="14" rx="2" fill="#FFFDF9" />
                    {/* Person */}
                    <circle cx="118" cy="64" r="14" fill="#E9B89B" />
                    <path
                      d="M104 62c0-10 8-16 17-16 8 0 13 5 14 11-5-2-10-2-15 1-5 2-9 4-16 4z"
                      fill="#4B372D"
                    />
                    <path
                      d="M99 106c2-17 11-26 23-26 12 0 21 9 23 26z"
                      fill="#C6653A"
                    />
                    {/* Question bubble & Magnifier */}
                    <circle cx="176" cy="40" r="18" fill="#FFFDF9" stroke="#E4D6C5" strokeWidth="2" />
                    <text
                      x="176"
                      y="46"
                      textAnchor="middle"
                      fontSize="18"
                      fontWeight="700"
                      fill="#B4532A"
                    >
                      ?
                    </text>
                    <circle cx="205" cy="70" r="12" fill="none" stroke="#8C5A3C" strokeWidth="3.5" />
                    <line x1="214" y1="79" x2="225" y2="90" stroke="#8C5A3C" strokeWidth="4" strokeLinecap="round" />
                  </svg>
                </div>
              </div>

              {/* Search Bar */}
              <div className="space-y-1.5">
                <div className="flex items-center gap-2.5 rounded-full bg-white border border-[#E6DDD2] px-4 py-3 shadow-xs focus-within:border-[#B4532A] transition-colors">
                  <Search className="w-4 h-4 text-[#8B8078] shrink-0" />
                  <input
                    id="help-search-input"
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Buscar tópicos de ajuda, dúvidas, tutoriais..."
                    className="w-full bg-transparent text-sm text-[#241F1C] placeholder:text-[#9A8F86] focus:outline-none"
                  />
                  {searchQuery ? (
                    <button
                      type="button"
                      onClick={() => setSearchQuery('')}
                      className="p-0.5 text-[#8B8078] hover:text-[#241F1C] cursor-pointer"
                      aria-label="Limpar pesquisa"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={handleVoiceSearch}
                      className="p-0.5 text-[#8B8078] hover:text-[#241F1C] cursor-pointer"
                      aria-label="Pesquisa por voz"
                    >
                      <Mic className="w-4 h-4" />
                    </button>
                  )}
                </div>
                {voiceFeedback && (
                  <p className="text-xs text-[#7A6F67] px-3">{voiceFeedback}</p>
                )}
              </div>

              {/* Category Cards Grid (2 columns) */}
              <div className="grid grid-cols-2 gap-3">
                {filteredTopics.map((topic) => {
                  const Icon = topic.icon;
                  return (
                    <button
                      key={topic.id}
                      type="button"
                      onClick={() => setActiveTopicId(topic.id)}
                      className="text-left rounded-2xl bg-[#F4ECE3] hover:bg-[#ECE1D5] border border-[#EAE0D5] p-3.5 flex items-start gap-2.5 transition-colors cursor-pointer"
                    >
                      <div className="w-8 h-8 rounded-xl bg-white/75 text-[#B4532A] flex items-center justify-center shrink-0 mt-0.5">
                        <Icon className="w-4 h-4" />
                      </div>
                      <div className="min-w-0 leading-snug">
                        <p className="text-xs sm:text-sm font-semibold text-[#241F1C] truncate">
                          {topic.title}
                        </p>
                        <p className="text-[11px] text-[#7A6F67] line-clamp-2 mt-0.5">
                          {topic.subtitle}
                        </p>
                      </div>
                    </button>
                  );
                })}
              </div>

              {/* FAQ Section */}
              <section className="space-y-2">
                <h3 className="text-sm font-semibold text-[#241F1C] px-1">
                  Dúvidas Frequentes
                </h3>
                <div className="divide-y divide-[#EAE2D7] rounded-2xl bg-[#FFFDF9] border border-[#EAE2D7] overflow-hidden">
                  {filteredFaqs.length === 0 ? (
                    <div className="p-4 text-xs text-[#7A6F67]">
                      Nenhuma pergunta encontrada para &ldquo;{searchQuery}&rdquo;.
                    </div>
                  ) : (
                    filteredFaqs.map((faq) => {
                      const isOpen = expandedFaqId === faq.id;
                      return (
                        <div key={faq.id}>
                          <button
                            type="button"
                            onClick={() => setExpandedFaqId(isOpen ? null : faq.id)}
                            className="w-full px-4 py-3.5 flex items-center justify-between gap-3 text-left hover:bg-[#F8F3EC] transition-colors cursor-pointer"
                          >
                            <span className="text-xs sm:text-sm text-[#2E2925] font-medium">
                              {faq.question}
                            </span>
                            {isOpen ? (
                              <ChevronDown className="w-4 h-4 text-[#8B8078] shrink-0" />
                            ) : (
                              <ChevronRight className="w-4 h-4 text-[#8B8078] shrink-0" />
                            )}
                          </button>
                          {isOpen && (
                            <div className="px-4 pb-3.5 text-xs text-[#6B615A] leading-relaxed">
                              {faq.answer}
                            </div>
                          )}
                        </div>
                      );
                    })
                  )}
                </div>
              </section>

              {/* Support Card */}
              <section className="rounded-3xl bg-[#F7ECE2] border border-[#ECDCCF] p-4 sm:p-5 space-y-3">
                <div className="space-y-0.5">
                  <h3 className="text-sm font-bold text-[#241F1C]">Ainda precisa de ajuda?</h3>
                  <p className="text-xs text-[#6B615A]">
                    Entre em contato se tiver dúvidas sobre como usar o app.
                  </p>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <a
                    href={supportWhatsappUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center justify-center gap-2 rounded-full bg-[#25D366] hover:bg-[#1EBD5A] text-white text-xs font-semibold py-2.5 px-4 transition-colors"
                  >
                    <MessageCircle className="w-4 h-4" />
                    Conversar via WhatsApp
                  </a>
                  <a
                    href={supportMailto}
                    className="inline-flex items-center justify-center gap-2 rounded-full bg-[#B4532A] hover:bg-[#994320] text-white text-xs font-semibold py-2.5 px-4 transition-colors"
                  >
                    <Mail className="w-4 h-4" />
                    Enviar E-mail
                  </a>
                </div>
              </section>
            </>
          )}
        </div>
      </div>

      {/* Bottom Navigation Bar (matches reference screenshot) */}
      <nav
        aria-label="Navegação rápida"
        className="fixed bottom-0 inset-x-0 z-20 bg-[#FFFDF9]/95 backdrop-blur-sm border-t border-[#EAE2D7] px-2 py-2"
      >
        <div className="max-w-xl mx-auto grid grid-cols-4 gap-1 text-center">
          <button
            type="button"
            onClick={() => {
              onClose();
              onNavigateTab?.('estantes');
            }}
            className="flex flex-col items-center justify-center gap-1 py-1 text-[11px] font-medium text-[#6B615A] hover:text-[#241F1C] cursor-pointer"
          >
            <Library className="w-4 h-4" />
            <span>Estantes</span>
          </button>
          <button
            type="button"
            onClick={() => {
              onClose();
              onNavigateTab?.('catalogo');
            }}
            className="flex flex-col items-center justify-center gap-1 py-1 text-[11px] font-medium text-[#6B615A] hover:text-[#241F1C] cursor-pointer"
          >
            <BookOpen className="w-4 h-4" />
            <span>Catálogo</span>
          </button>
          <button
            type="button"
            onClick={() => {
              onClose();
              onNavigateTab?.('emprestimos');
            }}
            className="flex flex-col items-center justify-center gap-1 py-1 text-[11px] font-medium text-[#6B615A] hover:text-[#241F1C] cursor-pointer"
          >
            <HandHeart className="w-4 h-4" />
            <span>Empréstimos</span>
          </button>
          <button
            type="button"
            onClick={() => {
              onClose();
              onOpenSettings?.();
            }}
            className="flex flex-col items-center justify-center gap-1 py-1 text-[11px] font-medium text-[#6B615A] hover:text-[#241F1C] cursor-pointer"
          >
            <Settings className="w-4 h-4" />
            <span>Perfil</span>
          </button>
        </div>
      </nav>
    </div>
  );
};
