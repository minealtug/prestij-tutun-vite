import { apiClient } from '@/lib/api/api-client'
import { parseCountNumber, parseEkiciIdList } from '../utils/count-gezi-ekiciler'

export const geziApi = {
  getWithoutTobaccoCount: async (): Promise<number> => {
    const raw = await apiClient.get<unknown>('/api/Gezi/tutunu-olmayan-uretici-sayisi')
    return parseCountNumber(raw)
  },

  getWithTobaccoProducerCount: async (): Promise<number> => {
    const raw = await apiClient.get<unknown>('/api/Gezi/tutunu-olan-uretici-sayisi')
    return parseCountNumber(raw)
  },

  /** DONEM_ID = 3 ve TARLADA_TUTUN_VAR_MI = evet olan ekici id'leri. */
  getTobaccoPeriodEkiciIds: async (): Promise<string[]> => {
    const raw = await apiClient.get<unknown>('/api/Gezi/tutunu-olan-ekici-ids')
    return parseEkiciIdList(raw)
  },
}
