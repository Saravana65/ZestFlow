import { Suspense, lazy, useEffect, useState } from 'react';
import { AlertCircle } from 'lucide-react';
import { MotionConfig, motion } from 'motion/react';
import { AppHeader } from '../components/AppHeader';
import { AppSidebar } from '../components/AppSidebar';
import { DevToolsDrawer } from '../components/DevToolsDrawer';
import { MobileBottomNav } from '../components/MobileBottomNav';
import { CartReplaceModal } from '../features/commerce/CartReplaceModal';
import { LocationSelectorModal } from '../components/LocationSelectorModal';
import { useRouter } from '../hooks/useRouter';
import { useSimulationConnection } from '../hooks/useSimulationConnection';
import { useLocationStore } from '../store/locationStore';
import { useSimulationStore } from '../store/simulationStore';

const CustomerHomePage = lazy(() =>
  import('../features/commerce/CustomerHomePage').then((m) => ({ default: m.CustomerHomePage })),
);
const CustomerRestaurantPage = lazy(() =>
  import('../features/commerce/CustomerRestaurantPage').then((m) => ({
    default: m.CustomerRestaurantPage,
  })),
);
const CartPage = lazy(() =>
  import('../features/commerce/CartPage').then((m) => ({ default: m.CartPage })),
);
const CheckoutPage = lazy(() =>
  import('../features/commerce/CheckoutPage').then((m) => ({ default: m.CheckoutPage })),
);
const CustomerOrdersPage = lazy(() =>
  import('../features/commerce/CustomerOrdersPage').then((m) => ({
    default: m.CustomerOrdersPage,
  })),
);
const ProfilePage = lazy(() =>
  import('../features/commerce/ProfilePage').then((m) => ({ default: m.ProfilePage })),
);
const FoodPoolingPage = lazy(() =>
  import('../features/chaos/FoodPoolingPage').then((m) => ({ default: m.FoodPoolingPage })),
);
const LiveTrackingPage = lazy(() =>
  import('../features/map/LiveTrackingPage').then((m) => ({ default: m.LiveTrackingPage })),
);
const ScheduledOrdersPage = lazy(() =>
  import('../features/orders/ScheduledOrdersPage').then((m) => ({
    default: m.ScheduledOrdersPage,
  })),
);
const KitchenPulsePage = lazy(() =>
  import('../features/telemetry/KitchenPulsePage').then((m) => ({ default: m.KitchenPulsePage })),
);
const SimulationLabPage = lazy(() =>
  import('../features/telemetry/SimulationLabPage').then((m) => ({
    default: m.SimulationLabPage,
  })),
);
const CommandCentrePage = lazy(() =>
  import('../features/command-centre/CommandCentrePage').then((m) => ({
    default: m.CommandCentrePage,
  })),
);

function RouteLoadingFallback() {
  return (
    <div
      role="status"
      aria-label="Loading page"
      className="rounded-xl border border-[#E5E5E5] bg-white p-6 space-y-3"
    >
      <div className="h-5 w-44 animate-pulse rounded bg-[#F5F5F5]" />
      <div className="h-4 w-72 animate-pulse rounded bg-[#F5F5F5]" />
      <div className="h-32 w-full animate-pulse rounded-lg bg-[#F5F5F5]" />
    </div>
  );
}

export function App() {
  useSimulationConnection();

  const loadLocations = useLocationStore((state) => state.loadLocations);
  useEffect(() => {
    void loadLocations();
  }, [loadLocations]);

  const { route, navigate } = useRouter();
  const connectionStatus = useSimulationStore((state) => state.connectionStatus);
  const snapshot = useSimulationStore((state) => state.snapshot);
  const isStale = useSimulationStore((state) => state.isStale);
  const lastError = useSimulationStore((state) => state.lastError);

  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [devDrawerOpen, setDevDrawerOpen] = useState(false);

  const isLiveDataInterrupted =
    isStale ||
    connectionStatus === 'error' ||
    (connectionStatus === 'disconnected' && (snapshot !== null || lastError !== null));

  const renderPage = () => {
    switch (route.name) {
      case 'home':
      case 'search':
      case 'restaurants':
        return <CustomerHomePage onNavigate={navigate} />;
      case 'restaurant-detail':
        return <CustomerRestaurantPage restaurantId={route.restaurantId} onNavigate={navigate} />;
      case 'cart':
        return <CartPage onNavigate={navigate} />;
      case 'checkout':
        return <CheckoutPage onNavigate={navigate} />;
      case 'orders':
        return <CustomerOrdersPage onNavigate={navigate} />;
      case 'profile':
      case 'addresses':
      case 'favorites':
        return <ProfilePage onNavigate={navigate} />;
      case 'scheduled':
        return (
          <ScheduledOrdersPage
            snapshot={snapshot}
            isStale={isLiveDataInterrupted}
            onNavigate={navigate}
          />
        );
      case 'tracking':
        if (route.orderId?.startsWith('ZFO-')) {
          return <CustomerOrdersPage selectedOrderId={route.orderId} onNavigate={navigate} />;
        }
        return (
          <LiveTrackingPage
            {...(route.orderId ? { initialOrderId: route.orderId } : {})}
            snapshot={snapshot}
            connectionStatus={connectionStatus}
            isLiveDataInterrupted={isLiveDataInterrupted}
          />
        );
      case 'pooling':
        return <FoodPoolingPage />;
      case 'pulse':
        return <KitchenPulsePage />;
      case 'simulation-lab':
        return (
          <SimulationLabPage
            snapshot={snapshot}
            connectionStatus={connectionStatus}
            isLiveDataInterrupted={isLiveDataInterrupted}
          />
        );
      case 'command-centre':
        return <CommandCentrePage />;
    }
  };

  return (
    <MotionConfig reducedMotion="user">
      <div className="min-h-screen bg-[#FFFFFF] text-[#171717] flex flex-col">
        <AppHeader
          simTime={snapshot?.sim_time}
          onNavigate={navigate}
          onToggleMobileMenu={() => {
            setMobileMenuOpen((open) => !open);
          }}
          onOpenDevTools={() => {
            setDevDrawerOpen(true);
          }}
        />

        <div className="mx-auto flex w-full max-w-[1600px] flex-1">
          <AppSidebar
            currentRoute={route}
            mobileOpen={mobileMenuOpen}
            onCloseMobile={() => {
              setMobileMenuOpen(false);
            }}
            onNavigate={navigate}
          />

          <main className="min-w-0 flex-1 bg-[#F5F5F5]/50 p-4 pb-20 sm:p-6 lg:pb-6 space-y-4">
            {isLiveDataInterrupted && (
              <div
                role="status"
                className="flex items-center gap-2.5 rounded-lg border border-orange-200 bg-[#FFF3E8] px-4 py-2 text-xs text-orange-900"
              >
                <AlertCircle className="h-4 w-4 shrink-0 text-[#FC8019]" aria-hidden="true" />
                <span>Live updates are temporarily interrupted. Reconnecting automatically.</span>
              </div>
            )}

            <motion.div
              key={route.name}
              initial={{ opacity: 0, y: 4 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.15 }}
            >
              <Suspense fallback={<RouteLoadingFallback />}>{renderPage()}</Suspense>
            </motion.div>
          </main>
        </div>

        <MobileBottomNav currentRoute={route} onNavigate={navigate} />
        <CartReplaceModal />
        <LocationSelectorModal />

        {import.meta.env.DEV && (
          <DevToolsDrawer
            open={devDrawerOpen}
            onClose={() => {
              setDevDrawerOpen(false);
            }}
          />
        )}
      </div>
    </MotionConfig>
  );
}
