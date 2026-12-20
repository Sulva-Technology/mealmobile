import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { todayISO } from '@mealdirect/core';
import {
  MAX_ITEM_QUANTITY,
  cartCount,
  cartSubtotal,
  lineKey,
  type Cart,
  type CartItem,
  type CatalogVendor,
  type MenuItem,
  type OrderDetail,
  type SoupOption,
} from '@mealdirect/core/customer';
import { kv } from './customer';

export const CART_KEY = 'md_customer_cart_v1';
const KEY = CART_KEY;

type Stored = {
  date: string;
  slotId: string;
  vendorId: string;
  vendorName: string;
  items: CartItem[];
};

type CartCtx = {
  ready: boolean;
  /** The delivery day and slot the customer is browsing and ordering for. */
  date: string;
  slotId: string;
  setDate: (d: string) => void;
  setSlotId: (id: string) => void;
  /** null when the cart is empty. */
  cart: Cart | null;
  count: number;
  subtotalKobo: number;
  qtyOf: (menuItemId: string) => number;
  add: (vendor: Pick<CatalogVendor, 'id' | 'displayName'>, item: MenuItem, soup?: SoupOption | null) => void;
  setQty: (key: string, qty: number) => void;
  clear: () => void;
  /** Rebuild the cart from a past order (reorder). */
  loadOrder: (o: OrderDetail) => void;
};

const Ctx = createContext<CartCtx | null>(null);

export function useCart(): CartCtx {
  const c = useContext(Ctx);
  if (!c) throw new Error('useCart must be used within CartProvider');
  return c;
}

const empty = (): Stored => ({ date: todayISO(), slotId: '', vendorId: '', vendorName: '', items: [] });

export function CartProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<Stored>(empty);
  const [ready, setReady] = useState(false);
  const loaded = useRef(false);

  useEffect(() => {
    kv.get(KEY)
      .then((raw) => {
        if (!raw) return;
        const s = JSON.parse(raw) as Stored;
        // A cart saved for a past day moves to today; the slot is re-chosen.
        if (!s.date || s.date < todayISO()) {
          s.date = todayISO();
          s.slotId = '';
        }
        setState({ ...empty(), ...s, items: Array.isArray(s.items) ? s.items : [] });
      })
      .catch(() => {})
      .finally(() => {
        loaded.current = true;
        setReady(true);
      });
  }, []);

  useEffect(() => {
    if (!loaded.current) return;
    void kv.set(KEY, JSON.stringify(state)).catch(() => {});
  }, [state]);

  const setDate = useCallback((date: string) => setState((s) => (s.date === date ? s : { ...s, date, slotId: '' })), []);
  const setSlotId = useCallback((slotId: string) => setState((s) => (s.slotId === slotId ? s : { ...s, slotId })), []);

  const add = useCallback<CartCtx['add']>((vendor, item, soup) => {
    setState((s) => {
      // Single-vendor cart: another vendor's item replaces the cart (the screen confirms first).
      const items = s.vendorId && s.vendorId !== vendor.id ? [] : [...s.items];
      const line: CartItem = {
        menuItemId: item.id,
        quantity: 1,
        name: item.name,
        priceKobo: item.priceKobo,
        imageUrl: item.imageUrl,
        ...(soup ? { soupOptionId: soup.id, soupName: soup.name } : {}),
      };
      const k = lineKey(line);
      const i = items.findIndex((x) => lineKey(x) === k);
      if (i >= 0) items[i] = { ...items[i], quantity: Math.min(MAX_ITEM_QUANTITY, items[i].quantity + 1), priceKobo: item.priceKobo };
      else items.push(line);
      return { ...s, vendorId: vendor.id, vendorName: vendor.displayName, items };
    });
  }, []);

  const setQty = useCallback((key: string, qty: number) => {
    setState((s) => {
      const items = s.items
        .map((x) => (lineKey(x) === key ? { ...x, quantity: Math.max(0, Math.min(MAX_ITEM_QUANTITY, qty)) } : x))
        .filter((x) => x.quantity > 0);
      return items.length ? { ...s, items } : { ...s, items, vendorId: '', vendorName: '' };
    });
  }, []);

  const clear = useCallback(() => setState((s) => ({ ...s, items: [], vendorId: '', vendorName: '' })), []);

  const loadOrder = useCallback((o: OrderDetail) => {
    setState((s) => ({
      ...s,
      vendorId: o.vendorId,
      vendorName: o.vendorDisplayName,
      items: o.items.map((it) => ({
        menuItemId: it.menuItemId,
        quantity: it.quantity,
        name: it.itemName,
        priceKobo: it.unitPriceKobo,
        ...(it.soupOptionId ? { soupOptionId: it.soupOptionId, soupName: it.soupName ?? undefined } : {}),
      })),
    }));
  }, []);

  const value = useMemo<CartCtx>(() => {
    const cart: Cart | null = state.items.length
      ? { vendorId: state.vendorId, vendorName: state.vendorName, items: state.items, serviceDate: state.date, deliverySlotId: state.slotId }
      : null;
    return {
      ready,
      date: state.date,
      slotId: state.slotId,
      setDate,
      setSlotId,
      cart,
      count: cartCount(cart),
      subtotalKobo: cartSubtotal(cart),
      qtyOf: (id) => state.items.filter((x) => x.menuItemId === id).reduce((n, x) => n + x.quantity, 0),
      add,
      setQty,
      clear,
      loadOrder,
    };
  }, [state, ready, setDate, setSlotId, add, setQty, clear, loadOrder]);

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}
