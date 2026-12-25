import { useCallback, useEffect, useState } from 'react';

export type AppRoute =
  | { name: 'home' }
  | { name: 'restaurants' }
  | { name: 'restaurant-detail'; restaurantId: string }
  | { name: 'orders' }
  | { name: 'tracking'; orderId?: string }
  | { name: 'scheduled' }
  | { name: 'pooling' }
  | { name: 'pulse' }
  | { name: 'simulation-lab' }
  | { name: 'command-centre' };

const NAVIGATE_EVENT = 'zestflow:navigate';

export function navigateTo(path: string): void {
  if (window.location.pathname === path) {
    return;
  }
  window.history.pushState({}, '', path);
  window.dispatchEvent(new Event(NAVIGATE_EVENT));
}

export function matchRoute(pathname: string): AppRoute {
  const clean = pathname.replace(/\/+$/, '') || '/';

  if (clean === '/') {
    return { name: 'home' };
  }
  if (clean === '/restaurants') {
    return { name: 'restaurants' };
  }
  if (clean.startsWith('/restaurants/')) {
    const id = decodeURIComponent(clean.slice('/restaurants/'.length));
    if (id) {
      return { name: 'restaurant-detail', restaurantId: id };
    }
    return { name: 'restaurants' };
  }
  if (clean === '/orders') {
    return { name: 'orders' };
  }
  if (clean === '/tracking') {
    return { name: 'tracking' };
  }
  if (clean.startsWith('/tracking/')) {
    const orderId = decodeURIComponent(clean.slice('/tracking/'.length));
    return orderId ? { name: 'tracking', orderId } : { name: 'tracking' };
  }
  if (clean === '/scheduled') {
    return { name: 'scheduled' };
  }
  if (clean === '/pooling') {
    return { name: 'pooling' };
  }
  if (clean === '/pulse') {
    return { name: 'pulse' };
  }
  if (clean === '/simulation-lab') {
    return { name: 'simulation-lab' };
  }
  if (clean === '/command-centre') {
    return { name: 'command-centre' };
  }
  return { name: 'home' };
}

export function useRouter(): {
  pathname: string;
  route: AppRoute;
  navigate: (path: string) => void;
} {
  const [pathname, setPathname] = useState<string>(() => window.location.pathname || '/');

  useEffect(() => {
    const syncPath = (): void => {
      setPathname(window.location.pathname || '/');
    };
    window.addEventListener('popstate', syncPath);
    window.addEventListener(NAVIGATE_EVENT, syncPath);
    return () => {
      window.removeEventListener('popstate', syncPath);
      window.removeEventListener(NAVIGATE_EVENT, syncPath);
    };
  }, []);

  const navigate = useCallback((path: string) => {
    navigateTo(path);
  }, []);

  return {
    pathname,
    route: matchRoute(pathname),
    navigate,
  };
}
