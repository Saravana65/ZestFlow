import {
  Activity,
  CalendarClock,
  FlaskConical,
  Home,
  Layers,
  MapPinned,
  ReceiptText,
  ShoppingCart,
  Store,
  User,
  X,
} from 'lucide-react';
import type { AppRoute } from '../hooks/useRouter';

interface NavItem {
  label: string;
  path: string;
  routeNames: AppRoute['name'][];
  icon: typeof Home;
}

interface NavGroup {
  heading: string;
  items: readonly NavItem[];
}

const NAV_GROUPS: readonly NavGroup[] = [
  {
    heading: 'Customer',
    items: [
      { label: 'Home', path: '/', routeNames: ['home', 'search'], icon: Home },
      {
        label: 'Restaurants',
        path: '/restaurants',
        routeNames: ['restaurants', 'restaurant-detail'],
        icon: Store,
      },
      { label: 'Cart', path: '/cart', routeNames: ['cart', 'checkout'], icon: ShoppingCart },
      { label: 'My Orders', path: '/orders', routeNames: ['orders'], icon: ReceiptText },
      { label: 'Live Tracking', path: '/tracking', routeNames: ['tracking'], icon: MapPinned },
      {
        label: 'Scheduled Orders',
        path: '/scheduled',
        routeNames: ['scheduled'],
        icon: CalendarClock,
      },
      {
        label: 'Profile & Addresses',
        path: '/profile',
        routeNames: ['profile', 'addresses', 'favorites'],
        icon: User,
      },
    ],
  },
  {
    heading: 'Delivery Intelligence',
    items: [
      { label: 'Food Pooling', path: '/pooling', routeNames: ['pooling'], icon: Layers },
      { label: 'Kitchen Pulse', path: '/pulse', routeNames: ['pulse'], icon: Activity },
    ],
  },
  {
    heading: 'Engineering',
    items: [
      {
        label: 'Command Centre',
        path: '/command-centre',
        routeNames: ['command-centre'],
        icon: Activity,
      },
      {
        label: 'Simulation Lab',
        path: '/simulation-lab',
        routeNames: ['simulation-lab'],
        icon: FlaskConical,
      },
    ],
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
    <nav aria-label="Primary navigation" className="flex flex-col gap-4 p-3">
      {NAV_GROUPS.map((group) => (
        <div key={group.heading} className="space-y-1">
          <p className="px-3 text-[11px] font-semibold uppercase tracking-wider text-neutral-400">
            {group.heading}
          </p>
          {group.items.map((item) => {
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
                className={`flex w-full items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition-colors duration-150 ${
                  isActive
                    ? 'bg-[#FFF3E8] text-[#B85400] font-semibold'
                    : 'text-[#171717] hover:bg-[#F5F5F5]'
                }`}
              >
                <Icon
                  className={`h-4 w-4 shrink-0 ${isActive ? 'text-[#FC8019]' : 'text-neutral-500'}`}
                  aria-hidden="true"
                />
                <span>{item.label}</span>
              </button>
            );
          })}
        </div>
      ))}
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
