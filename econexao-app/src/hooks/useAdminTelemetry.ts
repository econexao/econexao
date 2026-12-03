import { useQuery } from '@tanstack/react-query';

import { apiClient } from '../api/client';
import { useAuth } from './useAuth';

export type TelemetryDays = 7 | 30 | 90;
export type TelemetryPlatform = 'all' | 'web' | 'android';
export type AdminTelemetry = Awaited<ReturnType<typeof apiClient.getAdminTelemetry>>['data'];

export function useAdminTelemetry(days: TelemetryDays, platform: TelemetryPlatform) {
  const { identity, user } = useAuth();
  const userId = identity === 'account' ? user?.id : undefined;

  return useQuery({
    queryKey: ['admin', 'telemetry', userId, days, platform],
    queryFn: ({ signal }) => apiClient.getAdminTelemetry(days, platform, { signal }),
    select: (envelope) => envelope.data,
    enabled: Boolean(userId),
    retry: false,
    meta: { authenticated: true, authUserId: userId },
  });
}
