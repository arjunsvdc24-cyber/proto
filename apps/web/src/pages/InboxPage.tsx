// apps/web/src/pages/InboxPage.tsx — wraps the Inbox UI.

import { useAuth } from '../auth/auth-context';
import { InboxPanel } from '../components/InboxPage';

export function InboxPageRoute() {
  const { apiFetch } = useAuth();
  return (
    <div className="p-6 max-w-5xl mx-auto">
      <InboxPanel apiFetch={apiFetch} />
    </div>
  );
}

export default InboxPageRoute;