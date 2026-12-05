import {
  Box,
  FileText,
  History,
  Image,
  Layers,
  LayoutDashboard,
  Monitor,
  Package,
  Palette,
  Settings,
  Sparkles,
  Star,
} from 'lucide-react';
import type { AdminIconName } from '../../types/admin';

interface AdminIconProps {
  name: AdminIconName;
  size?: number;
  className?: string;
}

export function AdminIcon({ name, size = 18, className = '' }: AdminIconProps) {
  const props = { size, className, 'aria-hidden': true as const, strokeWidth: 1.85 };
  switch (name) {
    case 'layout-dashboard':
      return <LayoutDashboard {...props} />;
    case 'package':
      return <Package {...props} />;
    case 'star':
      return <Star {...props} />;
    case 'image':
      return <Image {...props} />;
    case 'layers':
      return <Layers {...props} />;
    case 'box':
      return <Box {...props} />;
    case 'palette':
      return <Palette {...props} />;
    case 'sparkles':
      return <Sparkles {...props} />;
    case 'file-text':
      return <FileText {...props} />;
    case 'monitor':
      return <Monitor {...props} />;
    case 'history':
      return <History {...props} />;
    case 'settings':
      return <Settings {...props} />;
  }
}
