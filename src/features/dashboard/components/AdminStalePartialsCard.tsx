import { useMemo, useState } from 'react'
import { CheckCircle2, CircleAlert, Search } from 'lucide-react'
import { Card } from '@/components/ui/Card'
import { Input } from '@/components/ui/Input'
import { EmptyState } from '@/components/feedback/EmptyState'
import { ErrorState } from '@/components/feedback/ErrorState'
import { isAppError } from '@/lib/api/api-error'
import { useYarimFormUyarisi } from '@/features/survey-responses/hooks/use-survey-responses'
import type { AnketCevapOzetItem } from '@/features/survey-responses/types/survey-response.types'
import {
  getOzetKullaniciAdi,
  getOzetSurveyName,
} from '@/features/survey-responses/types/survey-response.types'
import type { YarimFormUyarisiKayit } from '@/features/survey-responses/types/yarim-form-uyarisi.types'
import { UnansweredQuestionsWarning } from './UnansweredQuestionsWarning'
import { useStalePartialUnanswered } from '../hooks/use-stale-partial-unanswered'
import {
  formatRelativeSonIslem,
  getDaysSinceSonIslem,
  selectOwnStalePartialSurveys,
} from '../utils/user-dashboard-survey-groups'

const LIST_LIMIT = 10

interface StalePartialDisplayRow {
  id: string
  kullaniciAdi: string
  ekiciAd: string
  ekiciSoyad: string
  anketAdi: string
  mintikaAdi: string
  eksikSorular: string[]
  unansweredCount: number
  sonIslemTarihi: string
  beklemeGunu: number | null
  usesDetail: boolean
}

interface AdminStalePartialsCardProps {
  /** Doluysa liste `/api/AnketCevap/kullanici/{id}` özetinden, yalnızca oturum sahibinin kayıtlarından gelir. */
  ownSurveys?: AnketCevapOzetItem[]
  ownLoading?: boolean
  ownError?: unknown
  onOwnRetry?: () => void
}

function ekiciAdi(row: Pick<StalePartialDisplayRow, 'ekiciAd' | 'ekiciSoyad'>): string {
  return [row.ekiciAd, row.ekiciSoyad].filter(Boolean).join(' ').trim() || '—'
}

function matchesSearch(row: StalePartialDisplayRow, query: string, questions: string[]): boolean {
  const haystack = [
    row.kullaniciAdi,
    row.ekiciAd,
    row.ekiciSoyad,
    ekiciAdi(row),
    row.anketAdi,
    row.mintikaAdi,
    ...questions,
  ]
    .join(' ')
    .toLocaleLowerCase('tr-TR')
  return haystack.includes(query)
}

function toAdminRow(row: YarimFormUyarisiKayit): StalePartialDisplayRow {
  return {
    id: row.id,
    kullaniciAdi: row.kullaniciAdi,
    ekiciAd: row.ekiciAd,
    ekiciSoyad: row.ekiciSoyad,
    anketAdi: row.anketAdi,
    mintikaAdi: row.mintikaAdi,
    eksikSorular: row.eksikSorular,
    unansweredCount: row.yanitlanmayanSoruSayisi,
    sonIslemTarihi: row.sonIslemTarihi,
    beklemeGunu: row.beklemeGunu,
    usesDetail: false,
  }
}

function toOwnRow(item: AnketCevapOzetItem): StalePartialDisplayRow {
  return {
    id: item.id,
    kullaniciAdi: getOzetKullaniciAdi(item),
    ekiciAd: item.ekiciAd,
    ekiciSoyad: item.ekiciSoyad,
    anketAdi: getOzetSurveyName(item),
    mintikaAdi: item.mintikaAdi,
    eksikSorular: [],
    unansweredCount: item.yanitlanmayanSoruSayisi,
    sonIslemTarihi: item.sonIslemTarihi,
    beklemeGunu: getDaysSinceSonIslem(item.sonIslemTarihi),
    usesDetail: true,
  }
}

