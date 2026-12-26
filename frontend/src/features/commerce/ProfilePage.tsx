import { useEffect, useState } from 'react';
import { Heart, LogOut, MapPin, Plus, User } from 'lucide-react';
import {
  addCustomerAddress,
  customerLogin,
  customerRegister,
  fetchCommerceRestaurants,
  fetchCustomerAddresses,
  fetchCustomerFavorites,
  type CommerceRestaurant,
} from '../../services/commerceApi';
import { useCustomerAuthStore } from '../../store/customerAuthStore';

interface ProfilePageProps {
  initialTab?: 'profile' | 'addresses' | 'favorites';
  onNavigate: (path: string) => void;
}

export function ProfilePage({ initialTab = 'profile', onNavigate }: ProfilePageProps) {
  const { token, email, fullName, customerId, setSession, clearSession } = useCustomerAuthStore();
  const [tab, setTab] = useState<'profile' | 'addresses' | 'favorites'>(initialTab);
  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [formEmail, setFormEmail] = useState('customer@zestflow.local');
  const [formPassword, setFormPassword] = useState('CustDev#2026');
  const [formName, setFormName] = useState('Demo Campus Customer');
  const [err, setErr] = useState<string | null>(null);

  const [addresses, setAddresses] = useState<
    Array<{ address_id: string; label: string; display_address: string; lat: number; lon: number }>
  >([]);
  const [newLabel, setNewLabel] = useState('');
  const [newAddr, setNewAddr] = useState('');
  const [favIds, setFavIds] = useState<string[]>([]);
  const [restaurants, setRestaurants] = useState<CommerceRestaurant[]>([]);

  useEffect(() => {
    setTab(initialTab);
  }, [initialTab]);

  useEffect(() => {
    if (!token) return;
    void fetchCustomerAddresses(token).then((r) => setAddresses(r.addresses)).catch(() => {});
    void fetchCustomerFavorites(token).then((r) => setFavIds(r.favorites)).catch(() => {});
    void fetchCommerceRestaurants().then((r) => setRestaurants(r.restaurants)).catch(() => {});
  }, [token]);

  const handleAuth = async (e: React.FormEvent) => {
    e.preventDefault();
    setErr(null);
    try {
      const res =
        mode === 'login'
          ? await customerLogin(formEmail, formPassword)
          : await customerRegister(formEmail, formPassword, formName);
      setSession({
        token: res.access_token,
        customerId: res.entity_id || res.user_id,
        email: formEmail,
        fullName: formName,
      });
    } catch (ex) {
      setErr(ex instanceof Error ? ex.message : 'Authentication failed');
    }
  };

  const handleAddAddress = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!token || !newLabel.trim() || !newAddr.trim()) return;
    await addCustomerAddress(token, {
      label: newLabel.trim(),
      display_address: newAddr.trim(),
      lat: 17.5215,
      lon: 78.632,
    });
    setNewLabel('');
    setNewAddr('');
    const r = await fetchCustomerAddresses(token);
    setAddresses(r.addresses);
  };

  if (!token) {
    return (
      <div className="mx-auto max-w-md rounded-2xl border border-slate-200 bg-white p-6 shadow-sm space-y-4">
        <div className="flex gap-2 border-b border-slate-100 pb-3">
          <button
            type="button"
            onClick={() => setMode('login')}
            className={`flex-1 rounded-xl py-2 text-sm font-semibold ${
              mode === 'login' ? 'bg-[#FC8019] text-white' : 'bg-slate-100 text-slate-600'
            }`}
          >
            Sign In
          </button>
          <button
            type="button"
            onClick={() => setMode('register')}
            className={`flex-1 rounded-xl py-2 text-sm font-semibold ${
              mode === 'register' ? 'bg-[#FC8019] text-white' : 'bg-slate-100 text-slate-600'
            }`}
          >
            Create Account
          </button>
        </div>

        <form onSubmit={handleAuth} className="space-y-3">
          {mode === 'register' && (
            <input
              type="text"
              required
              value={formName}
              onChange={(e) => setFormName(e.target.value)}
              placeholder="Full Name"
              className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
            />
          )}
          <input
            type="email"
            required
            value={formEmail}
            onChange={(e) => setFormEmail(e.target.value)}
            placeholder="Email"
            className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
          />
          <input
            type="password"
            required
            value={formPassword}
            onChange={(e) => setFormPassword(e.target.value)}
            placeholder="Password"
            className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
          />
          {err && <p className="text-xs text-red-600">{err}</p>}
          <button
            type="submit"
            className="w-full rounded-xl bg-[#FC8019] py-2.5 text-sm font-bold text-white hover:bg-[#e56e0b]"
          >
            {mode === 'login' ? 'Sign In' : 'Register & Continue'}
          </button>
        </form>
      </div>
    );
  }

  const favRestaurants = restaurants.filter((r) => favIds.includes(r.restaurant_id));

  return (
    <div className="mx-auto max-w-4xl space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-slate-200 bg-white p-5">
        <div className="flex items-center gap-3">
          <div className="flex h-12 w-12 items-center justify-center rounded-full bg-orange-100 text-[#FC8019]">
            <User className="h-6 w-6" />
          </div>
          <div>
            <h1 className="text-lg font-bold text-slate-900">{fullName}</h1>
            <p className="text-xs text-slate-500">
              {email} • {customerId}
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={clearSession}
          className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
        >
          <LogOut className="h-4 w-4" />
          Sign Out
        </button>
      </div>

      <div className="flex gap-2">
        {[
          { id: 'profile', label: 'Profile Overview' },
          { id: 'addresses', label: `Saved Addresses (${addresses.length})` },
          { id: 'favorites', label: `Favorites (${favRestaurants.length})` },
        ].map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setTab(t.id as 'profile' | 'addresses' | 'favorites')}
            className={`rounded-xl px-4 py-2 text-xs font-semibold ${
              tab === t.id ? 'bg-slate-900 text-white' : 'bg-white border border-slate-200 text-slate-600'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {tab === 'profile' && (
        <div className="rounded-2xl border border-slate-200 bg-white p-5 space-y-3 text-sm">
          <p className="text-slate-600">
            Manage your saved campus drop points, view past multi-item orders, or revisit favorite restaurants.
          </p>
          <div className="flex gap-3">
            <button
              type="button"
              onClick={() => onNavigate('/orders')}
              className="rounded-xl bg-[#FC8019] px-4 py-2 text-xs font-bold text-white"
            >
              View Order History
            </button>
            <button
              type="button"
              onClick={() => onNavigate('/restaurants')}
              className="rounded-xl border border-slate-200 px-4 py-2 text-xs font-semibold text-slate-700"
            >
              Browse 30 Restaurants
            </button>
          </div>
        </div>
      )}

      {tab === 'addresses' && (
        <div className="grid gap-5 md:grid-cols-2">
          <div className="space-y-3">
            {addresses.map((a) => (
              <div key={a.address_id} className="rounded-xl border border-slate-200 bg-white p-4">
                <p className="flex items-center gap-1.5 text-sm font-bold text-slate-900">
                  <MapPin className="h-4 w-4 text-[#FC8019]" />
                  {a.label}
                </p>
                <p className="mt-1 text-xs text-slate-500">{a.display_address}</p>
              </div>
            ))}
          </div>
          <form onSubmit={handleAddAddress} className="rounded-2xl border border-slate-200 bg-white p-4 space-y-3">
            <h3 className="flex items-center gap-1.5 text-sm font-bold text-slate-900">
              <Plus className="h-4 w-4 text-[#FC8019]" />
              Add Campus Drop Point
            </h3>
            <input
              type="text"
              required
              value={newLabel}
              onChange={(e) => setNewLabel(e.target.value)}
              placeholder="Label (e.g., Library North Entrance)"
              className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs"
            />
            <input
              type="text"
              required
              value={newAddr}
              onChange={(e) => setNewAddr(e.target.value)}
              placeholder="Full campus address"
              className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs"
            />
            <button
              type="submit"
              className="rounded-xl bg-slate-900 px-4 py-2 text-xs font-semibold text-white"
            >
              Save Address
            </button>
          </form>
        </div>
      )}

      {tab === 'favorites' && (
        <div className="grid gap-4 sm:grid-cols-2">
          {favRestaurants.length === 0 ? (
            <p className="text-sm text-slate-500">No favorite restaurants yet. Tap the heart icon on any restaurant card.</p>
          ) : (
            favRestaurants.map((r) => (
              <button
                key={r.restaurant_id}
                type="button"
                onClick={() => onNavigate(`/restaurants/${encodeURIComponent(r.restaurant_id)}`)}
                className="flex items-center justify-between rounded-xl border border-slate-200 bg-white p-4 text-left hover:border-[#FC8019]"
              >
                <div>
                  <p className="text-sm font-bold text-slate-900">{r.name}</p>
                  <p className="text-xs text-slate-500">{r.cuisine_categories.join(' • ')}</p>
                </div>
                <Heart className="h-4 w-4 fill-red-500 text-red-500" />
              </button>
            ))
          )}
        </div>
      )}
    </div>
  );
}
