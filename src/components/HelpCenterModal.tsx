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
      'Entre com a sua conta no Firebase Auth (ou utilize o modo visitante apenas para consulta de estantes partilhadas).',
      'Navegue entre Catálogo, Estantes, Empréstimos e Etiquetas na barra superior ou inferior.',
      'Utilize o botão "Novo livro" para registar obras manualmente ou "Escanear ISBN" para preenchimento automático.',
    ],
  },
  {
    id: 'minha-estante',
    title: 'Minha Estante',
    subtitle: 'Organizar e catalogar',
    icon: Library,
    steps: [
      'Aceda ao separador Estantes para criar estantes, definir níveis e reorganizar posições por título ou autor.',
      'Abra qualquer livro para alterar o estado de leitura, localizar na estante ou imprimir etiquetas.',
      'A propriedade das estantes sincroniza com o Firestore por UID ou e-mail da conta.',
    ],
  },
  {
    id: 'emprestimos',
    title: 'Empréstimos',
    subtitle: 'Controle de prazos e amigos',
    icon: HandHeart,
    steps: [
      'No separador Empréstimos, registe quem retirou o livro, a data de saída e a data prevista de devolução.',
      'Use as ações rápidas para prorrogar o prazo em dias ou confirmar a devolução.',
      'Os livros emprestados ficam sinalizados no catálogo e no mapa visual.',
    ],
  },
  {
    id: 'organizacao',
    title: 'Organização',
    subtitle: 'Estantes compartilhadas',
    icon: Users,
    steps: [
      'Nas Configurações, marque as estantes que pretende disponibilizar para visualização partilhada.',
      'A administração pode transferir a titularidade de uma estante para outro membro registado.',
      'Visitantes anónimos visualizam apenas os acervos marcados como partilhados.',
    ],
  },
  {
    id: 'codigo-barras',
    title: 'Leitor de Código de Barras',
    subtitle: 'Escaneamento e ISBN',
    icon: ScanBarcode,
    steps: [
      'Aponte a câmara para o código ISBN-10/ISBN-13 ou ligue um leitor USB HID para leitura automática.',
      'Se o exemplar já existir no acervo, pode adicionar nova cópia ou localizar na estante.',
      'Caso não seja encontrado online, preencha os campos restantes manualmente.',
    ],
  },
  {
    id: 'conta-sincronizacao',
    title: 'Conta & Sincronização',
    subtitle: 'Backup e configurações',
    icon: Settings,
    steps: [
      'Exporte cópias de segurança em JSON ou SQLite através do menu superior.',
      'A sessão do administrador deve estar autenticada no Firebase Auth para gravar alterações na nuvem.',
      'Se o prompt de instalação não surgir no Android, utilize o menu do Chrome para instalar a PWA.',
    ],
  },
];

const FAQ_ITEMS: FaqItem[] = [
  {
    id: 'faq-1',
    question: 'Como criar uma estante compartilhada na organização?',
    answer:
      'Abra Configuração no topo da aplicação, localize a estante pretendida na secção de partilha e ative a opção para a tornar visível às estantes partilhadas.',
    category: 'Organização',
  },
  {
    id: 'faq-2',
    question: 'Como adicionar livros pelo código de barras / ISBN?',
    answer:
      'Clique em "Escanear ISBN" (ou use o leitor USB) para ler o código da contracapa. O sistema tenta preencher título, autor e capa automaticamente antes de guardar.',
    category: 'Leitor de Código de Barras',
  },
  {
    id: 'faq-3',
    question: 'Posso exportar meu acervo em planilha (Excel/CSV)?',
    answer:
      'Atualmente a exportação nativa no menu de backup gera JSON e SQLite (.sqlite). Pode converter o JSON ou importar os dados numa folha de cálculo para análise externa.',
    category: 'Conta & Sincronização',
  },
  {
    id: 'faq-4',
    question: 'Como registrar um empréstimo e definir prazo?',
    answer:
      'Abra o livro ou o separador Empréstimos, clique em registar empréstimo, informe o nome e contacto do leitor e defina a data de devolução prevista.',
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
    const SpeechRecognitionCtor =
      (window as unknown as { SpeechRecognition?: unknown; webkitSpeechRecognition?: unknown })
        .SpeechRecognition ||
      (window as unknown as { webkitSpeechRecognition?: unknown }).webkitSpeechRecognition;

    if (!SpeechRecognitionCtor) {
      setVoiceFeedback('Pesquisa por voz não suportada neste navegador.');
      return;
    }

    try {
      // @ts-expect-error Browser speech recognition API
      const recognition = new SpeechRecognitionCtor();
      recognition.lang = 'pt-PT';
      recognition.interimResults = false;
      recognition.onresult = (event: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => {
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
    if (topicId === 'minha-estante') onNavigateTab?.('estantes');
    else if (topicId === 'emprestimos') onNavigateTab?.('emprestimos');
    else if (topicId === 'codigo-barras') onOpenScanner?.();
    else if (topicId === 'conta-sincronizacao' || topicId === 'organizacao') onOpenSettings?.();
  };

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
                  Abrir secção relacionada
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
                    Nossa equipa de suporte está disponível para responder às suas dúvidas.
                  </p>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <a
                    href={supportMailto}
                    className="inline-flex items-center justify-center gap-2 rounded-full bg-[#B4532A] hover:bg-[#994320] text-white text-xs font-semibold py-2.5 px-4 transition-colors"
                  >
                    <MessageCircle className="w-4 h-4" />
                    Falar com o Suporte
                  </a>
                  <a
                    href={supportMailto}
                    className="inline-flex items-center justify-center gap-2 rounded-full bg-[#FFFDF9] hover:bg-[#F5EFE6] border border-[#D7C4B2] text-[#B4532A] text-xs font-semibold py-2.5 px-4 transition-colors"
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