export function AdminStalePartialsCard({
  ownSurveys,
  ownLoading = false,
  ownError = null,
  onOwnRetry,
}: AdminStalePartialsCardProps = {}) {
  const [showAll, setShowAll] = useState(false)
  const [search, setSearch] = useState('')
  const isOwnScope = ownSurveys !== undefined
  const uyarisiQuery = useYarimFormUyarisi(!isOwnScope)
  const ownStaleSurveys = useMemo(
    () => (isOwnScope ? selectOwnStalePartialSurveys(ownSurveys) : []),
    [isOwnScope, ownSurveys],
  )
  const unansweredByRow = useStalePartialUnanswered(
    ownStaleSurveys,
    isOwnScope && !ownLoading && ownStaleSurveys.length > 0,
  )
  const rows = useMemo(
    () => (isOwnScope ? ownStaleSurveys.map(toOwnRow) : (uyarisiQuery.data?.kayitlar ?? []).map(toAdminRow)),
    [isOwnScope, ownStaleSurveys, uyarisiQuery.data?.kayitlar],
  )
  const staleCount = isOwnScope ? rows.length : (uyarisiQuery.data?.adet ?? 0)
  const isLoading = isOwnScope ? ownLoading : uyarisiQuery.isLoading
  const isError = isOwnScope ? Boolean(ownError) : uyarisiQuery.isError
  const error = isOwnScope ? ownError : uyarisiQuery.error
  const onRetry = isOwnScope ? onOwnRetry : () => void uyarisiQuery.refetch()
  const searchQuery = search.trim().toLocaleLowerCase('tr-TR')
  const filteredRows = useMemo(
    () =>
      searchQuery
        ? rows.filter((row) =>
            matchesSearch(
              row,
              searchQuery,
              row.usesDetail
                ? (unansweredByRow.get(row.id)?.questions ?? row.eksikSorular)
                : row.eksikSorular,
            ),
          )
        : rows,
    [rows, searchQuery, unansweredByRow],
  )
  const hasMore = filteredRows.length > LIST_LIMIT
  const visibleRows = showAll || !hasMore ? filteredRows : filteredRows.slice(0, LIST_LIMIT)
  const missingMintika =
    uyarisiQuery.isError && isAppError(uyarisiQuery.error) && uyarisiQuery.error.status === 400

  return (
    <Card
      className="border-orange-200/80 bg-orange-50/15"
      title="Yarım form uyarısı"
      description={
        isOwnScope
          ? 'Bir haftadan uzun süredir güncellenmeyen yarım kayıtlarınız'
          : 'Bir haftadan uzun süredir güncellenmeyen yarım kayıtlar'
      }
      accent
    >
      {isLoading ? (
        <p className="text-sm text-muted">Yarım formlar yükleniyor…</p>
      ) : missingMintika ? (
        <EmptyState
          compact
          icon={CircleAlert}
          title="Yarım form uyarısı gösterilemedi"
          description="Tanımlı mıntıka bulunamadı."
        />
      ) : isError ? (
        <ErrorState
          error={error}
          title="Yarım form uyarısı yüklenemedi"
          onRetry={onRetry}
          compact
        />
      ) : rows.length > 0 ? (
        <div className="space-y-3">
          <div
            className="flex items-start gap-2 rounded-lg border border-orange-200 bg-orange-50 px-3 py-2.5 text-sm text-orange-900"
            role="status"
          >
            <CircleAlert className="mt-0.5 h-4 w-4 shrink-0" aria-hidden />
            <p>
              <span className="font-semibold">{staleCount.toLocaleString('tr-TR')} form</span> bir
              haftadan uzun süredir yarım — hangi soruların boş kaldığı aşağıda.
            </p>
          </div>

          <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
            <div className="relative min-w-0 w-full sm:max-w-md">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" />
              <Input
                type="search"
                className="!h-10 pl-9"
                placeholder="Kullanıcı, ekici, anket veya mıntıka ara"
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                aria-label="Yarım form ara"
              />
            </div>
            {hasMore ? (
              <label className="flex shrink-0 items-center gap-2 text-xs text-muted">
                Göster
                <select
                  className="rounded-md border border-orange-200 bg-white px-2 py-1 text-sm text-foreground"
                  value={showAll ? 'all' : '10'}
                  onChange={(event) => setShowAll(event.target.value === 'all')}
                >
                  <option value="10">İlk 10</option>
                  <option value="all">Tümü ({filteredRows.length.toLocaleString('tr-TR')})</option>
                </select>
              </label>
            ) : null}
          </div>

          {filteredRows.length === 0 ? (
            <p className="text-sm text-muted">Aramanızla eşleşen kayıt yok.</p>
          ) : null}

          {filteredRows.length > 0 ? (
          <div
            className={`-mx-5 overflow-x-auto border-t border-orange-100 ${
              showAll && hasMore ? 'max-h-[28rem] overflow-y-auto' : ''
            }`}
          >
            <table
              className={`app-table app-table-compact min-w-[56rem] ${
                showAll && hasMore ? 'app-table-sticky-header' : ''
              }`}
            >
              <thead>
                <tr>
                  <th>Kullanıcı</th>
                  <th>Ekici</th>
                  <th>Anket</th>
                  <th>Mıntıka</th>
                  <th className="min-w-[16rem]">Eksik sorular</th>
                  <th className="w-36">Son işlem</th>
                  <th className="w-28 text-center">Bekleme</th>
                </tr>
              </thead>
              <tbody>
                {visibleRows.map((row) => (
                  <tr key={row.id} className="app-table-row--in-progress">
                    <td className="font-medium">{row.kullaniciAdi.trim() || '—'}</td>
                    <td>{ekiciAdi(row)}</td>
                    <td>{row.anketAdi.trim() || '—'}</td>
                    <td>{row.mintikaAdi.trim() || '—'}</td>
                    <td>
                      <UnansweredQuestionsWarning
                        questions={row.usesDetail ? undefined : row.eksikSorular}
                        info={row.usesDetail ? unansweredByRow.get(row.id) : undefined}
                        unansweredCount={row.unansweredCount}
                      />
                    </td>
                    <td>{formatRelativeSonIslem(row.sonIslemTarihi)}</td>
                    <td className="text-center">
                      <span className="inline-flex rounded-full bg-orange-100 px-2 py-0.5 text-[11px] font-medium text-orange-800">
                        {row.beklemeGunu != null ? `${row.beklemeGunu} gün` : '—'}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          ) : null}
        </div>
      ) : (
        <EmptyState
          compact
          icon={CheckCircle2}
          title="Eskiyen yarım form yok"
          description="Bir haftadan eski yarım kayıt bulunmuyor."
        />
      )}
    </Card>
  )
}
