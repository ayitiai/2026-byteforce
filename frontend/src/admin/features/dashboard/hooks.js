import { useResourceItem } from '../../core/hooks.js'
import { metricsApi } from './api.js'

export const useOverviewMetrics = () => useResourceItem(metricsApi, 'overview')
export const useAnalyticsMetrics = () => useResourceItem(metricsApi, 'analytics')
