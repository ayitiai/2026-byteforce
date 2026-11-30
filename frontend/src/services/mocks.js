// Defence in depth: even if a caller skipped the USE_MOCKS check, a production
// build must never emit simulated legal content.
export function assertMocksAllowed() {
  if (import.meta.env.PROD) {
    throw new Error('Les réponses simulées sont désactivées en production.')
  }
}

export const MOCK_ANALYSIS_NETWORK_ERROR = '__MOCK_ANALYSIS_NETWORK_ERROR__'

export const mockAnalysis = {
  case_summary:
    'Une personne aurait pris un bien appartenant à une autre personne sans son autorisation.',
  possible_qualifications: [
    {
      name: 'Vol',
      relevance: 'high',
      sources: [
        { document: 'Code pénal', article: 'XXX', article_id: 'cp-1' },
      ],
    },
    {
      name: 'Vol accompagné de circonstances particulières',
      relevance: 'medium',
      sources: [
        { document: 'Code pénal', article: 'XXX', article_id: 'cp-2' },
      ],
    },
  ],
  scenarios: [
    {
      title: 'Scénario A',
      description:
        'Les éléments fournis correspondent à certaines conditions du texte X.',
    },
    {
      title: 'Scénario B',
      description:
        'Si une violence est établie, une autre disposition pourrait devenir pertinente.',
    },
    {
      title: 'Scénario C',
      description:
        "Si l'absence d'autorisation n'est pas établie, la qualification pourrait différer.",
    },
  ],
  limitations: [
    "Informations insuffisantes sur l'usage éventuel de la violence.",
  ],
  clarification_questions: ['Une violence a-t-elle été utilisée ?'],
}

export const mockArticles = [
  {
    id: 'cp-1',
    document_title: 'Code pénal haïtien',
    document: 'Code pénal',
    article_number: 'XXX',
    title: 'Du vol',
    chapter: 'Chapitre à compléter',
    content: "Texte officiel de l'article, copié depuis le corpus vérifié.",
    file_url: '#',
    relevance: 'high',
  },
  {
    id: 'cp-2',
    document_title: 'Code pénal haïtien',
    document: 'Code pénal',
    article_number: 'XXX',
    title: 'Du vol accompagné de circonstances particulières',
    chapter: 'Chapitre à compléter',
    content: "Texte officiel de l'article, copié depuis le corpus vérifié.",
    file_url: '#',
    relevance: 'medium',
  },
  {
    id: 'cc-1',
    document_title: 'Code civil haïtien',
    document: 'Code civil',
    article_number: 'XXX',
    title: 'Des obligations et des contrats',
    chapter: 'Chapitre à compléter',
    content: "Texte officiel de l'article, copié depuis le corpus vérifié.",
    file_url: '#',
    relevance: 'low',
  },
  {
    id: 'cf-1',
    document_title: 'Code fiscal haïtien',
    document: 'Code fiscal',
    article_number: 'XXX',
    title: 'Des obligations déclaratives',
    chapter: 'Chapitre à compléter',
    content: "Texte officiel de l'article, copié depuis le corpus vérifié.",
    file_url: '#',
    relevance: 'low',
  },
  {
    id: 'const-1',
    document_title: 'Constitution haïtienne',
    document: 'Constitution',
    article_number: 'XXX',
    title: 'Droits et garanties fondamentales',
    chapter: 'Chapitre à compléter',
    content: "Texte officiel de l'article, copié depuis le corpus vérifié.",
    file_url: '#',
    relevance: 'low',
  },
]

// Simulated POST /api/v1/answers response (AnswerResponse, types/api.js).
// Displayed with a "demonstration" badge; never a real legal answer.
const MOCK_TEXT = {
  fr: (question) =>
    `Réponse de démonstration : aucun moteur juridique n’est encore connecté.\n\n` +
    `Votre question « ${question} » sera transmise au service JuriPredict dès qu’il sera ` +
    `disponible. La réponse réelle s’appuiera sur les textes intégrés au corpus et citera ses sources.`,
  ht: (question) =>
    `Repons demonstrasyon : motè jiridik la poko konekte.\n\n` +
    `Kesyon ou « ${question} » ap voye bay sèvis JuriPredict la lè li disponib. ` +
    `Vrè repons lan ap baze sou tèks ki nan kòpis la epi l ap site sous li yo.`,
}

// One example source per requested corpus (Constitution in global mode). Article
// numbers stay "XXX" and nothing is verified: these are not legal sources.
const MOCK_SOURCES = {
  CONSTITUTIONAL_RAG: { document_title: 'Constitution haïtienne (exemple)', document_type: 'constitution' },
  PENAL_RAG: { document_title: 'Code pénal haïtien (exemple)', document_type: 'code' },
}

export function mockAnswer({ question, jurisdictions = ['HT'], language = 'fr', engine = 'rag', search_mode = 'global', corpora = [] }) {
  assertMocksAllowed()
  const text = (MOCK_TEXT[language] ?? MOCK_TEXT.fr)(question.trim() || 'document joint')
  const pretrained = engine === 'pretrained'
  const targeted = search_mode === 'targeted' ? corpora.filter((id) => MOCK_SOURCES[id]) : []
  const sourceCorpora = targeted.length ? targeted : ['CONSTITUTIONAL_RAG']
  return {
    status: 'success',
    answer: text,
    jurisdictions,
    engine,
    language,
    search_mode: pretrained ? undefined : search_mode,
    corpora_used: pretrained ? [] : targeted,
    // The pre-trained mode does not retrieve documents, so it never cites any.
    sources: pretrained
      ? []
      : sourceCorpora.map((corpusId, index) => ({
          source_id: `demo-${index + 1}`,
          corpus_id: corpusId,
          ...MOCK_SOURCES[corpusId],
          article_number: 'XXX',
          jurisdiction: 'HT',
          document_version: 'Version à confirmer',
          legal_status: 'to_be_verified',
          source_url: null,
          verified: false,
        })),
    limitations: [
      'Réponse simulée pour le développement : ne pas l’utiliser comme information juridique.',
    ],
  }
}
