// apps/web/src/pages/ChannelsPage.tsx — W5.1D route wrapper.

import { useAuth } from '../auth/auth-context';
import { ChannelsPage as ChannelsPanel } from '../components/ChatCenter/ChannelsPage';

export function ChannelsRoute() {
  const { apiFetch, user } = useAuth();
  const slug = user?.companySlug ?? 'nexara';
  return <ChannelsPanel apiFetch={apiFetch} companySlug={slug} />;
}

export default ChannelsRoute;