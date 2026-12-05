import { useState } from 'react';
import { Bell, CheckCheck } from 'lucide-react';
import { useAdmin } from '../../state/AdminContext';
import { DropdownMenu } from '../ui/DropdownMenu';

export function NotificationMenu() {
  const {
    notifications,
    unreadNotificationCount,
    markNotificationRead,
    markAllNotificationsRead,
  } = useAdmin();
  const [open, setOpen] = useState(false);

  return (
    <DropdownMenu
      open={open}
      onOpenChange={setOpen}
      ariaLabel="Workspace notifications"
      widthClass="w-80"
      trigger={
        <button
          type="button"
          onClick={() => setOpen((prev) => !prev)}
          aria-label={
            unreadNotificationCount > 0
              ? `Notifications (${unreadNotificationCount} unread)`
              : 'Notifications'
          }
          aria-expanded={open}
          aria-haspopup="menu"
          className="relative inline-flex items-center justify-center h-9 w-9 rounded-lg border cursor-pointer shrink-0 admin-btn-secondary"
        >
          <Bell size={16} aria-hidden="true" />
          {unreadNotificationCount > 0 && (
            <span
              className="absolute -top-1 -right-1 min-w-[18px] h-[18px] px-1 rounded-full text-[10px] font-semibold flex items-center justify-center admin-tabular"
              style={{
                backgroundColor: 'var(--admin-brand-red)',
                color: '#ffffff',
              }}
            >
              {unreadNotificationCount}
            </span>
          )}
        </button>
      }
    >
      <div
        className="flex items-center justify-between px-4 py-3 border-b"
        style={{ borderColor: 'var(--admin-border)' }}
      >
        <div>
          <p
            className="text-xs font-semibold"
            style={{ color: 'var(--admin-text-primary)' }}
          >
            Workspace Notices
          </p>
          <p
            className="text-[11px]"
            style={{ color: 'var(--admin-text-secondary)' }}
          >
            Local demonstration notices
          </p>
        </div>
        {unreadNotificationCount > 0 && (
          <button
            type="button"
            onClick={markAllNotificationsRead}
            className="inline-flex items-center gap-1 text-[11px] font-medium cursor-pointer hover:underline"
            style={{ color: 'var(--admin-brand-gold-text)' }}
          >
            <CheckCheck size={13} aria-hidden="true" />
            Mark all read
          </button>
        )}
      </div>

      <div className="divide-y" style={{ borderColor: 'var(--admin-border-subtle)' }}>
        {notifications.map((notice) => (
          <button
            key={notice.id}
            type="button"
            role="menuitem"
            onClick={() => markNotificationRead(notice.id)}
            className="w-full text-left px-4 py-3 cursor-pointer admin-interactive-row block"
          >
            <div className="flex items-center justify-between gap-2">
              <span
                className="text-xs font-semibold truncate"
                style={{ color: 'var(--admin-text-primary)' }}
              >
                {notice.title}
              </span>
              <span
                className="text-[10px] font-medium admin-mono shrink-0"
                style={{
                  color: notice.read
                    ? 'var(--admin-text-muted)'
                    : 'var(--admin-brand-gold-text)',
                }}
              >
                {notice.read ? notice.timestampLabel : `${notice.timestampLabel} · Unread`}
              </span>
            </div>
            <p
              className="mt-1 text-xs leading-relaxed"
              style={{ color: 'var(--admin-text-secondary)' }}
            >
              {notice.message}
            </p>
          </button>
        ))}
      </div>
    </DropdownMenu>
  );
}
