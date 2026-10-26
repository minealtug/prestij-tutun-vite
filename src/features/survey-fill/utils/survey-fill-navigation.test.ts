import { describe, expect, it } from 'vitest'
import {
  buildSurveyFillDeepLink,
  parseSurveyFillDeepLink,
  readSonIslemCalendarYear,
} from './survey-fill-navigation'

describe('survey fill own-answer edit link', () => {
  it('keeps kendiCevap so Cevapladığım Anketler edits hit /cevap/kendi', () => {
    const href = buildSurveyFillDeepLink({
      baslikId: 8,
      sablonId: 2,
      ekiciId: 'E-1',
      mintikaId: 4,
      duzenle: true,
      kendiCevap: true,
    })

    expect(href).toContain('duzenle=1')
    expect(href).toContain('kendi=1')
    expect(href).not.toContain('yil=')

    const parsed = parseSurveyFillDeepLink(new URLSearchParams(href.split('?')[1]))
    expect(parsed?.kendiCevap).toBe(true)
    expect(parsed?.duzenle).toBe(true)
    expect(parsed?.yil).toBeUndefined()
  })

  it('carries the edited survey calendar year', () => {
    const href = buildSurveyFillDeepLink({
      baslikId: 8,
      sablonId: 2,
      ekiciId: 'E-1',
      mintikaId: 4,
      duzenle: true,
      kendiCevap: true,
      yil: 2025,
    })

    expect(href).toContain('kendi=1')
    expect(href).toContain('yil=2025')

    const parsed = parseSurveyFillDeepLink(new URLSearchParams(href.split('?')[1]))
    expect(parsed?.yil).toBe(2025)
    expect(parsed?.kendiCevap).toBe(true)
  })

  it('drops an unreadable year instead of guessing today', () => {
    const href = buildSurveyFillDeepLink({
      baslikId: 8,
      ekiciId: 'E-1',
      kendiCevap: true,
      yil: 0,
    })
    expect(href).not.toContain('yil=')

    const parsed = parseSurveyFillDeepLink(
      new URLSearchParams('baslikId=8&ekiciId=E-1&kendi=1&yil=abc'),
    )
    expect(parsed?.kendiCevap).toBe(true)
    expect(parsed?.yil).toBeUndefined()
  })
})

describe('readSonIslemCalendarYear', () => {
  it('reads the calendar year written on sonIslemTarihi', () => {
    expect(readSonIslemCalendarYear('2025-10-12T13:50:00')).toBe(2025)
    expect(readSonIslemCalendarYear('2026-01-01T00:00:00.000Z')).toBe(2026)
  })

  it('returns null when the date has no calendar year', () => {
    expect(readSonIslemCalendarYear('')).toBeNull()
    expect(readSonIslemCalendarYear('   ')).toBeNull()
    expect(readSonIslemCalendarYear('tarih-yok')).toBeNull()
    expect(readSonIslemCalendarYear('2025')).toBeNull()
  })
})
