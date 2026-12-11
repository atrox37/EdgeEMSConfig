import { createPinia, setActivePinia } from 'pinia'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { getProducts } from '@/api/devicesManagement'
import type { ProductListResponse } from '@/types/deviceConfiguration'
import type { ApiResponse } from '@/utils/request'
import { buildConnectionRequirementViews } from '@/utils/topologyConnectionDisplay'
import { useProductCatalogStore } from '../productCatalog'

vi.mock('@/api/devicesManagement', () => ({ getProducts: vi.fn() }))

function response(displayName: string): ApiResponse<ProductListResponse> {
  return {
    success: true,
    code: 200,
    message: '',
    data: {
      count: 1,
      products: [{ product_name: 'Three_Phase_Meter', displayName, type: 'Meter' }],
    },
  }
}

describe('shared product catalog', () => {
  const fetch = vi.mocked(getProducts)

  beforeEach(() => {
    setActivePinia(createPinia())
    fetch.mockReset()
  })

  it('coalesces concurrent reads and uses the cached catalog for rule labels and product options', async () => {
    const catalog = useProductCatalogStore()
    catalog.setGateway('edge-a')
    fetch.mockResolvedValue(response('Configured meter name'))
    await Promise.all([catalog.load(), catalog.load()])
    catalog.setGateway('edge-a')
    await catalog.load()

    expect(fetch).toHaveBeenCalledTimes(1)
    expect(catalog.productOptions).toEqual([
      { value: 'Three_Phase_Meter', label: 'Configured meter name' },
    ])
    const rule = { products: ['Three_Phase_Meter'], min: 1, max: 1 }
    expect(buildConnectionRequirementViews([rule], catalog.displayName)[0]?.title).toBe(
      'Configured meter name',
    )
    expect(rule.products).toEqual(['Three_Phase_Meter'])
  })

  it('discards a previous gateway response even when it arrives after loading the new catalog', async () => {
    const catalog = useProductCatalogStore()
    catalog.setGateway('edge-a')
    let finish!: (value: ApiResponse<ProductListResponse>) => void
    fetch.mockReturnValueOnce(
      new Promise((resolve) => {
        finish = resolve
      }),
    )
    const oldLoad = catalog.load()

    catalog.setGateway('edge-b')
    expect(catalog.products).toEqual([])
    fetch.mockResolvedValueOnce(response('Current meter'))
    await catalog.load()
    finish(response('Previous meter'))
    await oldLoad

    expect(catalog.displayName('Three_Phase_Meter')).toBe('Current meter')
  })

  it('allows a failed catalog load to be retried', async () => {
    const catalog = useProductCatalogStore()
    fetch.mockRejectedValueOnce(new Error('Gateway unavailable'))
    await catalog.load()
    expect(catalog.displayName('Three_Phase_Meter')).toBe('Meter (Three Phase)')
    fetch.mockResolvedValueOnce(response('Recovered meter'))
    await catalog.load()

    expect(catalog.displayName('Three_Phase_Meter')).toBe('Recovered meter')
  })
})
