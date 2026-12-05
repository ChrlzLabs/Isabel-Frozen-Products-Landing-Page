import type { AdminNavigationItem } from '../types/admin';
import { PlannedModulePlaceholder } from '../components/ui/PlannedModulePlaceholder';

export interface PlannedModulePageProps {
  item: AdminNavigationItem;
}

export function PlannedModulePage({ item }: PlannedModulePageProps) {
  return <PlannedModulePlaceholder item={item} />;
}
