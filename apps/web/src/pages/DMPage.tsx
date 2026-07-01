// apps/web/src/pages/DMPage.tsx — W5.1D route wrapper.

import { useAuth } from '../auth/auth-context';
import { DMPage as DMPanel } from '../components/ChatCenter/DMPage';

export function DMRoute() {
  const { apiFetch, user } = useAuth();
  const slug = user?.companySlug ?? 'nexara';
  return <DMPanel apiFetch={apiFetch} companySlug={slug} />;
}

export default DMRoute;