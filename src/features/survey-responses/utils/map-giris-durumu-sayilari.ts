import type {
  AnketGirisDurumuSayilari,
  MintikaDolulukSatiri,
} from '../types/survey-response.types'

function asRecord(raw: unknown): Record<string, unknown> {
  return raw && typeof raw === 'object' && !Array.isArray(raw)
    ? (raw as Record<string, unknown>)
    : {}
}

function readCount(raw: unknown): number {
  const value = typeof raw === 'string' ? Number(raw) : raw
  return typeof value === 'number' && Number.isFinite(value) ? Math.max(0, value) : 0
}

function hasOwn(row: Record<string, unknown>, ...keys: string[]): boolean {
  return keys.some((key) => Object.prototype.hasOwnProperty.call(row, key))
}

function readMintikaDoluluk(raw: unknown): MintikaDolulukSatiri[] | null {
  if (!Array.isArray(raw)) return null
  return raw.flatMap((item) => {
    if (!item || typeof item !== 'object') return []
    const row = item as Record<string, unknown>
    const mintikaAdi = String(row.mintikaAdi ?? row.MintikaAdi ?? '').trim()
    if (!mintikaAdi) return []
    return [
      {
        mintikaAdi,
        toplamEkici: readCount(row.toplamEkici ?? row.ToplamEkici),
        tamamlanan: readCount(row.tamamlanan ?? row.Tamamlanan),
        yarimKalan: readCount(row.yarimKalan ?? row.YarimKalan),
        girisYok: readCount(row.girisYok ?? row.GirisYok),
      },
    ]
  })
}

function readOptionalCount(raw: unknown): number | null {
  if (raw === null || raw === undefined || raw === '') return null
  const value = typeof raw === 'string' ? Number(raw) : raw
  return typeof value === 'number' && Number.isFinite(value) ? Math.max(0, value) : null
}

export function mapAnketGirisDurumuSayilari(raw: unknown): AnketGirisDurumuSayilari {
  const row = asRecord(raw)
  const tamamlananAnketSayisi = readCount(
    row.tamamlananAnketSayisi ?? row.TamamlananAnketSayisi,
  )
  const yarimKalanAnketSayisi = readCount(
    row.yarimKalanAnketSayisi ?? row.YarimKalanAnketSayisi,
  )
  const girisYokSayisi = readCount(row.girisYokSayisi ?? row.GirisYokSayisi)
  const ekiciSayisi = readOptionalCount(row.ekiciSayisi ?? row.EkiciSayisi)

  return {
    tamamlananAnketSayisi,
    yarimKalanAnketSayisi,
    girisYokSayisi,
    toplamEkiciSayisi:
      ekiciSayisi ?? tamamlananAnketSayisi + yarimKalanAnketSayisi + girisYokSayisi,
    tutunuOlanEkiciSayisi: hasOwn(row, 'tutunuOlanEkiciSayisi', 'TutunuOlanEkiciSayisi')
      ? readCount(row.tutunuOlanEkiciSayisi ?? row.TutunuOlanEkiciSayisi)
      : null,
    menseiEkiciSayisi: readOptionalCount(row.menseiEkiciSayisi ?? row.MenseiEkiciSayisi),
    bolgeEkiciSayisi: readOptionalCount(row.bolgeEkiciSayisi ?? row.BolgeEkiciSayisi),
    mintikaEkiciSayisi: readOptionalCount(row.mintikaEkiciSayisi ?? row.MintikaEkiciSayisi),
    alimNoktasiEkiciSayisi: readOptionalCount(
      row.alimNoktasiEkiciSayisi ?? row.AlimNoktasiEkiciSayisi,
    ),
    koyEkiciSayisi: readOptionalCount(row.koyEkiciSayisi ?? row.KoyEkiciSayisi),
    bugunTamamlanan: hasOwn(row, 'bugunTamamlanan', 'BugunTamamlanan')
      ? readCount(row.bugunTamamlanan ?? row.BugunTamamlanan)
      : null,
    bugunYarim: hasOwn(row, 'bugunYarim', 'BugunYarim')
      ? readCount(row.bugunYarim ?? row.BugunYarim)
      : null,
    haftaTamamlanan: hasOwn(row, 'haftaTamamlanan', 'HaftaTamamlanan')
      ? readCount(row.haftaTamamlanan ?? row.HaftaTamamlanan)
      : null,
    haftaYarim: hasOwn(row, 'haftaYarim', 'HaftaYarim')
      ? readCount(row.haftaYarim ?? row.HaftaYarim)
      : null,
    mintikaDoluluk: hasOwn(row, 'mintikaDoluluk', 'MintikaDoluluk')
      ? readMintikaDoluluk(row.mintikaDoluluk ?? row.MintikaDoluluk)
      : null,
  }
}
