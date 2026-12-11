import { defineStore } from 'pinia'
import { computed, ref } from 'vue'
import { getProducts } from '@/api/devicesManagement'
import { getCatalogProductDisplayName, productsToModelOptions } from '@/constants/deviceProducts'
import type { ProductListItem } from '@/types/deviceConfiguration'

export const useProductCatalogStore = defineStore('productCatalog', () => {
  const products = ref<ProductListItem[]>([])
  const productsByName = computed(
    () => new Map(products.value.map((product) => [product.product_name, product])),
  )
  const productOptions = computed(() => productsToModelOptions(products.value))

  let gateway: string | undefined
  let loaded = false
  let generation = 0
  let pending: Promise<void> | undefined

  function displayName(productName: string): string {
    return getCatalogProductDisplayName(productsByName.value, productName)
  }

  async function fetchProducts(currentGeneration: number) {
    try {
      const response = await getProducts(undefined, {
        showErrorMessage: false,
        skipGlobalLoading: true,
      })
      if (currentGeneration !== generation || !Array.isArray(response?.data?.products)) return
      products.value = response.data.products
      loaded = true
    } catch {
      // Keep this catalog retryable when a request is canceled or the gateway is unavailable.
    }
  }

  function load(): Promise<void> {
    if (loaded) return Promise.resolve()
    if (pending) return pending
    const request = fetchProducts(generation).finally(() => {
      if (pending === request) pending = undefined
    })
    pending = request
    return request
  }

  function invalidate() {
    generation += 1
    pending = undefined
    loaded = false
    products.value = []
  }

  function setGateway(nextGateway: string) {
    if (nextGateway === gateway) return
    gateway = nextGateway
    invalidate()
  }

  return { products, productsByName, productOptions, displayName, load, invalidate, setGateway }
})
