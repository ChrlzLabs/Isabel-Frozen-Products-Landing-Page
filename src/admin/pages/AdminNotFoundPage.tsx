import { ArrowLeft, Compass } from 'lucide-react';
import { useRouter } from '../../router/RouterContext';
import { AdminPageHeader } from '../components/ui/AdminPageHeader';
import { Button } from '../components/ui/Button';
import { EmptyState } from '../components/ui/States';

export function AdminNotFoundPage() {
  const { location, navigate } = useRouter();

  return (
    <div className="space-y-6">
      <AdminPageHeader
        title="Administrator Route Not Found"
        description="The requested path is not registered in the Phase 02 Step 01 administrator module registry."
        meta={<span className="admin-mono">{location.pathname}</span>}
        actions={
          <Button
            variant="primary"
            size="sm"
            leftIcon={<ArrowLeft size={15} />}
            onClick={() => navigate('/admin/dashboard')}
          >
            Back to Dashboard
          </Button>
        }
      />

      <EmptyState
        title="No module matches this route"
        description={`The path "${location.pathname}" does not match any of the 12 registered administrator modules.`}
        icon={<Compass size={20} />}
        actionLabel="Go to Dashboard Overview"
        onAction={() => navigate('/admin/dashboard')}
      />
    </div>
  );
}
