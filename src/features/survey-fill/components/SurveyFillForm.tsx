import { useEffect, useMemo, useRef, useState } from 'react'
import { AlertTriangle, CheckCircle2, FileSpreadsheet, Info, Save, FilePen, User } from 'lucide-react'
import { Button } from '@/components/ui/Button'
import { ErrorState } from '@/components/feedback/ErrorState'
import { EmptyState } from '@/components/feedback/EmptyState'
import { Skeleton } from '@/components/feedback/Skeleton'
import { SearchableSelect } from '@/components/ui/SearchableSelect'
import { CografiFiltreFields } from '@/features/cografi-filtre/components/CografiFiltreFields'
import { useCografiFiltreCascade } from '@/features/cografi-filtre/hooks/use-cografi-filtre-cascade'
import { useMintikaCografiFiltreOptions } from '@/features/cografi-filtre/hooks/use-cografi-filtre-options'
import { useAnswerInputTypes, useQuestions } from '@/features/questions/hooks/use-questions'
import { useAnswerUnits } from '@/features/answer-units/hooks/use-answer-units'
import { useAuthStore } from '@/stores/auth-store'
import { useUser } from '@/features/users/hooks/use-users'
import { resolveMintikaIds } from '@/features/users/utils/resolve-mintika-ids'
import { getErrorMessage } from '@/lib/api/api-error'
import { SurveyFillQuestionField } from './SurveyFillQuestionField'
import {
  useAnketYanitOturum,
  useSubmitAnketYanitCevapBatch,
  useSubmitOwnAnketYanitCevaplar,
} from '../hooks/use-anket-yanit'
import { isAnketCevapNotFoundError } from '../api/anket-yanit-api'
import { useAltSeceneklerByGrupIds } from '../hooks/use-alt-secenekler'
import { useEkiciler } from '../hooks/use-ekiciler'
import {
  enrichOturumQuestionsWithDefinitions,
  mergeAltSeceneklerIntoQuestions,
} from '../utils/enrich-oturum-questions'
import { exportSurveyFillQuestionsToExcel } from '../utils/export-survey-fill-questions-excel'
import { isEkiciProducerQuestion } from '../utils/is-ekici-producer-question'
import { isAnketTamamlandiForEkici } from '../utils/is-anket-tamamlandi'
import { getEkiciFullName, isEkiciActive } from '../utils/normalize-ekici-api'
import { buildAnswerTypeKindLookup } from '../utils/build-answer-type-kind-lookup'
import { buildAnketYanitCevapRequest } from '../utils/build-anket-yanit-cevap'
import {
  buildInitialAnswersMap,
  buildPreviewQuestionsFromDefinitions,
  getDisplayFillQuestions,
  getAllOturumQuestions,
  getDraftQuestionsToSubmit,
  getFormFillProgress,
  getQuestionDisplayNumber,
  getQuestionsToSubmit,
  isQuestionAnswered,
  sortOturumQuestionsForFill,
} from '../utils/oturum-questions'
import { sortSurveyFillQuestions } from '../utils/sort-survey-fill-questions'
import { getQuestionFieldKey, getQuestionKey } from '../utils/question-key'
import { resolveSurveyFillMintikaId } from '../utils/resolve-survey-fill-mintika-id'
import {
  validateSurveyFillAnswers,
  validateSurveyFillAnswer,
  buildRequiredAnswersSubmitError,
  isBakmaklaYukumluBireySayisi,
  listUnansweredOptionalQuestions,
  type UnansweredOptionalQuestion,
} from '../utils/validate-survey-fill-answers'
import {
  applyManualEntryInitialAnswers,
  detectInitialManualEntryKeys,
} from '../utils/manual-entry'
import { getDeclaredBagliParentSoruIds } from '../utils/bagli-kosullar'
import { filterVisibleQuestionsForFill } from '../utils/resolve-linked-question-visibility'
import {
  buildKontratSahibiAutofill,
  collectKontratSahibiTargetKeys,
  isKontratSahibiSelected,
  resolveKontratSahibiFieldKind,
} from '../utils/kontrat-sahibi-autofill'
import { SurveyFillOptionalConfirmModal } from './SurveyFillOptionalConfirmModal'
import { SurveyFillSuccessModal } from './SurveyFillSuccessModal'
import type { AnketYanitOturumDto, AnketYanitSoruDto } from '../types/anket-yanit.types'
import {
  isSurveyFillYear,
  type SurveyFillDeepLinkParams,
} from '../utils/survey-fill-navigation'

const OWN_SURVEY_YEAR_REQUIRED_MESSAGE = 'Guncellenecek yil belirtilmelidir.'

function clearPersistedSurveyAnswers(soru: AnketYanitSoruDto): AnketYanitSoruDto {
  return {
    ...soru,
    yanitlandi: false,
    cevapText: null,
    cevapAltSecenekId: null,
    cevapAltSecenekIds: [],
    ekiciId: null,
    ustSoruCevaplari: [],
  }
}

function oturumForThisYear(oturum: AnketYanitOturumDto): AnketYanitOturumDto {
  if (oturum.yilIcindeCevapVar !== false) return oturum
  return {
    ...oturum,
    tamamlanabilir: false,
    yanitlananSoruSayisi: 0,
    sorular: oturum.sorular.map(clearPersistedSurveyAnswers),
  }
}

interface SurveyFillFormProps {
  baslikId: number
  sablonId: number
  baslikAdi?: string
  sablonAdi?: string
  initialEkiciId?: string | null
  initialGeoFilters?: Pick<
    SurveyFillDeepLinkParams,
    'menseiId' | 'bolgeId' | 'mintikaId' | 'alimNoktasiId' | 'koyId'
  > | null
  canSubmit?: boolean
  allowCompletedEdit?: boolean
  /** Cevapladığım Anketler düzenlemesi: /api/AnketYanit/cevap/kendi */
  useOwnCevapEndpoint?: boolean
  /** Deep link yılı. Yalnız kendi=1 oturum ve kayıt isteğine yazılır. */
  editYear?: number | null
  onRefreshSablonlar?: () => void
}

