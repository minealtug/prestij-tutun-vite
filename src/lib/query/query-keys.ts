export const queryKeys = {
  auth: {
    me: ['auth', 'me'] as const,
  },
  dashboard: {
    summary: ['dashboard', 'summary'] as const,
    activity: ['dashboard', 'activity'] as const,
    geziTutunuOlmayan: ['dashboard', 'gezi', 'tutunu-olmayan'] as const,
    geziTutunuOlan: ['dashboard', 'gezi', 'tutunu-olan'] as const,
    geziTutunuOlanEkiciIds: ['dashboard', 'gezi', 'tutunu-olan-ekici-ids'] as const,
  },
  users: {
    all: (params?: object) => ['users', params ?? {}] as const,
    detail: (id: string) => ['users', id] as const,
    userTypes: ['users', 'user-types'] as const,
    departmans: ['users', 'departmans'] as const,
    mintikas: ['users', 'mintikas'] as const,
  },
  settings: {
    profile: ['settings', 'profile'] as const,
  },
  questions: {
    all: (baslikId?: number) => ['questions', { baslikId: baslikId ?? null }] as const,
    answerInputTypes: ['questions', 'answer-input-types'] as const,
    altSecenekler: ['questions', 'alt-secenekler'] as const,
    altSeceneklerByGrup: (secenekGrupId: number) =>
      ['questions', 'alt-secenekler', secenekGrupId] as const,
  },
  surveys: {
    all: ['surveys'] as const,
  },
  answerUnits: {
    all: ['answer-units'] as const,
  },
  optionGroups: {
    all: ['option-groups'] as const,
  },
  ekiciDefinitions: {
    all: ['ekici-definitions'] as const,
    tanimlama: ['ekici-definitions', 'tanimlama'] as const,
    durumlar: ['ekici-definitions', 'durumlar'] as const,
    mintikamRoot: ['ekici-definitions', 'mintikam'] as const,
    mintikam: (params?: object) =>
      ['ekici-definitions', 'mintikam', JSON.stringify(params ?? {})] as const,
  },
  permissions: {
    menus: ['permissions', 'menus'] as const,
    yetkiler: ['permissions', 'yetkiler'] as const,
    departmans: ['permissions', 'departmans'] as const,
    menuAtamalari: (menuUrl: string) => ['permissions', 'menu-atamalari', menuUrl] as const,
  },
  surveyResponses: {
    cografiFiltreOptions: ['survey-responses', 'cografi-filtre-options'] as const,
    adminAll: ['survey-responses', 'admin-all'] as const,
    girisDurumuSayilari: ['survey-responses', 'giris-durumu-sayilari'] as const,
    girisDurumuSayilariCografi: (params?: object) =>
      ['survey-responses', 'giris-durumu-sayilari', 'cografi', params ?? {}] as const,
    yarimFormUyarisi: ['survey-responses', 'yarim-form-uyarisi'] as const,
    all: (params?: object) => ['survey-responses', params ?? {}] as const,
    mine: (kullaniciId: string) => ['survey-responses', 'mine', kullaniciId] as const,
    detail: (ekiciId: string, sablonId: number, baslikId?: number) =>
      ['survey-responses', 'detail', ekiciId, sablonId, baslikId ?? null] as const,
  },
  cografiFiltre: {
    options: ['cografi-filtre', 'options'] as const,
    mintikaOptions: ['cografi-filtre', 'mintika-options'] as const,
  },
  reports: {
    yasCinsiyet: (endpoint: string, params?: object) =>
      ['reports', 'yas-cinsiyet', endpoint, JSON.stringify(params ?? {})] as const,
    anketCevaplari: (params?: object) =>
      ['reports', 'anket-cevaplari', JSON.stringify(params ?? {})] as const,
  },
  surveyFill: {
    ekicilerRoot: ['survey-fill', 'ekiciler'] as const,
    ekiciler: (params?: object) =>
      ['survey-fill', 'ekiciler', JSON.stringify(params ?? {})] as const,
    sablonlar: (baslikId: number) => ['survey-fill', 'sablonlar', baslikId] as const,
    oturum: (params: {
      baslikId: number
      sablonId: number
      ekiciId: string
      yil?: number
    }) => ['survey-fill', 'oturum', params] as const,
    altSecenekler: (secenekGrupId: number) =>
      ['survey-fill', 'alt-secenekler', secenekGrupId] as const,
  },
} as const
