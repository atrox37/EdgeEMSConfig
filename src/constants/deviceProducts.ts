import type { ProductListItem } from '@/types/deviceConfiguration'
import type { ModelNodeTemplate } from '@/types/visualModeling'
import { getProductInstanceImageUrl } from '@/utils/productInstanceImages'

// Product library d71db5a labels for gateways that do not expose displayName yet.
const bundledProductDisplayNames = new Map([
  ['Battery', 'Battery'],
  ['Env', 'Environment'],
  ['PV_Group', 'PV Group'],
  ['Single_Phase_AC_Inverter', 'AC Inverter (Single Phase)'],
  ['Single_Phase_Diesel', 'Diesel Generator (Single Phase)'],
  ['Single_Phase_Hybrid_Inverter', 'Hybrid Inverter (Single Phase)'],
  ['Single_Phase_Load', 'Load (Single Phase)'],
  ['Single_Phase_Meter', 'Meter (Single Phase)'],
  ['Single_Phase_PCS', 'PCS (Single Phase)'],
  ['Station', 'Station'],
  ['Three_Phase_AC_Inverter', 'AC Inverter (Three Phase)'],
  ['Three_Phase_Diesel', 'Diesel Generator (Three Phase)'],
  ['Three_Phase_Hybrid_Inverter', 'Hybrid Inverter (Three Phase)'],
  ['Three_Phase_Load', 'Load (Three Phase)'],
  ['Three_Phase_Meter', 'Meter (Three Phase)'],
  ['Three_Phase_PCS', 'PCS (Three Phase)'],
])

export function getProductDisplayName(productName: string, displayName?: string | null): string {
  return displayName?.trim() || bundledProductDisplayNames.get(productName) || productName
}

export type ProductCatalogLookup = ReadonlyMap<string, ProductListItem>

export function getCatalogProductDisplayName(products: ProductCatalogLookup, productName: string): string {
  return getProductDisplayName(productName, products.get(productName)?.displayName)
}

export interface LeftPanelGroup {
  key: string
  title: string
  templates: ModelNodeTemplate[]
}

/**
 * Build the topology library directly from the product API.
 * No additional products, parent mappings, or topology rules are
 * maintained by the client.
 */
export function getTopologyPanelGroups(products?: ProductListItem[] | null): LeftPanelGroup[] {
  const groups = new Map<string, LeftPanelGroup>()
  for (const product of products ?? []) {
    if (!product.topology) continue

    const productType = product.type?.trim() || 'Other'
    const key = `type-${productType}`
    const group: LeftPanelGroup = groups.get(key) ?? {
      key,
      title: productType.replace(/_/g, ' '),
      templates: [],
    }
    group.templates.push(productToTemplate(product))
    groups.set(key, group)
  }

  return Array.from(groups.values())
}

export function productToTemplate(product: ProductListItem): ModelNodeTemplate {
  return {
    id: `product-${product.product_name}`,
    type: 'product',
    label: getProductDisplayName(product.product_name, product.displayName),
    description: product.topology?.description?.trim() || product.description?.trim() || '',
    productName: product.product_name,
    productType: product.type,
    imageUrl: getProductInstanceImageUrl(product.topology?.image ?? undefined),
    connections: product.topology?.connections ?? [],
  }
}

export function productsToModelOptions(products?: ProductListItem[] | null) {
  return (products ?? []).map((product) => ({
    label: getProductDisplayName(product.product_name, product.displayName),
    value: product.product_name,
  }))
}
