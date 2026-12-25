import React, { useEffect, useState } from 'react';
import {
  CheckCircle2,
  Minus,
  Plus,
  Search,
  ShoppingBag,
  Smartphone,
  Store,
  Wallet,
  X,
} from 'lucide-react';
import {
  PickupOrder,
  placePickupOrder,
  SHOP_NAME,
  SHOP_UPI_ID,
  ShopProduct,
  subscribeProducts,
} from './firebase';

interface CartItem {
  product: ShopProduct;
  qty: number;
}

export default function App() {
  const [products, setProducts] = useState<ShopProduct[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [cart, setCart] = useState<CartItem[]>([]);
  const [showCheckout, setShowCheckout] = useState(false);

  const [customerName, setCustomerName] = useState('');
  const [customerPhone, setCustomerPhone] = useState('');
  const [paymentMode, setPaymentMode] = useState<'upi' | 'cash'>('cash');
  const [utrRef, setUtrRef] = useState('');
  const [upiOpened, setUpiOpened] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [placedOrder, setPlacedOrder] = useState<PickupOrder | null>(null);

  useEffect(() => {
    const unsub = subscribeProducts((list) => {
      setProducts(list.sort((a, b) => b.stock - a.stock));
      setLoading(false);
    });
    return () => unsub();
  }, []);

  const filtered = products.filter((p) =>
    p.name.toLowerCase().includes(search.toLowerCase())
  );

  const getQty = (barcode: string) =>
    cart.find((c) => c.product.barcode === barcode)?.qty ?? 0;

  const updateCart = (product: ShopProduct, delta: number) => {
    setCart((prev) => {
      const idx = prev.findIndex((c) => c.product.barcode === product.barcode);
      if (idx === -1) {
        if (delta > 0 && product.stock > 0) return [...prev, { product, qty: 1 }];
        return prev;
      }
      const nextQty = Math.min(product.stock, prev[idx].qty + delta);
      if (nextQty <= 0) return prev.filter((_, i) => i !== idx);
      const copy = [...prev];
      copy[idx] = { ...copy[idx], qty: nextQty };
      return copy;
    });
  };

  const totalItems = cart.reduce((s, c) => s + c.qty, 0);
  const totalAmount = cart.reduce((s, c) => s + c.product.price * c.qty, 0);

  const openUpiApp = () => {
    const url = `upi://pay?pa=${encodeURIComponent(SHOP_UPI_ID)}&pn=${encodeURIComponent(
      SHOP_NAME
    )}&am=${totalAmount}&cu=INR&tn=${encodeURIComponent('Pickup Order')}`;
    window.location.href = url;
    setUpiOpened(true);
  };

  const handlePlaceOrder = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!customerName.trim() || !customerPhone.trim() || cart.length === 0) return;
    setSubmitting(true);
    try {
      const order: PickupOrder = {
        id: `ord-${Date.now()}`,
        customerName: customerName.trim(),
        customerPhone: customerPhone.trim(),
        items: cart.map((c) => ({
          barcode: c.product.barcode,
          name: c.product.name,
          price: c.product.price,
          qty: c.qty,
        })),
        total: totalAmount,
        paymentMode,
        paymentStatus: paymentMode === 'upi' ? 'pending_upi' : 'postpaid_cash',
        utrRef: paymentMode === 'upi' && utrRef.trim() ? utrRef.trim() : undefined,
        status: 'new',
        createdAt: Date.now(),
        updatedAt: Date.now(),
      };
      await placePickupOrder(order);
      setPlacedOrder(order);
      setCart([]);
      setUtrRef('');
      setUpiOpened(false);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col">
      <header className="sticky top-0 z-20 bg-slate-900 text-white px-4 py-3 shadow-md">
        <div className="max-w-lg mx-auto flex items-center justify-between">
          <div>
            <h1 className="text-base font-bold">{SHOP_NAME}</h1>
            <p className="text-[11px] text-emerald-300 flex items-center gap-1">
              <Store className="w-3 h-3" />
              Live Stock • Order for Store Pickup
            </p>
          </div>
          <span className="text-[11px] px-2.5 py-1 rounded-full bg-emerald-500/20 text-emerald-300 font-bold">
            Live
          </span>
        </div>
      </header>

      <main className="flex-1 w-full max-w-lg mx-auto p-3 pb-28 space-y-3">
        <div className="relative">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search items..."
            className="w-full h-11 pl-9 pr-3 rounded-xl border border-slate-300 bg-white text-sm"
          />
        </div>

        {loading ? (
          <div className="text-center py-12 text-sm text-slate-500">Loading live stock...</div>
        ) : (
          <div className="space-y-2">
            {filtered.map((item) => {
              const qty = getQty(item.barcode);
              const outOfStock = item.stock <= 0;
              const lowStock = !outOfStock && item.stock <= item.lowStockAlert;
              return (
                <div
                  key={item.barcode}
                  className="bg-white border border-slate-200 rounded-xl p-3 flex items-center justify-between gap-2 shadow-sm"
                >
                  <div className="min-w-0 flex-1">
                    <div className="font-bold text-sm text-slate-900 truncate">{item.name}</div>
                    <div className="flex items-center gap-2 mt-0.5 text-xs">
                      <span className="font-extrabold text-slate-900 tabular-nums">
                        ₹{Math.round(item.price)}
                      </span>
                      <span
                        className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                          outOfStock
                            ? 'bg-rose-100 text-rose-700'
                            : lowStock
                              ? 'bg-amber-100 text-amber-800'
                              : 'bg-emerald-100 text-emerald-700'
                        }`}
                      >
                        {outOfStock
                          ? 'Out of Stock'
                          : lowStock
                            ? `Only ${item.stock} left`
                            : 'In Stock'}
                      </span>
                    </div>
                  </div>

                  {outOfStock ? (
                    <span className="text-[11px] font-bold text-slate-400 px-3">Unavailable</span>
                  ) : qty === 0 ? (
                    <button
                      onClick={() => updateCart(item, 1)}
                      className="h-9 px-4 rounded-lg bg-emerald-500 text-white text-xs font-bold"
                    >
                      + Add
                    </button>
                  ) : (
                    <div className="flex items-center gap-1.5">
                      <button
                        onClick={() => updateCart(item, -1)}
                        className="w-8 h-8 rounded-lg bg-slate-100 flex items-center justify-center"
                      >
                        <Minus className="w-3.5 h-3.5" />
                      </button>
                      <span className="w-6 text-center text-sm font-bold tabular-nums">{qty}</span>
                      <button
                        onClick={() => updateCart(item, 1)}
                        className="w-8 h-8 rounded-lg bg-emerald-500 text-white flex items-center justify-center"
                      >
                        <Plus className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  )}
                </div>
              );
            })}
            {filtered.length === 0 && (
              <div className="text-center py-8 text-xs text-slate-500">No items found.</div>
            )}
          </div>
        )}
      </main>

      {cart.length > 0 && (
        <div className="fixed bottom-4 left-0 right-0 px-3 z-20">
          <button
            onClick={() => {
              setPlacedOrder(null);
              setShowCheckout(true);
            }}
            className="max-w-lg mx-auto w-full h-14 px-4 rounded-2xl bg-slate-900 text-white shadow-xl flex items-center justify-between font-bold"
          >
            <span className="flex items-center gap-2 text-sm">
              <ShoppingBag className="w-5 h-5 text-emerald-400" />
              {totalItems} items • View Cart
            </span>
            <span className="text-lg text-emerald-400 tabular-nums">
              ₹{Math.round(totalAmount)}
            </span>
          </button>
        </div>
      )}

      {showCheckout && (
        <div className="fixed inset-0 z-50 bg-black/60 flex items-end sm:items-center justify-center p-0 sm:p-4">
          <div className="bg-white w-full max-w-md rounded-t-2xl sm:rounded-2xl max-h-[92vh] overflow-y-auto p-5 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-bold text-slate-900">
                {placedOrder ? 'Order Sent!' : 'Store Pickup Checkout'}
              </h2>
              <button
                onClick={() => {
                  setShowCheckout(false);
                  setPlacedOrder(null);
                }}
                className="w-9 h-9 rounded-full bg-slate-100 flex items-center justify-center"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {placedOrder ? (
              <div className="text-center py-4 space-y-3">
                <CheckCircle2 className="w-14 h-14 text-emerald-500 mx-auto" />
                <div className="text-xl font-extrabold text-slate-900 tabular-nums">
                  ₹{Math.round(placedOrder.total)}
                </div>
                <p className="text-sm text-slate-600">
                  Order <strong>#{placedOrder.id.slice(-6).toUpperCase()}</strong> sent to{' '}
                  {SHOP_NAME}.
                </p>
                <div className="inline-block px-3 py-1 rounded-full text-xs font-bold bg-slate-100 text-slate-800">
                  {placedOrder.paymentMode === 'upi'
                    ? 'UPI Payment Sent for Verification'
                    : 'Pay at Shop (Cash / Postpaid)'}
                </div>
                <button
                  onClick={() => {
                    setShowCheckout(false);
                    setPlacedOrder(null);
                  }}
                  className="w-full h-12 rounded-xl bg-emerald-500 text-white font-bold mt-2"
                >
                  Done
                </button>
              </div>
            ) : (
              <form onSubmit={handlePlaceOrder} className="space-y-3">
                <div className="bg-slate-50 rounded-xl p-3 space-y-1 max-h-36 overflow-y-auto">
                  {cart.map((c) => (
                    <div key={c.product.barcode} className="flex justify-between text-xs">
                      <span>
                        {c.product.name} × {c.qty}
                      </span>
                      <strong className="tabular-nums">
                        ₹{Math.round(c.product.price * c.qty)}
                      </strong>
                    </div>
                  ))}
                  <div className="border-t pt-1.5 mt-1.5 flex justify-between text-sm font-extrabold">
                    <span>Total</span>
                    <span className="tabular-nums">₹{Math.round(totalAmount)}</span>
                  </div>
                </div>

                <input
                  type="text"
                  value={customerName}
                  onChange={(e) => setCustomerName(e.target.value)}
                  placeholder="Your Name"
                  className="w-full h-11 px-3 rounded-xl border border-slate-300 text-sm"
                  required
                />
                <input
                  type="tel"
                  value={customerPhone}
                  onChange={(e) => setCustomerPhone(e.target.value)}
                  placeholder="Your Mobile Number"
                  className="w-full h-11 px-3 rounded-xl border border-slate-300 text-sm"
                  required
                />

                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => setPaymentMode('cash')}
                    className={`h-12 rounded-xl text-xs font-bold border flex items-center justify-center gap-1.5 ${
                      paymentMode === 'cash'
                        ? 'bg-amber-500 text-white border-amber-500'
                        : 'bg-white text-slate-700 border-slate-300'
                    }`}
                  >
                    <Wallet className="w-4 h-4" />
                    Pay at Shop
                  </button>
                  <button
                    type="button"
                    onClick={() => setPaymentMode('upi')}
                    className={`h-12 rounded-xl text-xs font-bold border flex items-center justify-center gap-1.5 ${
                      paymentMode === 'upi'
                        ? 'bg-emerald-500 text-white border-emerald-500'
                        : 'bg-white text-slate-700 border-slate-300'
                    }`}
                  >
                    <Smartphone className="w-4 h-4" />
                    Pay via UPI
                  </button>
                </div>

                {paymentMode === 'upi' && (
                  <div className="bg-emerald-50 border border-emerald-200 rounded-xl p-3 space-y-2">
                    <button
                      type="button"
                      onClick={openUpiApp}
                      className="w-full h-11 rounded-xl bg-emerald-600 text-white text-xs font-bold"
                    >
                      Open UPI App & Pay ₹{Math.round(totalAmount)}
                    </button>
                    <input
                      type="text"
                      value={utrRef}
                      onChange={(e) => setUtrRef(e.target.value)}
                      placeholder="Optional: Last 4 digits / UTR Ref"
                      className="w-full h-10 px-3 rounded-lg border border-emerald-300 bg-white text-xs"
                    />
                    {upiOpened && (
                      <p className="text-[11px] text-emerald-800">
                        After paying in your UPI app, tap Place Order below.
                      </p>
                    )}
                  </div>
                )}

                <button
                  type="submit"
                  disabled={submitting}
                  className="w-full h-12 rounded-xl bg-slate-900 text-white font-bold text-sm disabled:opacity-60"
                >
                  {submitting
                    ? 'Sending Order...'
                    : paymentMode === 'upi'
                      ? 'I Have Paid — Place Order'
                      : 'Place Order (Pay at Shop)'}
                </button>
              </form>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
