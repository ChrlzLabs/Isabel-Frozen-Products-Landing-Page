import { ArrowRight, ExternalLink, ShieldCheck, Info } from 'lucide-react';
import {
  ADMIN_ENVIRONMENT,
  ADMIN_NAVIGATION_ITEMS,
  PHASE_01_RECORDED_BASELINE,
  PHASE_02_ROADMAP,
} from '../navigation/registry';
import { DEMO_AUTH_DISCLOSURE } from '../state/storage';
import { useAdmin } from '../state/AdminContext';
import { useRouter } from '../../router/RouterContext';
import { AdminIcon } from '../components/ui/AdminIcon';
import { AdminPageHeader } from '../components/ui/AdminPageHeader';
import { Badge } from '../components/ui/Badge';
import { Button } from '../components/ui/Button';
import { Card } from '../components/ui/Card';

const QUICK_NAV_IDS = [
  'products',
  'assets',
  'studio-packaging',
  'studio-colors',
  'content',
  'settings',
] as const;

export function AdminDashboardPage() {
  const { session } = useAdmin();
  const { navigate } = useRouter();

  const quickNavItems = ADMIN_NAVIGATION_ITEMS.filter((item) =>
    (QUICK_NAV_IDS as readonly string[]).includes(item.id),
  );

  const recordedFacts = [
    {
      label: 'Official Products',
      value: String(PHASE_01_RECORDED_BASELINE.productCount),
      note: 'Recorded Phase 01 baseline (230G catalog)',
    },
    {
      label: 'Official Baseline Assets',
      value: String(PHASE_01_RECORDED_BASELINE.officialAssetCount),
      note: '1 logo + 5 front, back & cutout WebP sets',
    },
    {
      label: 'Planned Admin Modules',
      value: String(PHASE_01_RECORDED_BASELINE.plannedModuleCount),
      note: 'Registered in centralized shell navigation',
    },
    {
      label: 'Phase 02 Roadmap Steps',
      value: `01 / ${PHASE_01_RECORDED_BASELINE.plannedPhase02Steps}`,
      note: 'Step 01 Foundation active · Steps 02–14 planned',
    },
  ];

  return (
    <div className="space-y-8">
      <AdminPageHeader
        title={`Welcome, ${session?.displayName ?? 'Elena Reyes'}`}
        description="This Step 01 landing workspace establishes the isolated System Administrator shell, responsive navigation, and dual-theme foundation for Isabel Frozen Products."
        meta={
          <>
            <span>{ADMIN_ENVIRONMENT.phaseLabel}</span>
            <span aria-hidden="true">·</span>
            <span>{ADMIN_ENVIRONMENT.stepLabel}</span>
            <span aria-hidden="true">·</span>
            <span className="admin-mono">{ADMIN_ENVIRONMENT.referenceId}</span>
          </>
        }
        actions={
          <Button
            variant="secondary"
            size="sm"
            rightIcon={<ExternalLink size={14} />}
            onClick={() => navigate('/')}
          >
            View Public Website
          </Button>
        }
      />

      {/* Recorded Phase 01 Baseline Summary (explicitly factual, zero fabricated live analytics) */}
      <section aria-labelledby="baseline-facts-heading" className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2
              id="baseline-facts-heading"
              className="text-base font-semibold"
              style={{ color: 'var(--admin-text-primary)' }}
            >
              Recorded Project Baseline Summary
            </h2>
            <p
              className="text-xs mt-0.5"
              style={{ color: 'var(--admin-text-secondary)' }}
            >
              Documented factual counts from the accepted Phase 01 storefront
              and Phase 02 Master Plan — no simulated live telemetry.
            </p>
          </div>
          <Badge variant="success">
            <ShieldCheck size={13} aria-hidden="true" />
            Phase 01 Baseline Protected
          </Badge>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
          {recordedFacts.map((fact) => (
            <Card key={fact.label} padding="md" className="space-y-1.5">
              <p
                className="text-xs font-medium"
                style={{ color: 'var(--admin-text-secondary)' }}
              >
                {fact.label}
              </p>
              <p
                className="text-2xl font-semibold tracking-tight admin-mono"
                style={{ color: 'var(--admin-text-primary)' }}
              >
                {fact.value}
              </p>
              <p
                className="text-xs leading-relaxed"
                style={{ color: 'var(--admin-text-muted)' }}
              >
                {fact.note}
              </p>
            </Card>
          ))}
        </div>
      </section>

      {/* Quick Navigation + Protected Baseline Details */}
      <section
        aria-labelledby="quick-nav-heading"
        className="grid grid-cols-1 xl:grid-cols-12 gap-6"
      >
        <div className="xl:col-span-8 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h2
                id="quick-nav-heading"
                className="text-base font-semibold"
                style={{ color: 'var(--admin-text-primary)' }}
              >
                Quick Navigation to Planned Modules
              </h2>
              <p
                className="text-xs mt-0.5"
                style={{ color: 'var(--admin-text-secondary)' }}
              >
                Jump directly into registered placeholder workspaces for Steps
                03–13.
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            {quickNavItems.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => navigate(item.path)}
                className="admin-surface-card admin-interactive-row rounded-xl p-4 text-left cursor-pointer flex items-start justify-between gap-3 w-full"
              >
                <div className="flex items-start gap-3 min-w-0">
                  <span
                    className="w-9 h-9 rounded-lg flex items-center justify-center shrink-0 border"
                    style={{
                      backgroundColor: 'var(--admin-surface)',
                      borderColor: 'var(--admin-border)',
                      color: 'var(--admin-brand-gold-text)',
                    }}
                  >
                    <AdminIcon name={item.icon} size={17} />
                  </span>
                  <div className="min-w-0">
                    <p
                      className="text-sm font-semibold truncate"
                      style={{ color: 'var(--admin-text-primary)' }}
                    >
                      {item.label}
                    </p>
                    <p
                      className="text-xs mt-1 line-clamp-2 leading-relaxed"
                      style={{ color: 'var(--admin-text-secondary)' }}
                    >
                      {item.description}
                    </p>
                    <p
                      className="text-[11px] admin-mono mt-2"
                      style={{ color: 'var(--admin-text-muted)' }}
                    >
                      {item.plannedStep} · Status: Planned
                    </p>
                  </div>
                </div>
                <ArrowRight
                  size={15}
                  className="shrink-0 mt-1"
                  style={{ color: 'var(--admin-text-muted)' }}
                  aria-hidden="true"
                />
              </button>
            ))}
          </div>
        </div>

        {/* Phase 01 Accepted Baseline Reference Card */}
        <Card className="xl:col-span-4 flex flex-col justify-between gap-5">
          <div className="space-y-4">
            <div className="space-y-1">
              <h2
                className="text-base font-semibold"
                style={{ color: 'var(--admin-text-primary)' }}
              >
                Protected Phase 01 Baseline
              </h2>
              <p
                className="text-xs leading-relaxed"
                style={{ color: 'var(--admin-text-secondary)' }}
              >
                The public storefront at <span className="admin-mono">/</span>{' '}
                remains completely isolated from administrator styles, storage
                keys, and state.
              </p>
            </div>

            <dl className="space-y-2.5 text-xs">
              <div
                className="flex items-center justify-between gap-2 py-2 border-b"
                style={{ borderColor: 'var(--admin-border-subtle)' }}
              >
                <dt style={{ color: 'var(--admin-text-secondary)' }}>
                  Historical Owner Hardware Check
                </dt>
                <dd
                  className="admin-mono font-medium"
                  style={{ color: 'var(--admin-success-text)' }}
                >
                  {PHASE_01_RECORDED_BASELINE.physicalVerificationPassCount}/
                  {PHASE_01_RECORDED_BASELINE.physicalVerificationTotalCount}{' '}
                  PASS
                </dd>
              </div>
              <div
                className="flex items-center justify-between gap-2 py-2 border-b"
                style={{ borderColor: 'var(--admin-border-subtle)' }}
              >
                <dt style={{ color: 'var(--admin-text-secondary)' }}>
                  Public Cart Storage Key
                </dt>
                <dd
                  className="admin-mono"
                  style={{ color: 'var(--admin-text-primary)' }}
                >
                  {PHASE_01_RECORDED_BASELINE.cartStorageKey}
                </dd>
              </div>
              <div
                className="flex items-center justify-between gap-2 py-2 border-b"
                style={{ borderColor: 'var(--admin-border-subtle)' }}
              >
                <dt style={{ color: 'var(--admin-text-secondary)' }}>
                  3D Canvas Isolation
                </dt>
                <dd style={{ color: 'var(--admin-text-primary)' }}>
                  Unmounted in /admin/*
                </dd>
              </div>
              <div className="flex items-center justify-between gap-2 py-2">
                <dt className="min-w-0" style={{ color: 'var(--admin-text-secondary)' }}>
                  Master Plan
                </dt>
                <dd
                  className="admin-mono text-[11px] whitespace-nowrap shrink-0"
                  style={{ color: 'var(--admin-brand-gold-text)' }}
                >
                  {ADMIN_ENVIRONMENT.masterPlanId}
                </dd>
              </div>
            </dl>
          </div>

          <div
            className="rounded-lg p-3 border flex items-start gap-2.5"
            style={{
              backgroundColor: 'var(--admin-surface)',
              borderColor: 'var(--admin-border)',
            }}
          >
            <Info
              size={15}
              className="shrink-0 mt-0.5"
              style={{ color: 'var(--admin-brand-gold-text)' }}
              aria-hidden="true"
            />
            <p
              className="text-xs leading-relaxed"
              style={{ color: 'var(--admin-text-secondary)' }}
            >
              {DEMO_AUTH_DISCLOSURE} Full Dashboard Overview analytics and module
              editors begin in Step 02 after Step 01 approval.
            </p>
          </div>
        </Card>
      </section>

      {/* Planned Phase 02 Roadmap (Steps 01–14) */}
      <section aria-labelledby="roadmap-heading" className="space-y-3">
        <div>
          <h2
            id="roadmap-heading"
            className="text-base font-semibold"
            style={{ color: 'var(--admin-text-primary)' }}
          >
            Phase 02 Implementation Roadmap (Steps 01–14)
          </h2>
          <p
            className="text-xs mt-0.5"
            style={{ color: 'var(--admin-text-secondary)' }}
          >
            Complete modular plan from Step 01 foundation through Step 14 final
            integration validation.
          </p>
        </div>

        <Card padding="none" className="overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse min-w-[640px]">
              <thead>
                <tr
                  className="border-b text-[11px] font-semibold uppercase tracking-wider"
                  style={{
                    borderColor: 'var(--admin-border)',
                    backgroundColor: 'var(--admin-surface)',
                    color: 'var(--admin-text-muted)',
                  }}
                >
                  <th className="py-3 px-4 w-24">Step</th>
                  <th className="py-3 px-4">Milestone</th>
                  <th className="py-3 px-4">Route</th>
                  <th className="py-3 px-4 text-right w-36">Status</th>
                </tr>
              </thead>
              <tbody
                className="divide-y text-sm"
                style={{ borderColor: 'var(--admin-border-subtle)' }}
              >
                {PHASE_02_ROADMAP.map((step) => (
                  <tr
                    key={step.stepNumber}
                    className="admin-interactive-row"
                  >
                    <td
                      className="py-3 px-4 admin-mono text-xs font-medium whitespace-nowrap"
                      style={{
                        color:
                          step.status === 'current'
                            ? 'var(--admin-brand-gold-text)'
                            : 'var(--admin-text-secondary)',
                      }}
                    >
                      {step.stepCode}
                    </td>
                    <td className="py-3 px-4">
                      <p
                        className="text-sm font-medium"
                        style={{ color: 'var(--admin-text-primary)' }}
                      >
                        {step.title}
                      </p>
                      <p
                        className="text-xs mt-0.5"
                        style={{ color: 'var(--admin-text-secondary)' }}
                      >
                        {step.summary}
                      </p>
                    </td>
                    <td className="py-3 px-4 whitespace-nowrap">
                      {step.routePath ? (
                        <button
                          type="button"
                          onClick={() => navigate(step.routePath!)}
                          className="admin-mono text-xs hover:underline cursor-pointer"
                          style={{ color: 'var(--admin-brand-gold-text)' }}
                        >
                          {step.routePath}
                        </button>
                      ) : (
                        <span
                          className="admin-mono text-xs"
                          style={{ color: 'var(--admin-text-muted)' }}
                        >
                          System-wide
                        </span>
                      )}
                    </td>
                    <td className="py-3 px-4 text-right whitespace-nowrap">
                      {step.status === 'current' ? (
                        <Badge variant="gold">Active · Step 01</Badge>
                      ) : (
                        <Badge variant="default">Planned</Badge>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      </section>
    </div>
  );
}
