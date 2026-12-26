import { useState } from 'react';
import {
  Activity,
  CalendarClock,
  FlaskConical,
  Home,
  Layers,
  MapPinned,
  MoreHorizontal,
  ReceiptText,
  ShoppingCart,
  User,
} from 'lucide-react';
import type { AppRoute } from '../hooks/useRouter';

interface MobileBottomNavProps {
  currentRoute: AppRoute;
  onNavigate: (path: string) => void;
}

const PRIMARY_TABS: readonly {
  label: string;
  path: string;
  routeNames: AppRoute['name'][];
  icon: typeof Home;
}[] = [
  { label: 'Home', path: '/', routeNames: ['home', 'search', 'restaurants', 'restaurant-detail'], icon: Home },
  {
    label: 'Cart',
    path: '/cart',
    routeNames: ['cart', 'checkout'],
    icon: ShoppingCart,
  },
  { label: 'Orders', path: '/orders', routeNames: ['orders'], icon: ReceiptText },
  { label: 'Profile', path: '/profile', routeNames: ['profile', 'addresses', 'favorites'], icon: User },
];

const MORE_ITEMS: readonly {
  label: string;
  path: string;
  routeNames: AppRoute['name'][];
  icon: typeof CalendarClock;
}[] = [
  { label: 'Live Tracking', path: '/tracking', routeNames: ['tracking'], icon: MapPinned },
  { label: 'Scheduled Orders', path: '/scheduled', routeNames: ['scheduled'], icon: CalendarClock },
  { label: 'Food Pooling', path: '/pooling', routeNames: ['pooling'], icon: Layers },
  { label: 'Kitchen Pulse', path: '/pulse', routeNames: ['pulse'], icon: Activity },
  { label: 'Command Centre', path: '/command-centre', routeNames: ['command-centre'], icon: Activity },
  {
    label: 'Simulation Lab',
    path: '/simulation-lab',
    routeNames: ['simulation-lab'],
    icon: FlaskConical,
  },
];

export function MobileBottomNav({ currentRoute, onNavigate }: MobileBottomNavProps) {
  const [moreOpen, setMoreOpen] = useState(false);
  const moreActive = MORE_ITEMS.some((item) => item.routeNames.includes(currentRoute.name));

  return (
    <div className="fixed inset-x-0 bottom-0 z-40 border-t border-[#E5E5E5] bg-white pb-[env(safe-area-inset-bottom)] lg:hidden">
      {moreOpen && (
        <div
          role="menu"
          aria-label="More navigation options"
          className="border-b border-[#E5E5E5] bg-white px-3 py-2 grid grid-cols-2 gap-1.5"
        >
          {MORE_ITEMS.map((item) => {
            const Icon = item.icon;
            const isActive = item.routeNames.includes(currentRoute.name);
            return (
              <button
                key={item.path}
                type="button"
                role="menuitem"
                onClick={() => {
                  onNavigate(item.path);
                  setMoreOpen(false);
                }}
                className={`flex min-h-[44px] items-center gap-2 rounded-lg px-3 py-2 text-xs font-medium ${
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
      )}

      <nav aria-label="Mobile navigation" className="grid grid-cols-5">
        {PRIMARY_TABS.map((tab) => {
          const Icon = tab.icon;
          const isActive = tab.routeNames.includes(currentRoute.name);
          return (
            <button
              key={tab.path}
              type="button"
              aria-current={isActive ? 'page' : undefined}
              onClick={() => {
                setMoreOpen(false);
                onNavigate(tab.path);
              }}
              className={`flex min-h-[48px] flex-col items-center justify-center gap-0.5 px-1 py-1.5 text-[11px] font-medium ${
                isActive ? 'text-[#B85400]' : 'text-neutral-600'
              }`}
            >
              <Icon
                className={`h-4 w-4 ${isActive ? 'text-[#FC8019]' : 'text-neutral-500'}`}
                aria-hidden="true"
              />
              <span>{tab.label}</span>
            </button>
          );
        })}

        <button
          type="button"
          aria-expanded={moreOpen}
          aria-label="More navigation"
          onClick={() => {
            setMoreOpen((prev) => !prev);
          }}
          className={`flex min-h-[48px] flex-col items-center justify-center gap-0.5 px-1 py-1.5 text-[11px] font-medium ${
            moreActive || moreOpen ? 'text-[#B85400]' : 'text-neutral-600'
          }`}
        >
          <MoreHorizontal
            className={`h-4 w-4 ${moreActive || moreOpen ? 'text-[#FC8019]' : 'text-neutral-500'}`}
            aria-hidden="true"
          />
          <span>More</span>
        </button>
      </nav>
    </div>
  );
}
