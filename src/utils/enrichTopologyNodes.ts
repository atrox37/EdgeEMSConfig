import type { Node as FlowNode } from '@vue-flow/core'
import { getProductDisplayName, type ProductCatalogLookup } from '@/constants/deviceProducts'
import type { ModelNodeData } from '@/types/visualModeling'
import { getProductInstanceImageUrl } from '@/utils/productInstanceImages'

export function enrichTopologyNodes(
  flowNodes: FlowNode[],
  productsByName: ProductCatalogLookup,
): FlowNode[] {
  return flowNodes.map((node) => {
    const data = node.data as ModelNodeData
    const productName = data.productName
    const product = productName ? productsByName.get(productName) : undefined
    if (!productName || !product) return node

    return {
      ...node,
      data: {
        ...node.data,
        productType: product.type?.trim() || data.productType,
        productDisplayName: getProductDisplayName(
          productName,
          product.displayName?.trim() || data.productDisplayName,
        ),
        imageUrl: getProductInstanceImageUrl(product.topology?.image ?? undefined),
      },
    }
  })
}
