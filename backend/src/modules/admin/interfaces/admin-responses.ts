export interface AdminPage<T> {
  items: T[];
  total: number;
  page: number;
  pageSize: number;
}

export interface AdminUserSummary {
  id: string;
  name: string;
  email: string;
  role: string;
  status: 'active' | 'invited' | 'suspended';
  createdAt: Date;
  lastActive: Date | null;
}

export interface AdminLegalSourceSummary {
  id: string;
  title: string;
  type: string;
  version: string | null;
  verification: 'verified' | 'unverified';
  verifiedBy: string | null;
  domain: string;
  jurisdiction: string;
  inForce: boolean;
  publishedAt: string | null;
  effectiveFrom: string | null;
}

export interface AdminChartPoint {
  day: string;
  value: number;
}

export interface AdminOverviewMetrics {
  activeUsers: number;
  questions: number;
  citationRate: number;
  pendingReviews: number;
  questionsPerDay: AdminChartPoint[];
}

export interface AdminAnalyticsMetrics {
  latencyPerDay: AdminChartPoint[];
  questionsByLanguage: { label: string; value: number }[];
  questionsByDocument: { label: string; value: number }[];
}

export interface AdminActivityItem {
  actor: string;
  action: string;
  createdAt: Date;
}

export interface AdminAuditItem extends AdminActivityItem {
  id: string;
  resourceType: string;
  resourceId: string | null;
}
