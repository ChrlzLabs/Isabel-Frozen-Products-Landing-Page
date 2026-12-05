import { ArrowLeft, CalendarClock, Check } from 'lucide-react';
import type { AdminNavigationItem } from '../../types/admin';
import { getNavigationGroupForItem } from '../../navigation/registry';
import { useRouter } from '../../../router/RouterContext';
import { AdminIcon } from './AdminIcon';
import { AdminPageHeader } from './AdminPageHeader';
import { Badge } from './Badge';
import { Button } from './Button';
import { Card } from './Card';

export interface PlannedModulePlaceholderProps {
  item: AdminNavigationItem;
}

export function PlannedModulePlaceholder({
  item,
}: PlannedModulePlaceholderProps) {
  const { navigate } = useRouter();
  const group = getNavigationGroupForItem(item);

  return (
    <div className="space-y-6">
      <AdminPageHeader
        title={item.label}
        description={item.description}
        meta={
          <>
            <span className="admin-mono">Module {item.number}</span>
            <span aria-hidden="true">·</span>
            <span>{group?.label ?? 'ADMINISTRATOR'}</span>
            <span aria-hidden="true">·</span>
            <span className="admin-mono">{item.plannedStep}</span>
          </>
        }
        actions={
          <Button
            variant="secondary"
            size="sm"
            leftIcon={<ArrowLeft size={15} />}
            onClick={() => navigate('/admin/dashboard')}
          >
            Back to Dashboard
          </Button>
        }
      />

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <Card className="lg:col-span-8 space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-4">
            <div className="flex items-start gap-3.5 flex-1 min-w-0">
              <div
                className="w-11 h-11 rounded-lg flex items-center justify-center shrink-0 border"
                style={{
                  backgroundColor: 'var(--admin-surface)',
                  borderColor: 'var(--admin-border)',
                  color: 'var(--admin-brand-gold-text)',
                }}
              >
                <AdminIcon name={item.icon} size={20} />
              </div>
              <div className="min-w-0">
                <h2
                  className="text-base font-semibold"
                  style={{ color: 'var(--admin-text-primary)' }}
                >
                  Planned Phase 02 Module
                </h2>
                <p
                  className="mt-1 text-sm leading-relaxed"
                  style={{ color: 'var(--admin-text-secondary)' }}
                >
                  This route is registered and verified in the Step 01 shell
                  foundation. Functional editing tools for{' '}
                  <strong style={{ color: 'var(--admin-text-primary)' }}>
                    {item.label}
                  </strong>{' '}
                  are scheduled for{' '}
                  <span className="admin-mono">{item.plannedStep}</span> of the
                  approved Phase 02 Master Plan.
                </p>
              </div>
            </div>
            <div className="shrink-0">
              <Badge variant="draft">Status: Planned</Badge>
            </div>
          </div>

          <div
            className="pt-5 border-t space-y-3"
            style={{ borderColor: 'var(--admin-border)' }}
          >
            <h3
              className="text-xs font-semibold tracking-wider uppercase"
              style={{ color: 'var(--admin-text-secondary)' }}
            >
              Planned Capabilities ({item.plannedStep})
            </h3>
            <ul className="space-y-2.5">
              {item.upcomingCapabilities.map((capability) => (
                <li
                  key={capability}
                  className="flex items-start gap-2.5 text-sm leading-relaxed"
                  style={{ color: 'var(--admin-text-primary)' }}
                >
                  <Check
                    size={16}
                    className="shrink-0 mt-0.5"
                    style={{ color: 'var(--admin-brand-gold-text)' }}
                    aria-hidden="true"
                  />
                  <span>{capability}</span>
                </li>
              ))}
            </ul>
          </div>
        </Card>

        <Card className="lg:col-span-4 flex flex-col justify-between gap-6">
          <div className="space-y-4">
            <div className="flex items-center gap-2">
              <CalendarClock
                size={16}
                style={{ color: 'var(--admin-brand-gold-text)' }}
                aria-hidden="true"
              />
              <h2
                className="text-sm font-semibold"
                style={{ color: 'var(--admin-text-primary)' }}
              >
                Module Specification
              </h2>
            </div>

            <dl className="space-y-3 text-sm">
              <div
                className="flex items-center justify-between gap-3 py-2 border-b"
                style={{ borderColor: 'var(--admin-border-subtle)' }}
              >
                <dt style={{ color: 'var(--admin-text-secondary)' }}>Route</dt>
                <dd
                  className="admin-mono text-xs truncate"
                  style={{ color: 'var(--admin-text-primary)' }}
                >
                  {item.path}
                </dd>
              </div>
              <div
                className="flex items-center justify-between gap-3 py-2 border-b"
                style={{ borderColor: 'var(--admin-border-subtle)' }}
              >
                <dt style={{ color: 'var(--admin-text-secondary)' }}>
                  Scheduled Step
                </dt>
                <dd
                  className="admin-mono text-xs font-medium"
                  style={{ color: 'var(--admin-brand-gold-text)' }}
                >
                  {item.plannedStep} of 14
                </dd>
              </div>
              <div
                className="flex items-center justify-between gap-3 py-2 border-b"
                style={{ borderColor: 'var(--admin-border-subtle)' }}
              >
                <dt style={{ color: 'var(--admin-text-secondary)' }}>
                  Current State
                </dt>
                <dd style={{ color: 'var(--admin-text-primary)' }}>
                  Step 01 Placeholder
                </dd>
              </div>
              <div className="flex items-center justify-between gap-3 py-2">
                <dt style={{ color: 'var(--admin-text-secondary)' }}>
                  Public Baseline
                </dt>
                <dd style={{ color: 'var(--admin-success-text)' }}>
                  Protected
                </dd>
              </div>
            </dl>
          </div>

          <div
            className="pt-4 border-t flex flex-col gap-2"
            style={{ borderColor: 'var(--admin-border)' }}
          >
            <Button
              variant="primary"
              className="w-full"
              onClick={() => navigate('/admin/dashboard')}
            >
              Return to Dashboard
            </Button>
            <Button
              variant="ghost"
              size="sm"
              className="w-full"
              onClick={() => navigate('/')}
            >
              View Public Website
            </Button>
          </div>
        </Card>
      </div>
    </div>
  );
}
