// apps/web/src/pages/ResignationPage.tsx — wraps the Resignation UI.

import { useAuth } from '../auth/auth-context';
import { ResignationPanel } from '../components/ResignationPage';

export function ResignationPageRoute() {
  const { apiFetch } = useAuth();
  return (
    <div className="p-6 max-w-3xl mx-auto">
      <ResignationPanel apiFetch={apiFetch} />
    </div>
  );
}

export default ResignationPageRoute;