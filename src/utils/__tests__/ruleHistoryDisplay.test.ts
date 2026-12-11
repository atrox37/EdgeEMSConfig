import { describe, expect, it } from 'vitest'
import {
  formatExecutionGraphNodeDescription,
  formatExecutionStepDescription,
} from '../ruleHistoryDisplay'

describe('period delta history', () => {
  it.each([
    ['yearly', '年'],
    ['daily', 'daily'],
  ])('formats %s in both history payloads', (period, label) => {
    const result = { label: 'Period Delta', period, delta: 0 }
    const expected = `${label}: - → -, Δ=0`

    expect(
      formatExecutionStepDescription({ ...result, node_id: 'n1', node_kind: 'periodDelta' }),
    ).toBe(expected)
    expect(
      formatExecutionGraphNodeDescription({
        ...result,
        id: 'n1',
        type: 'periodDelta',
        status: 'executed',
      }),
    ).toBe(expected)
  })
})
