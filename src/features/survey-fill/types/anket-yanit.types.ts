export interface AnketSablonDto {
  id: number
  adi: string
  baslikId?: number | null
}

export interface AltSecenekOptionDto {
  id: number
  adi: string
  siraNo?: number | null
}

export interface BagliKosul {
  parentSoruId: number
  bagliAltSecenekId: number | null
  bagliKosulTipi: string | null
}

export interface AnketYanitKayitliCevap {
  ustSoruId: number | null
  cevapText: string | null
  cevapAltSecenekId: number | null
  cevapAltSecenekIds?: number[]
  ekiciId: string | null
}

export interface AnketYanitSoruDto {
  soruId: number
  sira: number
  siraNo?: number | null
  soruMetni: string
  altSoruMetni: string | null
  gorunur: boolean
  zorunlu: boolean
  bagliSoru: boolean
  bagliOlduguSoruId?: number | null
  bagliAltSecenekId?: number | null
  bagliKosulTipi?: string | null
  bagliKosullar?: BagliKosul[]
  cevapGirdiTipAdi: string | null
  cevapGirdiTipId: number | null
  secenekGrupId: number | null
  altSecenekler: AltSecenekOptionDto[]
  anketCevapBirimId?: number | null
  anketCevapBirimAdi?: string | null
  yanitlandi: boolean
  cevapText: string | null
  cevapAltSecenekId: number | null
  cevapAltSecenekIds?: number[]
  ekiciId: string | null
  ustSoruCevaplari?: AnketYanitKayitliCevap[]
}

export interface AnketYanitOturumDto {
  ekiciId: string | null
  mintikaId: number | null
  baslikId?: number | null
  baslikAdi?: string | null
  sablonAdi?: string | null
  yanitlananSoruSayisi?: number
  yanitlanmayanSoruSayisi?: number
  toplamGorunurSoruSayisi?: number
  tamamlanabilir: boolean
  /** Sunucunun seçtiği anket yılı. Yeni doldurmada istemci yılı hesaplamaz. */
  anketYili?: number | null
  /** Bu yılda kayıtlı cevap var mı. false ise form boş açılır. */
  yilIcindeCevapVar?: boolean
  sorular: AnketYanitSoruDto[]
}

export interface AnketYanitOturumParams {
  baslikId: number
  sablonId: number
  ekiciId: string
  /**
   * Yalnız Cevapladığım Anketler (`kendi=1`) düzenlemesinde gönderilir.
   * Yeni doldurmada yıl query’ye yazılmaz; sunucu bugünün yılını seçer.
   */
  yil?: number
}

export interface AnketYanitCevapRequest {
  baslikId: number
  sablonId: number
  soruId: number
  ekiciId: string
  mintikaId: number
  cevapText?: string | null
  cevapNumeric?: number | null
  cevapDatetime?: string | null
  cevapAltSecenekId?: number | null
  cevapAltSecenekIds?: number[] | null
  birimId?: number | null
  ustSoruId?: number | null
}

export interface AnketYanitCevapBatchRequest {
  baslikId: number
  sablonId: number
  ekiciId: string
  mintikaId: number
  /**
   * Yalnız `POST /api/AnketYanit/cevap/kendi` gövdesinde.
   * `cevap` ve `cevap/batch` yılı istemciden almaz.
   */
  yil?: number
  cevaplar: AnketYanitCevapBatchItem[]
}

export interface AnketYanitCevapBatchItem {
  soruId: number
  cevapText?: string | null
  cevapNumeric?: number | null
  cevapDatetime?: string | null
  cevapAltSecenekId?: number | null
  cevapAltSecenekIds?: number[] | null
  birimId?: number | null
  ustSoruId?: number | null
}

export interface AnketYanitCevapBatchResponse {
  savedCount: number
  tamamlanabilir?: unknown
  anketYili?: number
}

/** Soru alanı bileşenlerinde kullanılan ortak görünüm modeli. */
export interface SurveyFillSoruView {
  soruId: number
  soruMetni: string
  altSoruMetni?: string | null
  zorunlu: boolean
  bagliSoru?: boolean
  bagliOlduguSoruId?: number | null
  bagliAltSecenekId?: number | null
  bagliKosulTipi?: string | null
  bagliKosullar?: BagliKosul[]
  cevapGirdiTipAdi?: string | null
  cevapGirdiTipId?: number | null
  secenekGrupId?: number | null
  altSecenekler?: AltSecenekOptionDto[]
  anketCevapBirimId?: number | null
  anketCevapBirimAdi?: string | null
  sira?: number | null
  siraNo?: number | null
}
