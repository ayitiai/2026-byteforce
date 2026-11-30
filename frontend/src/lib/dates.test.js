import { describe, expect, it } from 'vitest'
import { groupByDate, historyGroupId } from './dates.js'

const now = new Date(2026, 9, 31, 15, 0)
const daysAgo = (days) => new Date(2026, 9, 31 - days, 10, 0).toISOString()

describe('historyGroupId', () => {
  it('classifies dates relative to the current day', () => {
    expect(historyGroupId(daysAgo(0), now)).toBe('today')
    expect(historyGroupId(daysAgo(1), now)).toBe('yesterday')
    expect(historyGroupId(daysAgo(6), now)).toBe('week')
    expect(historyGroupId(daysAgo(29), now)).toBe('month')
    expect(historyGroupId(daysAgo(30), now)).toBe('older')
  })
})

describe('groupByDate', () => {
  it('orders groups and items from most recent, omitting empty groups', () => {
    const groups = groupByDate(
      [
        { id: 'old', updatedAt: daysAgo(90) },
        { id: 'today-early', updatedAt: new Date(2026, 9, 31, 8).toISOString() },
        { id: 'today-late', updatedAt: new Date(2026, 9, 31, 14).toISOString() },
      ],
      now,
    )
    expect(groups.map((group) => group.id)).toEqual(['today', 'older'])
    expect(groups[0].items.map((item) => item.id)).toEqual(['today-late', 'today-early'])
  })
})