export function SurveyFillForm({
  baslikId,
  sablonId,
  baslikAdi,
  sablonAdi,
  initialEkiciId = null,
  initialGeoFilters = null,
  canSubmit = true,
  allowCompletedEdit = false,
  useOwnCevapEndpoint = false,
  editYear = null,
  onRefreshSablonlar,
}: SurveyFillFormProps) {
  const [sessionEkiciId, setSessionEkiciId] = useState<string | null>(null)
  const [successModalOpen, setSuccessModalOpen] = useState(false)
  const [successModalVariant, setSuccessModalVariant] = useState<'full' | 'draft'>('full')
  const [lastSavedCount, setLastSavedCount] = useState(0)
  const [ownSurveyYear, setOwnSurveyYear] = useState<number | null>(() =>
    useOwnCevapEndpoint && isSurveyFillYear(editYear) ? editYear : null,
  )

  useEffect(() => {
    setOwnSurveyYear(useOwnCevapEndpoint && isSurveyFillYear(editYear) ? editYear : null)
  }, [useOwnCevapEndpoint, editYear, baslikId, sablonId, initialEkiciId])

  const ownSurveyYearMissing = useOwnCevapEndpoint && !isSurveyFillYear(ownSurveyYear)
  const oturumParams = useMemo(() => {
    if (!sessionEkiciId || sablonId <= 0 || ownSurveyYearMissing) return null
    if (useOwnCevapEndpoint && isSurveyFillYear(ownSurveyYear)) {
      return { baslikId, sablonId, ekiciId: sessionEkiciId, yil: ownSurveyYear }
    }
    return { baslikId, sablonId, ekiciId: sessionEkiciId }
  }, [
    baslikId,
    ownSurveyYear,
    ownSurveyYearMissing,
    sablonId,
    sessionEkiciId,
    useOwnCevapEndpoint,
  ])

  const oturumQuery = useAnketYanitOturum(oturumParams)
  const effectiveBaslikId = baslikId
  const submitCevapBatch = useSubmitAnketYanitCevapBatch()
  const submitOwnCevaplar = useSubmitOwnAnketYanitCevaplar()
  const savePending = useOwnCevapEndpoint
    ? submitOwnCevaplar.isPending
    : submitCevapBatch.isPending
  const answerInputTypesQuery = useAnswerInputTypes()
  const questionDefinitionsQuery = useQuestions(
    effectiveBaslikId > 0 ? effectiveBaslikId : undefined,
  )
  const answerUnitsQuery = useAnswerUnits()
  const answerTypeLookup = useMemo(
    () => buildAnswerTypeKindLookup(answerInputTypesQuery.data),
    [answerInputTypesQuery.data],
  )
  const answerUnitsById = useMemo(
    () =>
      new Map(
        (answerUnitsQuery.data ?? [])
          .filter((unit) => unit.id > 0 && unit.adi.trim())
          .map((unit) => [unit.id, unit.adi.trim()] as const),
      ),
    [answerUnitsQuery.data],
  )
  const authUser = useAuthStore((state) => state.user)
  const authUserId = authUser?.id ? Number(authUser.id) : null
  const currentUserQuery = useUser(
    authUserId != null && Number.isFinite(authUserId) ? authUserId : null,
  )
  const assignedMintikaIds = useMemo(() => {
    const fromAuth = resolveMintikaIds({
      mintikaIds: authUser?.mintikaIds,
      mintikaId: authUser?.mintikaId,
    })
    if (fromAuth.length > 0) return fromAuth
    return resolveMintikaIds({
      mintikaIds: currentUserQuery.data?.mintikaIds,
      mintikaId: currentUserQuery.data?.mintikaId,
      mintikalar: currentUserQuery.data?.mintikalar,
    })
  }, [
    authUser?.mintikaId,
    authUser?.mintikaIds,
    currentUserQuery.data?.mintikaId,
    currentUserQuery.data?.mintikaIds,
    currentUserQuery.data?.mintikalar,
  ])
  const canLoadMintikam = authUser?.admin === true || assignedMintikaIds.length > 0
  const mintikaAssignmentLoading =
    !authUser || (!canLoadMintikam && currentUserQuery.isLoading)
  const cografiFiltreQuery = useMintikaCografiFiltreOptions(canLoadMintikam)
  const geoCascade = useCografiFiltreCascade(cografiFiltreQuery.data)
  const ekiciQueryParams = useMemo(() => {
    const params = geoCascade.queryParams
    const requestedMintikaId = params.mintikaId
    if (
      requestedMintikaId != null &&
      assignedMintikaIds.length > 0 &&
      !assignedMintikaIds.includes(requestedMintikaId)
    ) {
      return {}
    }

    const options = cografiFiltreQuery.data
    if (
      options &&
      requestedMintikaId != null &&
      !options.mintikalar.some((mintika) => mintika.id === requestedMintikaId)
    ) {
      return {}
    }

    return params
  }, [assignedMintikaIds, cografiFiltreQuery.data, geoCascade.queryParams])
  const ekicilerEnabled =
    canLoadMintikam &&
    !cografiFiltreQuery.isLoading &&
    (cografiFiltreQuery.isSuccess || cografiFiltreQuery.isError)
  const ekicilerQuery = useEkiciler(ekiciQueryParams, ekicilerEnabled)

  const [answers, setAnswers] = useState<Record<string, string>>({})
  const [initialAnswers, setInitialAnswers] = useState<Record<string, string>>({})
  const [manualEntryByKey, setManualEntryByKey] = useState<Record<string, boolean>>({})
  const [lockedAnswerKeys, setLockedAnswerKeys] = useState<Record<string, boolean>>({})
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({})
  const [unansweredOptional, setUnansweredOptional] = useState<UnansweredOptionalQuestion[]>([])
  const [optionalConfirmOpen, setOptionalConfirmOpen] = useState(false)
  const [submitError, setSubmitError] = useState('')

  const templateQuestions = useMemo(
    () => buildPreviewQuestionsFromDefinitions(questionDefinitionsQuery.data),
    [questionDefinitionsQuery.data],
  )

  const fillOturum = useMemo(
    () => (oturumQuery.data ? oturumForThisYear(oturumQuery.data) : undefined),
    [oturumQuery.data],
  )

  const allOturumQuestions = useMemo(
    () => sortOturumQuestionsForFill(getAllOturumQuestions(fillOturum)),
    [fillOturum],
  )

  const sourceQuestions = useMemo(() => {
    if (ownSurveyYearMissing) return []
    if (useOwnCevapEndpoint) {
      if (!sessionEkiciId || !fillOturum) return []
      return getDisplayFillQuestions(allOturumQuestions)
    }
    if (sessionEkiciId && fillOturum) {
      const sessionQuestions = getDisplayFillQuestions(allOturumQuestions)
      if (sessionQuestions.length > 0) return sessionQuestions
    }
    return templateQuestions
  }, [
    ownSurveyYearMissing,
    useOwnCevapEndpoint,
    sessionEkiciId,
    fillOturum,
    allOturumQuestions,
    templateQuestions,
  ])

  const enrichedQuestions = useMemo(
    () =>
      enrichOturumQuestionsWithDefinitions(
        sourceQuestions,
        questionDefinitionsQuery.data,
        answerInputTypesQuery.data,
      ),
    [sourceQuestions, questionDefinitionsQuery.data, answerInputTypesQuery.data],
  )

  const secenekGrupIds = useMemo(() => {
    const ids = new Set<number>()
    for (const question of enrichedQuestions) {
      if (question.secenekGrupId != null && question.secenekGrupId > 0) {
        ids.add(question.secenekGrupId)
      }
    }
    for (const question of enrichedQuestions) {
      for (const parentId of getDeclaredBagliParentSoruIds(question)) {
        const parent = enrichedQuestions.find((item) => item.soruId === parentId)
        if (parent?.secenekGrupId != null && parent.secenekGrupId > 0) {
          ids.add(parent.secenekGrupId)
        }
      }
    }
    return [...ids]
  }, [enrichedQuestions])

  const altSecenekIdsBySoruId = useMemo(() => {
    const map: Record<number, number[]> = {}
    for (const question of questionDefinitionsQuery.data ?? []) {
      const soruId = Number(question.id)
      if (!Number.isFinite(soruId) || soruId <= 0) continue
      if (!question.altSecenekIds?.length) continue
      map[soruId] = question.altSecenekIds
    }
    return map
  }, [questionDefinitionsQuery.data])

  const altSeceneklerQuery = useAltSeceneklerByGrupIds(secenekGrupIds)

  const questionsWithOptions = useMemo(
    () =>
      mergeAltSeceneklerIntoQuestions(
        enrichedQuestions,
        altSeceneklerQuery.optionsByGrupId,
        altSecenekIdsBySoruId,
      ),
    [enrichedQuestions, altSeceneklerQuery.optionsByGrupId, altSecenekIdsBySoruId],
  )

  const visibleQuestions = useMemo(
    () =>
      filterVisibleQuestionsForFill(
        questionsWithOptions,
        answers,
        answerTypeLookup,
        manualEntryByKey,
      ),
    [questionsWithOptions, answers, answerTypeLookup, manualEntryByKey],
  )

  const progress = useMemo(
    () => getFormFillProgress(visibleQuestions, answers, answerTypeLookup, manualEntryByKey),
    [visibleQuestions, answers, answerTypeLookup, manualEntryByKey],
  )

  const hiddenEkiciQuestions = useMemo(
    () => allOturumQuestions.filter(isEkiciProducerQuestion),
    [allOturumQuestions],
  )

  const draftQuestionsToSubmit = useMemo(
    () =>
      sortSurveyFillQuestions(
        getDraftQuestionsToSubmit(
          [...visibleQuestions, ...hiddenEkiciQuestions],
          answers,
          initialAnswers,
          answerTypeLookup,
          manualEntryByKey,
        ),
      ),
    [
      visibleQuestions,
      hiddenEkiciQuestions,
      answers,
      initialAnswers,
      answerTypeLookup,
      manualEntryByKey,
    ],
  )

  const ekiciOptions = useMemo(
    () =>
      (ekicilerQuery.data ?? [])
        .filter((ekici) => isEkiciActive(ekici))
        .map((ekici) => ({
          key: ekici.id,
          value: ekici.id,
          label: getEkiciFullName(ekici),
        })),
    [ekicilerQuery.data],
  )

  const selectedEkici = useMemo(
    () => (ekicilerQuery.data ?? []).find((ekici) => ekici.id === sessionEkiciId) ?? null,
    [ekicilerQuery.data, sessionEkiciId],
  )

  const selectedEkiciName = selectedEkici
    ? getEkiciFullName(selectedEkici)
    : (ekiciOptions.find((option) => option.value === sessionEkiciId)?.label ?? '')
  const showStickyEkiciBar = Boolean(
    sessionEkiciId && selectedEkiciName && selectedEkiciName !== '—',
  )

  const isSelectedEkiciPassive = selectedEkici != null && !isEkiciActive(selectedEkici)

  const isSelectedEkiciSurveyCompleted = useMemo(
    () =>
      Boolean(sessionEkiciId && fillOturum && !oturumQuery.isLoading) &&
      isAnketTamamlandiForEkici(fillOturum),
    [sessionEkiciId, fillOturum, oturumQuery.isLoading],
  )
  const displayedSurveyYear = isSurveyFillYear(oturumQuery.data?.anketYili)
    ? oturumQuery.data.anketYili
    : null
  const surveyYearLabel = displayedSurveyYear != null ? `${displayedSurveyYear} anketi` : null
  const surveyEditLocked = isSelectedEkiciSurveyCompleted && !allowCompletedEdit

  const mintikaId = useMemo(
    () =>
      resolveSurveyFillMintikaId({
        oturumMintikaId: oturumQuery.data?.mintikaId,
        ekiciMintikaId: selectedEkici?.mintikaId,
        userMintikaId: authUser?.mintikaId ?? currentUserQuery.data?.mintikaId,
      }),
    [
      oturumQuery.data?.mintikaId,
      selectedEkici?.mintikaId,
      authUser?.mintikaId,
      currentUserQuery.data?.mintikaId,
    ],
  )

  const questionsReady = Boolean(sessionEkiciId && oturumQuery.data && !oturumQuery.isLoading)
  const questionsDisabled =
    !questionsReady || isSelectedEkiciPassive || surveyEditLocked
  const showQuestionsLoading =
    questionDefinitionsQuery.isLoading ||
    Boolean(sessionEkiciId && oturumQuery.isLoading)
  const showTamamlanabilir =
    Boolean(fillOturum?.tamamlanabilir) &&
    visibleQuestions.length > 0 &&
    !isSelectedEkiciSurveyCompleted

  const geoFilterKey = useMemo(
    () => JSON.stringify(geoCascade.queryParams),
    [geoCascade.queryParams],
  )
  const previousGeoFilterKeyRef = useRef(geoFilterKey)
  const skipNextGeoClearRef = useRef(false)
  const deepLinkBootstrapKeyRef = useRef('')
  const kontratSahibiAutofillSignatureRef = useRef('')

  const kontratSahibiActive = useMemo(
    () => isKontratSahibiSelected(questionsWithOptions, answers),
    [questionsWithOptions, answers],
  )

  const kontratSahibiAutofillSignature = useMemo(() => {
    if (!kontratSahibiActive) return 'inactive'
    if (!selectedEkici) return 'active:no-ekici'

    const optionsFingerprint = questionsWithOptions
      .filter((question) => resolveKontratSahibiFieldKind(question) != null)
      .map((question) => {
        const optionIds = (question.altSecenekler ?? []).map((option) => option.id).join(',')
        return `${getQuestionKey(question)}:${optionIds}`
      })
      .join(';')

    return [
      'active',
      selectedEkici.id,
      selectedEkici.cinsiyet ?? '',
      selectedEkici.dogumTarihi ?? '',
      selectedEkici.adi,
      selectedEkici.soyad,
      optionsFingerprint,
    ].join('|')
  }, [kontratSahibiActive, questionsWithOptions, selectedEkici])

  const scopedInitialGeoFilters = useMemo(() => {
    if (!initialGeoFilters) return null
    const mintikaId = initialGeoFilters.mintikaId
    if (
      mintikaId != null &&
      assignedMintikaIds.length > 0 &&
      !assignedMintikaIds.includes(mintikaId)
    ) {
      return { ...initialGeoFilters, mintikaId: undefined }
    }
    return initialGeoFilters
  }, [assignedMintikaIds, initialGeoFilters])

  const deepLinkBootstrapKey = useMemo(
    () =>
      JSON.stringify({
        baslikId,
        sablonId,
        initialEkiciId,
        scopedInitialGeoFilters,
      }),
    [baslikId, sablonId, initialEkiciId, scopedInitialGeoFilters],
  )

  useEffect(() => {
    setSessionEkiciId(null)
    setAnswers({})
    setInitialAnswers({})
    setManualEntryByKey({})
    setLockedAnswerKeys({})
    kontratSahibiAutofillSignatureRef.current = ''
    setFieldErrors({})
    setUnansweredOptional([])
    setOptionalConfirmOpen(false)
    setSubmitError('')
    setSuccessModalOpen(false)
    deepLinkBootstrapKeyRef.current = ''

    if (!scopedInitialGeoFilters) {
      skipNextGeoClearRef.current = true
      geoCascade.resetToScopedDefaults()
    }
  }, [baslikId, scopedInitialGeoFilters, geoCascade.resetToScopedDefaults])

  useEffect(() => {
    if (!scopedInitialGeoFilters || !cografiFiltreQuery.data) return
    if (deepLinkBootstrapKeyRef.current === deepLinkBootstrapKey) return

    skipNextGeoClearRef.current = true
    geoCascade.applyFromQueryParams(scopedInitialGeoFilters)
    deepLinkBootstrapKeyRef.current = deepLinkBootstrapKey
  }, [
    scopedInitialGeoFilters,
    cografiFiltreQuery.data,
    deepLinkBootstrapKey,
    geoCascade.applyFromQueryParams,
  ])

  useEffect(() => {
    if (!initialEkiciId || ekicilerQuery.isLoading) return

    const ekiciExists = (ekicilerQuery.data ?? []).some((ekici) => ekici.id === initialEkiciId)
    if (ekiciExists) {
      setSessionEkiciId(initialEkiciId)
    }
  }, [
    initialEkiciId,
    ekicilerQuery.isLoading,
    ekicilerQuery.data,
    deepLinkBootstrapKey,
  ])

  useEffect(() => {
    if (previousGeoFilterKeyRef.current === geoFilterKey) return
    previousGeoFilterKeyRef.current = geoFilterKey

    if (skipNextGeoClearRef.current) {
      skipNextGeoClearRef.current = false
      return
    }

    setSessionEkiciId(null)
    setAnswers({})
    setInitialAnswers({})
    setManualEntryByKey({})
    setLockedAnswerKeys({})
    kontratSahibiAutofillSignatureRef.current = ''
    setFieldErrors({})
    setUnansweredOptional([])
    setOptionalConfirmOpen(false)
    setSubmitError('')
  }, [geoFilterKey])

  useEffect(() => {
    if (sessionEkiciId) {
      if (!fillOturum) return
      const questions = sortOturumQuestionsForFill(getAllOturumQuestions(fillOturum))
      if (questions.length === 0) return

      const nextAnswers = buildInitialAnswersMap(questions, sessionEkiciId, answerTypeLookup)
      const manualKeys = detectInitialManualEntryKeys(questions, nextAnswers)
      const answersWithManual = applyManualEntryInitialAnswers(questions, nextAnswers, manualKeys)
      setManualEntryByKey(manualKeys)
      setLockedAnswerKeys({})
      kontratSahibiAutofillSignatureRef.current = ''
      setAnswers(answersWithManual)
      setInitialAnswers(answersWithManual)
      setFieldErrors({})
      setUnansweredOptional([])
      setOptionalConfirmOpen(false)
      setSubmitError('')
      return
    }

    if (templateQuestions.length === 0) return

    const nextAnswers = buildInitialAnswersMap(templateQuestions, null, answerTypeLookup)
    const manualKeys = detectInitialManualEntryKeys(templateQuestions, nextAnswers)
    const answersWithManual = applyManualEntryInitialAnswers(templateQuestions, nextAnswers, manualKeys)
    setManualEntryByKey(manualKeys)
    setLockedAnswerKeys({})
    kontratSahibiAutofillSignatureRef.current = ''
    setAnswers(answersWithManual)
    setInitialAnswers(answersWithManual)
    setFieldErrors({})
    setUnansweredOptional([])
    setOptionalConfirmOpen(false)
    setSubmitError('')
  }, [
    oturumQuery.dataUpdatedAt,
    sessionEkiciId,
    fillOturum,
    answerTypeLookup,
    templateQuestions,
  ])

  useEffect(() => {
    if (allowCompletedEdit) {
      setLockedAnswerKeys((prev) => (Object.keys(prev).length === 0 ? prev : {}))
      return
    }

    if (kontratSahibiAutofillSignatureRef.current === kontratSahibiAutofillSignature) return
    kontratSahibiAutofillSignatureRef.current = kontratSahibiAutofillSignature

    const targetKeys = collectKontratSahibiTargetKeys(questionsWithOptions)

    if (!kontratSahibiActive || !selectedEkici) {
      setLockedAnswerKeys((prev) => (Object.keys(prev).length === 0 ? prev : {}))

      if (!kontratSahibiActive && targetKeys.length > 0) {
        setAnswers((prev) => {
          let changed = false
          const next = { ...prev }
          for (const key of targetKeys) {
            if (key in next) {
              delete next[key]
              changed = true
            }
          }
          return changed ? next : prev
        })
        setManualEntryByKey((prev) => {
          let changed = false
          const next = { ...prev }
          for (const key of targetKeys) {
            if (next[key]) {
              delete next[key]
              changed = true
            }
          }
          return changed ? next : prev
        })
      }
      return
    }

    const autofill = buildKontratSahibiAutofill(questionsWithOptions, selectedEkici)

    setAnswers((prev) => {
      let changed = false
      const next = { ...prev }
      for (const [key, value] of Object.entries(autofill.answers)) {
        if (next[key] !== value) {
          next[key] = value
          changed = true
        }
      }
      return changed ? next : prev
    })

    setLockedAnswerKeys(autofill.lockedKeys)

    setManualEntryByKey((prev) => {
      let changed = false
      const next = { ...prev }
      for (const key of Object.keys(autofill.lockedKeys)) {
        if (next[key]) {
          delete next[key]
          changed = true
        }
      }
      return changed ? next : prev
    })
  }, [
    allowCompletedEdit,
    kontratSahibiActive,
    kontratSahibiAutofillSignature,
    questionsWithOptions,
    selectedEkici,
  ])

  const handleRefresh = () => {
    void oturumQuery.refetch()
    onRefreshSablonlar?.()
    void cografiFiltreQuery.refetch()
    void ekicilerQuery.refetch()
    void questionDefinitionsQuery.refetch()
  }

  const handleEkiciChange = (value: string) => {
    setSessionEkiciId(value || null)
    setAnswers({})
    setInitialAnswers({})
    setManualEntryByKey({})
    setLockedAnswerKeys({})
    kontratSahibiAutofillSignatureRef.current = ''
    setFieldErrors({})
    setUnansweredOptional([])
    setOptionalConfirmOpen(false)
    setSubmitError('')
  }

  const collectUnansweredOptional = () =>
    listUnansweredOptionalQuestions(
      visibleQuestions,
      answers,
      answerTypeLookup,
      manualEntryByKey,
    ).map((item) => {
      const question = visibleQuestions.find((entry) => getQuestionKey(entry) === item.key)
      const displayNumber = question
        ? getQuestionDisplayNumber(visibleQuestions, question)
        : undefined
      return {
        ...item,
        label:
          displayNumber != null ? `Soru ${displayNumber}: ${item.label}` : item.label,
      }
    })

  const scrollToQuestion = (key: string) => {
    const question = visibleQuestions.find((item) => getQuestionKey(item) === key)
    const fieldKey = question ? getQuestionFieldKey(question) : key
    requestAnimationFrame(() => {
      document
        .getElementById(`survey-fill-question-${fieldKey}`)
        ?.scrollIntoView({ behavior: 'smooth', block: 'center' })
    })
  }

  const handleAnswerChange = (key: string, value: string) => {
    setAnswers((prev) => ({ ...prev, [key]: value }))
    const question = visibleQuestions.find((item) => getQuestionKey(item) === key)
    const minOneError =
      question && isBakmaklaYukumluBireySayisi(question) && value.trim()
        ? validateSurveyFillAnswer(
            question,
            value,
            answerTypeLookup,
            manualEntryByKey[key] ?? false,
          )
        : undefined
    setFieldErrors((prev) => {
      if (minOneError) return { ...prev, [key]: minOneError }
      if (!prev[key]) return prev
      const next = { ...prev }
      delete next[key]
      return next
    })
    if (submitError) setSubmitError('')
    setUnansweredOptional((prev) => {
      if (!prev.some((item) => item.key === key)) return prev
      if (!question) return prev.filter((item) => item.key !== key)
      const answered = isQuestionAnswered(
        question,
        value,
        answerTypeLookup,
        manualEntryByKey[key] ?? false,
      )
      return answered ? prev.filter((item) => item.key !== key) : prev
    })
  }

  const handleEnableManualEntry = (key: string) => {
    setManualEntryByKey((prev) => ({ ...prev, [key]: true }))
    setAnswers((prev) => ({ ...prev, [key]: '' }))
    setFieldErrors((prev) => {
      if (!prev[key]) return prev
      const next = { ...prev }
      delete next[key]
      return next
    })
  }

  const handleDisableManualEntry = (key: string) => {
    setManualEntryByKey((prev) => ({ ...prev, [key]: false }))
    setAnswers((prev) => ({ ...prev, [key]: '' }))
    setFieldErrors((prev) => {
      if (!prev[key]) return prev
      const next = { ...prev }
      delete next[key]
      return next
    })
  }

  const handleExportQuestionsExcel = () => {
    if (questionsWithOptions.length === 0) return

    exportSurveyFillQuestionsToExcel(sortSurveyFillQuestions(questionsWithOptions), {
      answers,
      answerTypeLookup,
      manualEntryByKey,
      ekiciAdi: selectedEkici ? getEkiciFullName(selectedEkici) : undefined,
      anketAdi: baslikAdi,
      sablonAdi,
    })
  }

  const handleSaveAnswers = (
    mode: 'full' | 'draft',
    options?: { skipOptionalConfirm?: boolean },
  ) => {
    if (ownSurveyYearMissing || (useOwnCevapEndpoint && !isSurveyFillYear(ownSurveyYear))) {
      setSubmitError(OWN_SURVEY_YEAR_REQUIRED_MESSAGE)
      return
    }

    if (!canSubmit || !sessionEkiciId) {
      setSubmitError('Cevapları kaydetmek için önce ekici seçin.')
      return
    }

    if (isSelectedEkiciPassive) {
      setSubmitError(
        'Seçtiğiniz ekici pasif durumda. Anket kaydı yapılamaz; ekiciyi aktif hale getirin veya başka bir ekici seçin.',
      )
      return
    }

    if (surveyEditLocked) {
      setSubmitError(
        'Bu ekici için anket tamamlandı. Lütfen başka bir ekici seçin.',
      )
      return
    }

    if (sablonId <= 0) {
      setSubmitError('Bu anket için kayıt şablonu bulunamadı.')
      return
    }

    const optionalUnanswered = collectUnansweredOptional()
    setUnansweredOptional(optionalUnanswered)

    if (mode === 'full') {
      const validationErrors = validateSurveyFillAnswers(
        visibleQuestions,
        answers,
        answerTypeLookup,
        manualEntryByKey,
      )
      if (Object.keys(validationErrors).length > 0) {
        setFieldErrors(validationErrors)
        setSubmitError(buildRequiredAnswersSubmitError(Object.keys(validationErrors).length))

        const firstInvalidQuestion = visibleQuestions.find(
          (question) => validationErrors[getQuestionKey(question)],
        )
        if (firstInvalidQuestion) {
          scrollToQuestion(getQuestionKey(firstInvalidQuestion))
        }
        return
      }
    }

    const questionsToSubmit =
      mode === 'draft'
        ? draftQuestionsToSubmit
        : sortSurveyFillQuestions(
            getQuestionsToSubmit(
              [...visibleQuestions, ...hiddenEkiciQuestions],
              answers,
              initialAnswers,
            ),
          )

    if (questionsToSubmit.length === 0) {
      setSubmitError(
        mode === 'draft'
          ? 'Taslak olarak kaydedilecek yeni cevap bulunmuyor.'
          : 'Kaydedilecek yeni cevap bulunmuyor.',
      )
      return
    }

    if (mintikaId == null) {
      setSubmitError(
        'Mıntıka bilgisi bulunamadı. Seçilen ekici veya kullanıcı hesabına mıntıka atanmış olmalıdır.',
      )
      return
    }

    if (
      mode === 'full' &&
      !options?.skipOptionalConfirm &&
      optionalUnanswered.length > 0
    ) {
      setFieldErrors({})
      setSubmitError('')
      setOptionalConfirmOpen(true)
      return
    }

    setFieldErrors({})
    setSubmitError('')
    setOptionalConfirmOpen(false)

    const payloads = questionsToSubmit.map((question) =>
      buildAnketYanitCevapRequest(
        effectiveBaslikId,
        sablonId,
        sessionEkiciId,
        mintikaId,
        question,
        answers[getQuestionKey(question)] ?? '',
        answerTypeLookup,
        manualEntryByKey[getQuestionKey(question)] ?? false,
      ),
    )

    const savedCount = questionsToSubmit.length
    const screenYear = isSurveyFillYear(oturumQuery.data?.anketYili)
      ? oturumQuery.data.anketYili
      : ownSurveyYear

    const onSaved = (response?: { anketYili?: number }) => {
      if (
        useOwnCevapEndpoint &&
        isSurveyFillYear(response?.anketYili) &&
        response.anketYili !== screenYear
      ) {
        setOwnSurveyYear(response.anketYili)
      }
      setLastSavedCount(savedCount)
      setInitialAnswers({ ...answers })
      setSuccessModalVariant(mode)
      setSuccessModalOpen(true)
    }
    const onSaveError = (error: unknown) => setSubmitError(getErrorMessage(error))

    if (useOwnCevapEndpoint) {
      if (!isSurveyFillYear(ownSurveyYear)) {
        setSubmitError(OWN_SURVEY_YEAR_REQUIRED_MESSAGE)
        return
      }
      submitOwnCevaplar.mutate(
        { payloads, yil: ownSurveyYear },
        { onSuccess: onSaved, onError: onSaveError },
      )
      return
    }

    submitCevapBatch.mutate(payloads, {
      onSuccess: () => onSaved(),
      onError: onSaveError,
    })
  }

  const handleSubmitAnswers = () => handleSaveAnswers('full')

  const handleSaveDraft = () => handleSaveAnswers('draft')

  const handleGoToOptionalQuestion = (key: string) => {
    setOptionalConfirmOpen(false)
    scrollToQuestion(key)
  }

  const handleSaveAnyway = () => {
    handleSaveAnswers('full', { skipOptionalConfirm: true })
  }

  const renderQuestions = () => {
    if (showQuestionsLoading) {
      return (
        <div className="space-y-4">
          {Array.from({ length: 3 }).map((_, index) => (
            <Skeleton key={index} className="h-32 w-full rounded-xl" />
          ))}
        </div>
      )
    }

    if (ownSurveyYearMissing) {
      return (
        <EmptyState
          compact
          title="Anket yılı belirtilmedi"
          description={OWN_SURVEY_YEAR_REQUIRED_MESSAGE}
        />
      )
    }

    if (questionDefinitionsQuery.isError) {
      return (
        <ErrorState
          error={questionDefinitionsQuery.error}
          title="Anket soruları yüklenemedi"
          onRetry={() => void questionDefinitionsQuery.refetch()}
          compact
        />
      )
    }

    if (sessionEkiciId && oturumQuery.isError) {
      if (!useOwnCevapEndpoint && isAnketCevapNotFoundError(oturumQuery.error)) {
        if (templateQuestions.length > 0) {
          return renderQuestionFields()
        }

        return (
          <EmptyState
            compact
            title="Soru yok"
            description="Bu ekici ve anket için görüntülenecek soru bulunmuyor."
          />
        )
      }

      return (
        <ErrorState
          error={oturumQuery.error}
          title="Anket oturumu yüklenemedi"
          onRetry={handleRefresh}
          compact
        />
      )
    }

    if (sessionEkiciId && surveyEditLocked) {
      return (
        <EmptyState
          compact
          title="Anket tamamlandı"
          description="Bu ekici için anket tamamlandı. Lütfen başka bir ekici seçin."
        />
      )
    }

    if (visibleQuestions.length === 0) {
      if (sessionEkiciId && fillOturum?.tamamlanabilir) {
        return (
          <EmptyState
            compact
            title="Anket tamamlandı"
            description="Bu ekici için bu anketin tüm soruları yanıtlanmış."
          />
        )
      }

      return (
        <EmptyState
          compact
          title="Soru yok"
          description={
            sessionEkiciId
              ? 'Bu ekici ve anket için görüntülenecek soru bulunmuyor.'
              : 'Bu anket için tanımlı soru bulunmuyor.'
          }
        />
      )
    }

    return renderQuestionFields()
  }

  const renderQuestionFields = () => (
    <div className="space-y-4">
      {!sessionEkiciId && (
        <p className="flex items-center gap-2 text-sm text-muted">
          <Info className="h-4 w-4 shrink-0" aria-hidden />
          <span className="underline">Soruları doldurmak için yukarıdan ekici seçin.</span>
        </p>
      )}

      {visibleQuestions.map((question) => {
        const key = getQuestionKey(question)

        return (
          <SurveyFillQuestionField
            key={getQuestionFieldKey(question)}
            question={question}
            displayNumber={getQuestionDisplayNumber(visibleQuestions, question)}
            value={answers[key] ?? ''}
            error={fieldErrors[key]}
            warning={
              unansweredOptional.some((item) => item.key === key)
                ? 'Bu soru boş bırakıldı .'
                : undefined
            }
            onChange={(value) => handleAnswerChange(key, value)}
            selectLoading={altSeceneklerQuery.isLoading}
            answerTypeLookup={answerTypeLookup}
            disabled={questionsDisabled}
            locked={lockedAnswerKeys[key] ?? false}
            useManualEntry={manualEntryByKey[key] ?? false}
            onEnableManualEntry={() => handleEnableManualEntry(key)}
            onDisableManualEntry={() => handleDisableManualEntry(key)}
            answerUnitsById={answerUnitsById}
          />
        )
      })}
    </div>
  )

  return (
    <>
      <div className="border-t border-border">
        <div className="space-y-4 px-5 py-5">
          {cografiFiltreQuery.isError && (
            <ErrorState
              error={cografiFiltreQuery.error}
              title="Coğrafi filtreler yüklenemedi"
              onRetry={() => void cografiFiltreQuery.refetch()}
              compact
            />
          )}

          {cografiFiltreQuery.isLoading ? (
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5">
              {Array.from({ length: 5 }).map((_, index) => (
                <Skeleton key={index} className="h-11 w-full rounded-lg" />
              ))}
            </div>
          ) : (
            <CografiFiltreFields
              values={geoCascade.values}
              selectOptions={geoCascade.selectOptions}
              lockedLevels={geoCascade.lockedLevels}
              onMenseiChange={geoCascade.setMenseiId}
              onBolgeChange={geoCascade.setBolgeId}
              onMintikaChange={geoCascade.setMintikaId}
              onAlimNoktasiChange={geoCascade.setAlimNoktasiId}
              onKoyChange={geoCascade.setKoyId}
            />
          )}

          {ekicilerQuery.isError && (
            <ErrorState
              error={ekicilerQuery.error}
              title="Ekici listesi yüklenemedi"
              onRetry={() => void ekicilerQuery.refetch()}
              compact
            />
          )}

          {mintikaAssignmentLoading || cografiFiltreQuery.isLoading || ekicilerQuery.isLoading ? (
            <Skeleton className="h-11 w-full rounded-lg" />
          ) : (
            <div className="space-y-1">
              <SearchableSelect
                label="Ekici"
                value={sessionEkiciId ?? ''}
                onChange={handleEkiciChange}
                options={ekiciOptions}
                disabled={!canLoadMintikam || !ekicilerEnabled}
                placeholder="Ad veya soyad ile ekici ara..."
                emptyMessage={
                  !canLoadMintikam
                    ? 'Atanmış mıntıka bulunamadı'
                    : geoCascade.queryParams.koyId
                      ? 'Seçilen köyde ekici bulunamadı'
                      : geoCascade.queryParams.alimNoktasiId
                        ? 'Seçilen alım noktasında ekici bulunamadı'
                        : 'Eşleşen ekici bulunamadı'
                }
              />
              {surveyYearLabel && (
                <p className="text-sm font-semibold text-primary-800">{surveyYearLabel}</p>
              )}
            </div>
          )}

          {ownSurveyYearMissing && sessionEkiciId && (
            <p
              className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700"
              role="alert"
            >
              {OWN_SURVEY_YEAR_REQUIRED_MESSAGE}
            </p>
          )}

          {isSelectedEkiciPassive && selectedEkici && (
            <div
              className="flex items-start gap-3 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900"
              role="alert"
            >
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden />
              <p>
                <span className="font-medium">{getEkiciFullName(selectedEkici)}</span> pasif
                durumda. Bu ekici için anket doldurulamaz. Ekiciyi aktif hale getirin veya
                listeden başka bir ekici seçin.
              </p>
            </div>
          )}

          {surveyEditLocked && selectedEkici && !isSelectedEkiciPassive && (
            <div
              className="flex items-start gap-3 rounded-xl border border-sky-200 bg-sky-50 px-4 py-3 text-sm text-sky-900"
              role="alert"
            >
              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" aria-hidden />
              <p>
                <span className="font-medium">{getEkiciFullName(selectedEkici)}</span> için bu
                anket tamamlandı. Lütfen başka bir ekici seçin.
              </p>
            </div>
          )}
        </div>

        {showStickyEkiciBar && (
          <div
            className="sticky -top-4 z-30 border-y border-primary-200/80 bg-primary-50 px-5 py-3 shadow-sm md:-top-6 lg:-top-8"
            aria-live="polite"
          >
            <div className="flex min-w-0 items-center gap-3">
              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-primary-100 text-primary-700">
                <User className="h-4 w-4" aria-hidden />
              </div>
              <div className="min-w-0">
                <p className="text-xs font-medium text-primary-700">Doldurulan ekici</p>
                <p className="truncate text-base font-semibold text-foreground">
                  {selectedEkiciName}
                </p>
                {surveyYearLabel && (
                  <p className="text-sm font-medium text-primary-800">{surveyYearLabel}</p>
                )}
              </div>
            </div>
          </div>
        )}

        {questionsWithOptions.length > 0 && !surveyEditLocked && (
          <div
            className={
              showStickyEkiciBar
                ? 'flex flex-col gap-3 px-5 py-4 sm:flex-row sm:items-center sm:justify-between'
                : 'flex flex-col gap-3 border-t border-border px-5 py-4 sm:flex-row sm:items-center sm:justify-between'
            }
          >
            {sessionEkiciId && !oturumQuery.isError && (
              <p className="text-sm text-muted">
                Doldurulan:{' '}
                <span className="font-medium text-foreground">
                  {progress.answered} / {progress.total}
                </span>{' '}
                soru
              </p>
            )}
            <Button
              variant="outline"
              size="sm"
              className="w-full border-green-600 bg-transparent text-green-700 hover:bg-green-50 sm:ml-auto sm:w-auto"
              onClick={handleExportQuestionsExcel}
            >
              <FileSpreadsheet className="h-4 w-4" aria-hidden />
              Soruları Excel'e Aktar
            </Button>
          </div>
        )}

        {showTamamlanabilir && (
          <div className="mx-5 mb-4 flex items-start gap-3 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800">
            <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
            <p>Tüm zorunlu sorular yanıtlandı. Anket tamamlanabilir durumda.</p>
          </div>
        )}

        <div className="space-y-4 px-5 pb-5">{renderQuestions()}</div>

        <div className="rounded-b-xl border-t border-border bg-surface/60 px-5 py-4">
          {submitError && (
            <p
              className="mb-3 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700"
              role="alert"
            >
              {submitError}
            </p>
          )}

          <div className="flex flex-wrap justify-end gap-2">
            <Button
              variant="outline"
              onClick={handleSaveDraft}
              disabled={
                !canSubmit ||
                !sessionEkiciId ||
                ownSurveyYearMissing ||
                isSelectedEkiciPassive ||
                surveyEditLocked ||
                draftQuestionsToSubmit.length === 0
              }
              loading={savePending || oturumQuery.isFetching}
            >
              <FilePen className="h-4 w-4" />
              Cevaplanan soruları taslağa kaydet
            </Button>
            <Button
              onClick={handleSubmitAnswers}
              disabled={
                !canSubmit ||
                !sessionEkiciId ||
                ownSurveyYearMissing ||
                isSelectedEkiciPassive ||
                surveyEditLocked
              }
              loading={savePending || oturumQuery.isFetching}
            >
              <Save className="h-4 w-4" />
              Cevapları Kaydet
            </Button>
          </div>
        </div>
      </div>
      <SurveyFillOptionalConfirmModal
        open={optionalConfirmOpen}
        questions={unansweredOptional}
        saving={savePending}
        onClose={() => setOptionalConfirmOpen(false)}
        onSaveAnyway={handleSaveAnyway}
        onGoToQuestion={handleGoToOptionalQuestion}
      />
      <SurveyFillSuccessModal
        open={successModalOpen}
        onClose={() => setSuccessModalOpen(false)}
        answeredCount={lastSavedCount}
        variant={successModalVariant}
        unansweredOptional={unansweredOptional}
      />
    </>
  )
}
