import {
  Activity,
  CalendarClock,
  FlaskConical,
  Home,
  Layers,
  MapPinned,
  ReceiptText,
  Store,
  X,
} from 'lucide-react';
import type { AppRoute } from '../hooks/useRouter';

interface NavItem {
  label: string;
  path: string;
  routeNames: AppRoute['name'][];
  icon: typeof Home;
}

const NAV_ITEMS: readonly NavItem[] = [
  { label: 'Home', path: '/', routeNames: ['home'], icon: Home },
  {
    label: 'Restaurants',
    path: '/restaurants',
    routeNames: ['restaurants', 'restaurant-detail'],
    icon: Store,
  },
  { label: 'My Orders', path: '/orders', routeNames: ['orders'], icon: ReceiptText },
  { label: 'Live Tracking', path: '/tracking', routeNames: ['tracking'], icon: MapPinned },
  {
    label: 'Scheduled Orders',
    path: '/scheduled',
    routeNames: ['scheduled'],
    icon: CalendarClock,
  },
  { label: 'Food Pooling', path: '/pooling', routeNames: ['pooling'], icon: Layers },
  { label: 'Kitchen Pulse', path: '/pulse', routeNames: ['pulse'], icon: Activity },
  {
    label: 'Simulation Lab',
    path: '/simulation-lab',
    routeNames: ['simulation-lab'],
    icon: FlaskConical,
  },
];

interface AppSidebarProps {
  currentRoute: AppRoute;
  mobileOpen: boolean;
  onCloseMobile: () => void;
  onNavigate: (path: string) => void;
}

export function AppSidebar({
  currentRoute,
  mobileOpen,
  onCloseMobile,
  onNavigate,
}: AppSidebarProps) {
  const handleSelect = (path: string): void => {
    onNavigate(path);
    onCloseMobile();
  };

  const navContent = (
    <nav aria-label="Primary navigation" className="flex flex-col gap-1 p-3">
      {NAV_ITEMS.map((item) => {
        const Icon = item.icon;
        const isActive = item.routeNames.includes(currentRoute.name);
        return (
          <button
            key={item.path}
            type="button"
            onClick={() => {
              handleSelect(item.path);
            }}
            aria-current={isActive ? 'page' : undefined}
            className={`flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-colors ${
              isActive ? 'bg-[#FFF3E8] text-[#FC8019]' : 'text-[#171717] hover:bg-[#F5F5F5]'
            }`}
          >
            <Icon
              className={`h-4 w-4 shrink-0 ${isActive ? 'text-[#FC8019]' : 'text-neutral-600'}`}
              aria-hidden="true"
            />
            <span>{item.label}</span>
          </button>
        );
      })}
    </nav>
  );

  return (
    <>
      <aside className="hidden lg:block w-56 shrink-0 border-r border-[#E5E5E5] bg-white">
        {navContent}
      </aside>

      {mobileOpen && (
        <div className="fixed inset-0 z-40 flex lg:hidden">
          <div
            className="fixed inset-0 bg-neutral-900/30"
            onClick={onCloseMobile}
            aria-hidden="true"
          />
          <aside className="relative z-50 w-64 border-r border-[#E5E5E5] bg-white flex flex-col">
            <div className="flex h-14 items-center justify-between border-b border-[#E5E5E5] px-4">
              <span className="text-sm font-semibold text-[#171717]">Navigation</span>
              <button
                type="button"
                onClick={onCloseMobile}
                aria-label="Close navigation menu"
                className="rounded-lg p-1 text-neutral-500 hover:bg-[#F5F5F5]"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>
            {navContent}
          </aside>
        </div>
      )}
    </>
  );
}
