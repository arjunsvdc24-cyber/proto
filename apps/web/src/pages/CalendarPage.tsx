// apps/web/src/pages/CalendarPage.tsx — W5.1D route wrapper for calendar.

import { useAuth } from '../auth/auth-context';
import { CalendarPage as CalendarPanel } from '../components/ChatCenter/CalendarPage';

export function CalendarRoute() {
  const { apiFetch, user } = useAuth();
  const slug = user?.companySlug ?? 'nexara';
  return <CalendarPanel apiFetch={apiFetch} companySlug={slug} />;
}

export default CalendarRoute;