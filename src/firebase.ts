import { initializeApp, getApps } from 'firebase/app';
import { getAuth, signInAnonymously } from 'firebase/auth';
import { getFirestore, collection, doc, onSnapshot, setDoc } from 'firebase/firestore';

export const SHOP_ID = 'aashirwad-kirana-main';
export const SHOP_UPI_ID = 'aashirwadkirana@upi';
export const SHOP_NAME = 'Aashirwad Kirana';

const firebaseConfig = {
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY || "AIzaSyDB0kt1_IuErqezWhcAMoLRJ5zMpqQRyHg",
  authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN || "kirnaa.firebaseapp.com",
  projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID || "kirnaa",
  appId: import.meta.env.VITE_FIREBASE_APP_ID || "1:214611321540:web:73766553cee424e2f51f91",
};

const app = getApps().length ? getApps()[0] : initializeApp(firebaseConfig);
const db = getFirestore(app);
const auth = getAuth(app);

let authPromise: Promise<boolean> | null = null;
export function ensureAuth(): Promise<boolean> {
  if (!authPromise) {
    authPromise = signInAnonymously(auth)
      .then(() => true)
      .catch(() => false);
  }
  return authPromise;
}

export interface ShopProduct {
  barcode: string;
  name: string;
  price: number;
  stock: number;
  lowStockAlert: number;
  category?: string;
}

export interface PickupOrderItem {
  barcode: string;
  name: string;
  price: number;
  qty: number;
}

export interface PickupOrder {
  id: string;
  customerName: string;
  customerPhone: string;
  items: PickupOrderItem[];
  total: number;
  paymentMode: 'upi' | 'cash';
  paymentStatus: 'paid_upi' | 'pending_upi' | 'postpaid_cash';
  utrRef?: string;
  status: 'new' | 'ready' | 'completed' | 'cancelled';
  createdAt: number;
  updatedAt: number;
}

export function subscribeProducts(cb: (products: ShopProduct[]) => void): () => void {
  let unsub: (() => void) | null = null;
  let cancelled = false;
  ensureAuth().then((ok) => {
    if (cancelled || !ok) return;
    unsub = onSnapshot(collection(db, 'shops', SHOP_ID, 'products'), (snap) => {
      cb(snap.docs.map((d) => d.data() as ShopProduct));
    });
  });
  return () => {
    cancelled = true;
    if (unsub) unsub();
  };
}

export async function placePickupOrder(order: PickupOrder): Promise<void> {
  await ensureAuth();
  await setDoc(doc(db, 'shops', SHOP_ID, 'orders', order.id), { ...order });
}
