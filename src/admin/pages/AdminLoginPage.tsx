import { useState, type FormEvent } from 'react';
import {
  AlertCircle,
  ArrowLeft,
  Eye,
  EyeOff,
  Info,
  Lock,
  Mail,
  ShieldAlert,
} from 'lucide-react';
import {
  DEMO_ADMIN_EMAIL,
  DEMO_ADMIN_PASSWORD,
  DEMO_AUTH_DISCLOSURE,
  sanitizeAdminRedirect,
  validateDemoCredentials,
} from '../state/storage';
import { useAdmin } from '../state/AdminContext';
import { useRouter } from '../../router/RouterContext';
import {
  ADMIN_ENVIRONMENT,
  PHASE_01_RECORDED_BASELINE,
} from '../navigation/registry';
import { LOCAL_LOGO_URL, PRODUCTS } from '../../data/products';
import { Badge } from '../components/ui/Badge';
import { Button } from '../components/ui/Button';
import { Input } from '../components/ui/Input';
import { ThemeToggle } from '../components/shell/ThemeToggle';
import { ToastViewport } from '../components/ui/Toast';

export function AdminLoginPage() {
  const { signInDemo, reducedMotion, addToast } = useAdmin();
  const { location, navigate } = useRouter();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [rememberSession, setRememberSession] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [fieldErrors, setFieldErrors] = useState<{
    email?: string;
    password?: string;
  }>({});
  const [formError, setFormError] = useState<string | null>(null);

  const intendedDestination = sanitizeAdminRedirect(
    new URLSearchParams(location.search).get('redirect'),
  );

  const showcaseProducts = PRODUCTS.slice(0, 3);

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (submitting) return;

    const validation = validateDemoCredentials(email, password);
    if (!validation.ok) {
      setFieldErrors(validation.fieldErrors);
      setFormError(validation.formError ?? null);
      return;
    }

    setFieldErrors({});
    setFormError(null);
    setSubmitting(true);

    const completeSignIn = () => {
      signInDemo(email, rememberSession);
      setSubmitting(false);
      addToast({
        title: 'Demo session started',
        description: 'Welcome to the Isabel Frozen Products Administrator workspace.',
        variant: 'success',
      });
      navigate(intendedDestination, { replace: true });
    };

    if (reducedMotion) {
      completeSignIn();
    } else {
      window.setTimeout(completeSignIn, 220);
    }
  };

  const handleFillDemoCredentials = () => {
    setEmail(DEMO_ADMIN_EMAIL);
    setPassword(DEMO_ADMIN_PASSWORD);
    setFieldErrors({});
    setFormError(null);
  };

  return (
    <div className="min-h-[100svh] w-full grid grid-cols-1 lg:grid-cols-12">
      {/* Left Branded Visual Showcase Panel (Desktop) */}
      <section
        aria-label="Isabel Frozen Products Administrator Showcase"
        className="hidden lg:flex lg:col-span-6 xl:col-span-7 flex-col justify-between p-10 xl:p-14 border-r admin-login-showcase-grid relative overflow-hidden"
        style={{
          backgroundColor: '#14171F',
          borderColor: 'var(--admin-border)',
          color: '#F8F2EA',
        }}
      >
        {/* Top brand lockup */}
        <div className="flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <span
              className="w-11 h-11 rounded-xl flex items-center justify-center p-1.5 border"
              style={{
                backgroundColor: '#1E222B',
                borderColor: '#303641',
              }}
            >
              <img
                src={LOCAL_LOGO_URL}
                alt="Isabel Frozen Products"
                referrerPolicy="no-referrer"
                className="w-full h-full object-contain"
              />
            </span>
            <div>
              <p className="text-sm font-semibold tracking-tight text-[#F8F2EA]">
                Isabel Frozen Products
              </p>
              <p className="text-xs text-[#9CA3AF]">
                EMG Excelente Foods Inc.
              </p>
            </div>
          </div>
          <span
            className="admin-mono text-[11px] px-2.5 py-1 rounded-md border"
            style={{
              backgroundColor: 'rgba(176, 130, 53, 0.14)',
              borderColor: 'rgba(176, 130, 53, 0.36)',
              color: '#D7AA58',
            }}
          >
            {ADMIN_ENVIRONMENT.phaseLabel} · Step 01
          </span>
        </div>

        {/* Center editorial showcase with official packaging imagery */}
        <div className="my-auto py-8 max-w-xl space-y-8">
          <div className="space-y-3">
            <p
              className="text-xs font-semibold tracking-[0.14em] uppercase"
              style={{ color: '#D7AA58' }}
            >
              System Administrator Console
            </p>
            <h1 className="text-3xl xl:text-4xl font-semibold tracking-tight leading-[1.15] text-balance text-[#F8F2EA]">
              Unified control for the interactive storefront and 3D packaging catalog.
            </h1>
            <p className="text-sm xl:text-[15px] leading-relaxed text-[#9CA3AF]">
              Step 01 establishes the isolated administrator shell, dark and light
              theme system, and 12-module architecture while preserving the
              accepted Phase 01 public website baseline.
            </p>
          </div>

          {/* Official untouched packaging asset strip */}
          <div className="grid grid-cols-3 gap-4">
            {showcaseProducts.map((product) => (
              <div
                key={product.id}
                className="rounded-xl p-3.5 border flex flex-col items-center gap-3"
                style={{
                  backgroundColor: 'rgba(33, 37, 46, 0.72)',
                  borderColor: '#303641',
                }}
              >
                <div className="h-28 w-full flex items-center justify-center">
                  <img
                    src={product.localFrontImage}
                    alt={`${product.name} official packaging`}
                    referrerPolicy="no-referrer"
                    className="max-h-full max-w-full object-contain drop-shadow-[0_10px_18px_rgba(0,0,0,0.45)]"
                  />
                </div>
                <div className="w-full text-center">
                  <p className="text-xs font-semibold text-[#F8F2EA] truncate">
                    {product.name}
                  </p>
                  <p className="text-[11px] admin-mono text-[#9CA3AF] mt-0.5">
                    {product.weight} · ₱{product.price.toFixed(2)}
                  </p>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Bottom recorded baseline metadata */}
        <div
          className="pt-5 border-t flex flex-wrap items-center justify-between gap-3 text-xs text-[#9CA3AF]"
          style={{ borderColor: 'rgba(255, 255, 255, 0.09)' }}
        >
          <span className="admin-mono">
            {PHASE_01_RECORDED_BASELINE.productCount} Official Products ·{' '}
            {PHASE_01_RECORDED_BASELINE.officialAssetCount} WebP Assets ·{' '}
            {PHASE_01_RECORDED_BASELINE.plannedModuleCount} Planned Modules
          </span>
          <span className="admin-mono text-[11px]">
            Ref: {ADMIN_ENVIRONMENT.referenceId}
          </span>
        </div>
      </section>

      {/* Right Authentication Form Panel */}
      <section
        aria-label="Administrator sign in"
        className="lg:col-span-6 xl:col-span-5 flex flex-col min-h-[100svh]"
        style={{ backgroundColor: 'var(--admin-bg)' }}
      >
        {/* Top bar */}
        <div className="flex items-center justify-between gap-2 px-4 sm:px-8 pt-5 pb-2">
          <Button
            variant="ghost"
            size="sm"
            leftIcon={<ArrowLeft size={15} />}
            onClick={() => navigate('/')}
          >
            View Public Website
          </Button>
          <ThemeToggle />
        </div>

        {/* Centered form container */}
        <div className="flex-1 flex items-center justify-center px-4 sm:px-8 py-6">
          <div className="w-full max-w-md space-y-6">
            {/* Mobile / Tablet brand header */}
            <div className="flex items-center gap-3 lg:hidden">
              <span
                className="w-10 h-10 rounded-xl flex items-center justify-center p-1.5 border shrink-0"
                style={{
                  backgroundColor: 'var(--admin-card)',
                  borderColor: 'var(--admin-border)',
                }}
              >
                <img
                  src={LOCAL_LOGO_URL}
                  alt="Isabel Frozen Products"
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-contain"
                />
              </span>
              <div className="min-w-0">
                <p
                  className="text-sm font-semibold truncate"
                  style={{ color: 'var(--admin-text-primary)' }}
                >
                  Isabel Frozen Products
                </p>
                <p
                  className="text-xs truncate"
                  style={{ color: 'var(--admin-text-secondary)' }}
                >
                  Administrator Workspace · Step 01
                </p>
              </div>
            </div>

            {/* Form title */}
            <div className="space-y-1.5">
              <div className="flex items-center gap-2">
                <Badge variant="gold">Demo Access</Badge>
                <span
                  className="text-xs admin-mono"
                  style={{ color: 'var(--admin-text-secondary)' }}
                >
                  /admin/login
                </span>
              </div>
              <h2
                className="text-2xl font-semibold tracking-tight"
                style={{ color: 'var(--admin-text-primary)' }}
              >
                Sign in to Administrator
              </h2>
              <p
                className="text-sm leading-relaxed"
                style={{ color: 'var(--admin-text-secondary)' }}
              >
                Enter the demonstration credentials to preview the Phase 02
                Step 01 workspace shell.
              </p>
            </div>

            {/* Required Demonstration Environment Disclosure */}
            <div
              role="note"
              className="rounded-xl p-3.5 border flex items-start gap-2.5"
              style={{
                backgroundColor: 'var(--admin-warning-bg)',
                borderColor: 'var(--admin-warning-border)',
              }}
            >
              <ShieldAlert
                size={17}
                className="shrink-0 mt-0.5"
                style={{ color: 'var(--admin-warning-text)' }}
                aria-hidden="true"
              />
              <p
                className="text-xs font-medium leading-relaxed"
                style={{ color: 'var(--admin-warning-text)' }}
              >
                {DEMO_AUTH_DISCLOSURE}
              </p>
            </div>

            {/* Login Form Card */}
            <form
              onSubmit={handleSubmit}
              noValidate
              className="admin-surface-card rounded-xl p-5 sm:p-6 space-y-4"
            >
              {formError && (
                <div
                  role="alert"
                  className="rounded-lg p-3 border flex items-start gap-2.5"
                  style={{
                    backgroundColor: 'var(--admin-error-bg)',
                    borderColor: 'var(--admin-error-border)',
                  }}
                >
                  <AlertCircle
                    size={16}
                    className="shrink-0 mt-0.5"
                    style={{ color: 'var(--admin-error-text)' }}
                    aria-hidden="true"
                  />
                  <p
                    className="text-xs font-medium leading-relaxed"
                    style={{ color: 'var(--admin-error-text)' }}
                  >
                    {formError}
                  </p>
                </div>
              )}

              <Input
                label="Administrator Email"
                type="email"
                name="email"
                autoComplete="username"
                placeholder="admin@example.com"
                value={email}
                onChange={(event) => {
                  setEmail(event.target.value);
                  if (fieldErrors.email) {
                    setFieldErrors((prev) => ({ ...prev, email: undefined }));
                  }
                  if (formError) setFormError(null);
                }}
                error={fieldErrors.email}
                leftAdornment={<Mail size={16} />}
                required
              />

              <Input
                label="Password"
                type={showPassword ? 'text' : 'password'}
                name="password"
                autoComplete="current-password"
                placeholder="Enter demonstration password"
                value={password}
                onChange={(event) => {
                  setPassword(event.target.value);
                  if (fieldErrors.password) {
                    setFieldErrors((prev) => ({
                      ...prev,
                      password: undefined,
                    }));
                  }
                  if (formError) setFormError(null);
                }}
                error={fieldErrors.password}
                leftAdornment={<Lock size={16} />}
                rightAdornment={
                  <button
                    type="button"
                    onClick={() => setShowPassword((prev) => !prev)}
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                    aria-pressed={showPassword}
                    className="h-8 w-8 rounded-md inline-flex items-center justify-center cursor-pointer admin-btn-ghost"
                  >
                    {showPassword ? (
                      <EyeOff size={16} aria-hidden="true" />
                    ) : (
                      <Eye size={16} aria-hidden="true" />
                    )}
                  </button>
                }
                required
              />

              <div className="flex items-center justify-between gap-2 pt-0.5">
                <label className="inline-flex items-center gap-2.5 cursor-pointer select-none">
                  <input
                    type="checkbox"
                    checked={rememberSession}
                    onChange={(event) =>
                      setRememberSession(event.target.checked)
                    }
                    className="h-4 w-4 rounded accent-[#AC0303] cursor-pointer"
                  />
                  <span
                    className="text-xs font-medium"
                    style={{ color: 'var(--admin-text-secondary)' }}
                  >
                    Remember demo session
                  </span>
                </label>

                {intendedDestination !== '/admin/dashboard' && (
                  <span
                    className="text-[11px] admin-mono truncate max-w-[160px]"
                    style={{ color: 'var(--admin-text-muted)' }}
                    title={`After sign-in: ${intendedDestination}`}
                  >
                    → {intendedDestination}
                  </span>
                )}
              </div>

              <Button
                type="submit"
                variant="primary"
                size="lg"
                loading={submitting}
                className="w-full mt-1"
              >
                {submitting ? 'Signing in…' : 'Sign In'}
              </Button>
            </form>

            {/* Clearly labeled Demo Credentials panel */}
            <div
              className="rounded-xl p-4 border space-y-3"
              style={{
                backgroundColor: 'var(--admin-surface)',
                borderColor: 'var(--admin-border)',
              }}
            >
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <Info
                    size={15}
                    style={{ color: 'var(--admin-brand-gold-text)' }}
                    aria-hidden="true"
                  />
                  <p
                    className="text-xs font-semibold"
                    style={{ color: 'var(--admin-text-primary)' }}
                  >
                    Demo Credentials
                  </p>
                </div>
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={handleFillDemoCredentials}
                >
                  Fill demo fields
                </Button>
              </div>

              <dl className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs">
                <div
                  className="rounded-lg px-3 py-2 border"
                  style={{
                    backgroundColor: 'var(--admin-bg)',
                    borderColor: 'var(--admin-border-subtle)',
                  }}
                >
                  <dt
                    className="text-[10px] uppercase tracking-wider font-medium"
                    style={{ color: 'var(--admin-text-muted)' }}
                  >
                    Email
                  </dt>
                  <dd
                    className="admin-mono mt-0.5 font-medium break-all"
                    style={{ color: 'var(--admin-text-primary)' }}
                  >
                    {DEMO_ADMIN_EMAIL}
                  </dd>
                </div>
                <div
                  className="rounded-lg px-3 py-2 border"
                  style={{
                    backgroundColor: 'var(--admin-bg)',
                    borderColor: 'var(--admin-border-subtle)',
                  }}
                >
                  <dt
                    className="text-[10px] uppercase tracking-wider font-medium"
                    style={{ color: 'var(--admin-text-muted)' }}
                  >
                    Password
                  </dt>
                  <dd
                    className="admin-mono mt-0.5 font-medium break-all"
                    style={{ color: 'var(--admin-text-primary)' }}
                  >
                    {DEMO_ADMIN_PASSWORD}
                  </dd>
                </div>
              </dl>
            </div>
          </div>
        </div>
      </section>

      <ToastViewport />
    </div>
  );
}
