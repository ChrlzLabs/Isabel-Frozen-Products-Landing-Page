import { useState } from 'react';
import { ChevronDown, ExternalLink, LogOut, Settings } from 'lucide-react';
import { useAdmin } from '../../state/AdminContext';
import { useRouter } from '../../../router/RouterContext';
import { DropdownMenu } from '../ui/DropdownMenu';

export function ProfileMenu() {
  const { session, signOutDemo, addToast } = useAdmin();
  const { navigate } = useRouter();
  const [open, setOpen] = useState(false);

  const displayName = session?.displayName ?? 'Elena Reyes';
  const email = session?.email ?? 'admin@example.com';
  const role = session?.role ?? 'System Administrator (Demo)';
  const initials = displayName
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? '')
    .join('');

  const handleLogout = () => {
    setOpen(false);
    signOutDemo();
    addToast({
      title: 'Signed out',
      description: 'Demo administrator session cleared.',
      variant: 'info',
    });
    navigate('/admin/login', { replace: true });
  };

  return (
    <DropdownMenu
      open={open}
      onOpenChange={setOpen}
      ariaLabel="Administrator profile menu"
      widthClass="w-64"
      trigger={
        <button
          type="button"
          onClick={() => setOpen((prev) => !prev)}
          aria-label="Open administrator profile menu"
          aria-expanded={open}
          aria-haspopup="menu"
          className="inline-flex items-center gap-2 h-9 pl-1.5 pr-2.5 rounded-lg border cursor-pointer shrink-0 admin-btn-secondary"
        >
          <span
            className="w-6 h-6 rounded-md flex items-center justify-center text-[11px] font-semibold shrink-0"
            style={{
              backgroundColor: 'var(--admin-brand-red)',
              color: '#ffffff',
            }}
            aria-hidden="true"
          >
            {initials || 'ER'}
          </span>
          <span className="hidden lg:inline text-xs font-medium max-w-[110px] truncate">
            {displayName}
          </span>
          <ChevronDown
            size={14}
            style={{ color: 'var(--admin-text-muted)' }}
            aria-hidden="true"
          />
        </button>
      }
    >
      <div
        className="px-4 py-3 border-b"
        style={{ borderColor: 'var(--admin-border)' }}
      >
        <p
          className="text-sm font-semibold truncate"
          style={{ color: 'var(--admin-text-primary)' }}
        >
          {displayName}
        </p>
        <p
          className="text-xs truncate mt-0.5"
          style={{ color: 'var(--admin-text-secondary)' }}
        >
          {role}
        </p>
        <p
          className="text-[11px] admin-mono truncate mt-1"
          style={{ color: 'var(--admin-text-muted)' }}
        >
          {email}
        </p>
      </div>

      <div className="p-1.5 space-y-0.5">
        <button
          type="button"
          role="menuitem"
          onClick={() => {
            setOpen(false);
            navigate('/admin/settings');
          }}
          className="w-full flex items-center gap-2.5 px-3 py-2 rounded-lg text-xs font-medium cursor-pointer admin-interactive-row"
          style={{ color: 'var(--admin-text-primary)' }}
        >
          <Settings
            size={15}
            style={{ color: 'var(--admin-text-secondary)' }}
            aria-hidden="true"
          />
          Settings & Configuration
        </button>

        <button
          type="button"
          role="menuitem"
          onClick={() => {
            setOpen(false);
            navigate('/');
          }}
          className="w-full flex items-center gap-2.5 px-3 py-2 rounded-lg text-xs font-medium cursor-pointer admin-interactive-row"
          style={{ color: 'var(--admin-text-primary)' }}
        >
          <ExternalLink
            size={15}
            style={{ color: 'var(--admin-text-secondary)' }}
            aria-hidden="true"
          />
          View Public Website
        </button>
      </div>

      <div
        className="p-1.5 border-t"
        style={{ borderColor: 'var(--admin-border)' }}
      >
        <button
          type="button"
          role="menuitem"
          onClick={handleLogout}
          className="w-full flex items-center gap-2.5 px-3 py-2 rounded-lg text-xs font-medium cursor-pointer admin-interactive-row"
          style={{ color: 'var(--admin-error-text)' }}
        >
          <LogOut size={15} aria-hidden="true" />
          Logout
        </button>
      </div>
    </DropdownMenu>
  );
}
