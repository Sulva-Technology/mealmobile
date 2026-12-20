import type { Href } from 'expo-router';
import {
  Activity, AlertTriangle, Banknote, BarChart3, Bell, Bike, Boxes, CreditCard, FlaskConical, Gift, LayoutDashboard,
  ListChecks, Map, MapPin, Package, Ruler, ScrollText, Send, Settings, ShieldCheck, ShoppingCart, Sparkles, Star,
  Store, Undo2, Users, Wallet, WalletCards, type LucideIcon,
} from 'lucide-react-native';
import { NAV_GROUPS } from '@mealdirect/core/admin';
import type { AdminRole } from '@mealdirect/core/admin';

export type AppPage = {
  name: string;
  route: Href;
  icon: LucideIcon;
  group: string;
  roles?: AdminRole[];
  /** Extra words for "Find a page". */
  keywords: string;
};

const MOBILE: Record<string, { route: string; icon: LucideIcon; keywords?: string }> = {
  '/dashboard': { route: '/', icon: LayoutDashboard, keywords: 'home overview today stats' },
  '/orders': { route: '/orders', icon: ShoppingCart, keywords: 'order food slot delivery' },
  '/batches': { route: '/batches', icon: Boxes, keywords: 'dispatch rider assign delivery chat' },
  '/map': { route: '/map', icon: Map, keywords: 'live location riders gps pins' },
  '/inventory': { route: '/inventory', icon: Package, keywords: 'stock portions sold out' },
  '/reconciliation': { route: '/reconciliation', icon: ListChecks, keywords: 'payment problems queue mismatch' },
  '/vendors': { route: '/vendors', icon: Store, keywords: 'kitchen restaurant menu' },
  '/riders': { route: '/riders', icon: Bike, keywords: 'dispatch delivery verify' },
  '/users': { route: '/users', icon: Users, keywords: 'customers students accounts' },
  '/payments': { route: '/payments', icon: CreditCard, keywords: 'paystack transactions verify' },
  '/refunds': { route: '/refunds', icon: Undo2, keywords: 'money back wallet' },
  '/finance': { route: '/finance', icon: Wallet, keywords: 'money revenue commission profit gmv' },
  '/settlements': { route: '/settlements', icon: Banknote, keywords: 'vendor rider pay payable' },
  '/payouts': { route: '/payouts', icon: Send, keywords: 'transfers bank paystack' },
  '/wallets': { route: '/wallets', icon: WalletCards, keywords: 'balance ledger credit freeze' },
  '/escalations': { route: '/escalations', icon: AlertTriangle, keywords: 'complaints support issues disputes' },
  '/reviews': { route: '/reviews', icon: Star, keywords: 'ratings feedback moderate' },
  '/analytics': { route: '/analytics', icon: BarChart3, keywords: 'charts trends insights reports' },
  '/audit-logs': { route: '/audit-logs', icon: ScrollText, keywords: 'history who changed actions' },
  '/health': { route: '/health', icon: Activity, keywords: 'webhooks system status api' },
  '/campaigns': { route: '/campaigns', icon: Sparkles, keywords: 'promo discount marketing' },
  '/referrals': { route: '/referrals', icon: Gift, keywords: 'invite rewards codes' },
  '/push-promotions': { route: '/push-promotions', icon: Bell, keywords: 'notification broadcast message' },
  '/campuses': { route: '/campuses', icon: MapPin, keywords: 'zones locations slots hostels' },
  '/unit-types': { route: '/unit-types', icon: Ruler, keywords: 'portion plate wrap measure' },
  '/admins': { route: '/admins', icon: ShieldCheck, keywords: 'staff team roles access' },
  '/feature-flags': { route: '/feature-flags', icon: FlaskConical, keywords: 'beta testers toggle' },
  '/notifications': { route: '/notifications', icon: Bell, keywords: 'alerts inbox' },
  '/settings': { route: '/settings', icon: Settings, keywords: 'platform config fees' },
};

/** Every web admin page, in the web's groups, with its mobile route. */
export const APP_PAGES: AppPage[] = NAV_GROUPS.flatMap((g) =>
  g.items
    .filter((i) => MOBILE[i.href])
    .map((i) => ({
      name: i.name,
      route: MOBILE[i.href].route as Href,
      icon: MOBILE[i.href].icon,
      group: g.label,
      roles: i.roles,
      keywords: `${i.name} ${g.label} ${MOBILE[i.href].keywords ?? ''}`.toLowerCase(),
    })),
);

export function searchPages(pages: AppPage[], q: string): AppPage[] {
  const words = q.toLowerCase().trim().split(/\s+/).filter(Boolean);
  if (!words.length) return pages;
  return pages
    .map((p) => {
      const name = p.name.toLowerCase();
      let score = 0;
      for (const w of words) {
        if (name.startsWith(w)) score += 3;
        else if (name.includes(w)) score += 2;
        else if (p.keywords.includes(w)) score += 1;
        else return null;
      }
      return { p, score };
    })
    .filter((x): x is { p: AppPage; score: number } => !!x)
    .sort((a, b) => b.score - a.score)
    .map((x) => x.p);
}
