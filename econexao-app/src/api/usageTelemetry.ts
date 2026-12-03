import { apiClient } from './client';
import { usagePlatform, USAGE_CONSENT_VERSION, withUsageConsent } from '../auth/usageConsent';

export type RouteUsageEvent = 'route_detail_opened' | 'route_map_loaded';
type ContactUsageEvent = 'contact_phone_clicked' | 'contact_website_clicked' | 'contact_map_clicked';

type UsageEvent =
  | { event_type: RouteUsageEvent; route_id: string }
  | { event_type: ContactUsageEvent };

export function recordUsageEvent(event: UsageEvent): void {
  const platform = usagePlatform();
  if (!platform) return;
  const route = 'route_id' in event ? { route_id: event.route_id } : {};
  void withUsageConsent((signal, canSend) => apiClient.recordTelemetryEvent({
    event_type: event.event_type,
    ...route,
    platform,
    consent_version: USAGE_CONSENT_VERSION,
  }, signal, canSend)).catch(() => {
    // Usage telemetry must never block or alter the user's action.
  });
}
