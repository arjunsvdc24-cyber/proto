// apps/web/src/pages/MailPage.tsx — W5.1D route wrapper for mail.

import { useAuth } from '../auth/auth-context';
import { MailPage as MailPanel } from '../components/ChatCenter/MailPage';

export function MailRoute() {
  const { apiFetch } = useAuth();
  return <MailPanel apiFetch={apiFetch} />;
}

export default MailRoute;