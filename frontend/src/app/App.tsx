import { useEffect, useState } from 'react';
import { AlertCircle } from 'lucide-react';
import { MotionConfig, motion } from 'motion/react';
import { AppHeader } from '../components/AppHeader';
import { AppSidebar } from '../components/AppSidebar';
import { DevToolsDrawer } from '../components/DevToolsDrawer';
import { FoodPoolingPage } from '../features/chaos/FoodPoolingPage';
import { LiveTrackingPage } from '../features/map/LiveTrackingPage';
import { OrdersPage } from '../features/orders/OrdersPage';
import { ScheduledOrdersPage } from '../features/orders/ScheduledOrdersPage';
import { HomePage } from '../features/storefront/HomePage';
import { RestaurantDetailPage } from '../features/storefront/RestaurantDetailPage';
import { RestaurantsPage } from '../features/storefront/RestaurantsPage';
import { KitchenPulsePage } from '../features/telemetry/KitchenPulsePage';
import { SimulationLabPage } from '../features/telemetry/SimulationLabPage';
import { useRouter } from '../hooks/useRouter';
import { useSimulationConnection } from '../hooks/useSimulationConnection';
import { useLocationStore } from '../store/locationStore';
import { useSimulationStore } from '../store/simulationStore';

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
        return <HomePage snapshot={snapshot} onNavigate={navigate} />;
      case 'restaurants':
        return <RestaurantsPage onNavigate={navigate} />;
      case 'restaurant-detail':
        return (
          <RestaurantDetailPage
            restaurantId={route.restaurantId}
            snapshot={snapshot}
            onNavigate={navigate}
          />
        );
      case 'orders':
        return <OrdersPage snapshot={snapshot} initialTab="all" onNavigate={navigate} />;
      case 'scheduled':
        return (
          <ScheduledOrdersPage
            snapshot={snapshot}
            isStale={isLiveDataInterrupted}
            onNavigate={navigate}
          />
        );
      case 'tracking':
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

          <main className="min-w-0 flex-1 bg-[#F5F5F5]/50 p-4 sm:p-6 space-y-4">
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
              {renderPage()}
            </motion.div>
          </main>
        </div>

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
