import {
  createContext,
  useContext,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";
import type { Book, BookPack } from "./catalog";
import { api } from "./api";
import { useAuth } from "./auth-context";

export interface CartPackItem {
  pack: BookPack;
  quantity: number;
}

interface CartContextType {
  cart: Book[];
  cartPacks: CartPackItem[];
  addToCart: (book: Book, quantity?: number) => void;
  removeFromCart: (index: number) => void;
  setQuantity: (bookId: number, quantity: number) => void;
  addPackToCart: (pack: BookPack, quantity?: number) => void;
  setPackQuantity: (packId: number, quantity: number) => void;
  removePackFromCart: (packId: number) => void;
  clearCart: () => void;
  syncing: boolean;
}

interface ServerCartItem {
  book: Book;
  quantity: number;
}

interface ServerCartPackItem {
  pack: BookPack;
  quantity: number;
}

const CartContext = createContext<CartContextType | undefined>(undefined);
const STORAGE_KEY = "word_conquest_cart";
const PACK_STORAGE_KEY = "word_conquest_cart_packs";

function loadCart(): Book[] {
  try {
    const stored = localStorage.getItem(STORAGE_KEY);
    if (!stored) return [];
    const parsed: unknown = JSON.parse(stored);
    return Array.isArray(parsed) ? parsed as Book[] : [];
  } catch {
    return [];
  }
}

function loadCartPacks(): CartPackItem[] {
  try {
    const stored = localStorage.getItem(PACK_STORAGE_KEY);
    if (!stored) return [];
    const parsed: unknown = JSON.parse(stored);
    return Array.isArray(parsed) ? parsed as CartPackItem[] : [];
  } catch {
    return [];
  }
}

function groupCart(cart: Book[]) {
  const groups = new Map<number, { book: Book; quantity: number }>();

  cart.forEach(book => {
    const current = groups.get(book.id);
    if (current) current.quantity++;
    else groups.set(book.id, { book, quantity: 1 });
  });

  return Array.from(groups.values());
}

function expandCart(items: { book: Book; quantity: number }[]): Book[] {
  return items.flatMap(({ book, quantity }) =>
    Array.from({ length: quantity }, () => book)
  );
}

function maxPackQuantity(pack: BookPack): number {
  if (!pack.books?.length) return 0;

  return Math.min(
    50,
    ...pack.books.map(item => {
      const required = Math.max(1, Number(item.pivot?.quantity ?? 1));
      return Math.floor(item.stock_quantity / required);
    })
  );
}

export function CartProvider({ children }: { children: ReactNode }) {
  const { user, loading } = useAuth();
  const [cart, setCart] = useState<Book[]>(loadCart);
  const [cartPacks, setCartPacks] = useState<CartPackItem[]>(loadCartPacks);
  const [syncing, setSyncing] = useState(false);
  const ready = useRef(false);
  const previousUser = useRef<number | null>(null);
  const syncQueue = useRef<Promise<void>>(Promise.resolve());

  function queueServerRequest(request: () => Promise<unknown>) {
    syncQueue.current = syncQueue.current
      .catch(() => undefined)
      .then(request)
      .then(() => undefined)
      .catch(error => console.error("Erreur de synchronisation :", error));
  }

  useEffect(() => {
    if (loading) return;

    let active = true;

    async function synchronize() {
      ready.current = false;
      setSyncing(true);

      try {
        if (user) {
          const response = await api.get("/cart");
          const serverItems: ServerCartItem[] = response.data.data || [];
          const serverPacks: ServerCartPackItem[] = response.data.packs || [];

          const localItems = groupCart(loadCart());
          const merged = new Map<number, { book: Book; quantity: number }>();

          serverItems.forEach(item => {
            if (item.book) {
              merged.set(item.book.id, {
                book: item.book,
                quantity: item.quantity,
              });
            }
          });

          localItems.forEach(item => {
            const existing = merged.get(item.book.id);
            const quantity = Math.min(
              50,
              item.book.stock_quantity,
              item.quantity + (existing?.quantity || 0)
            );

            merged.set(item.book.id, {
              book: item.book,
              quantity,
            });
          });

          const finalItems = Array.from(merged.values())
            .filter(item => item.quantity > 0);

          for (const item of finalItems) {
            await api.put(`/cart/items/${item.book.id}`, {
              quantity: item.quantity,
            });
          }

          const mergedPacks = new Map<number, CartPackItem>();

          serverPacks.forEach(item => {
            if (item.pack) {
              mergedPacks.set(item.pack.id, {
                pack: item.pack,
                quantity: item.quantity,
              });
            }
          });

          loadCartPacks().forEach(item => {
            if (!item.pack) return;

            const existing = mergedPacks.get(item.pack.id);
            const quantity = Math.min(
              maxPackQuantity(item.pack),
              item.quantity + (existing?.quantity || 0)
            );

            if (quantity > 0) {
              mergedPacks.set(item.pack.id, {
                pack: item.pack,
                quantity,
              });
            }
          });

          const finalPacks = Array.from(mergedPacks.values())
            .filter(item => item.quantity > 0);

          for (const item of finalPacks) {
            await api.post(`/cart/packs/${item.pack.id}`, {
              quantity: item.quantity,
            });
          }

          if (active) {
            setCart(expandCart(finalItems));
            setCartPacks(finalPacks);
            previousUser.current = user.id;
          }
        } else if (previousUser.current !== null) {
          if (active) {
            setCart([]);
            setCartPacks([]);
            localStorage.removeItem(STORAGE_KEY);
            localStorage.removeItem(PACK_STORAGE_KEY);
            previousUser.current = null;
          }
        }
      } catch (error) {
        console.error("Synchronisation du panier impossible :", error);
      } finally {
        if (active) {
          ready.current = true;
          setSyncing(false);
        }
      }
    }

    void synchronize();

    return () => {
      active = false;
    };
  }, [user, loading]);

  useEffect(() => {
    if (!ready.current) return;
    localStorage.setItem(STORAGE_KEY, JSON.stringify(cart));
  }, [cart]);

  useEffect(() => {
    if (!ready.current) return;
    localStorage.setItem(PACK_STORAGE_KEY, JSON.stringify(cartPacks));
  }, [cartPacks]);

  function addToCart(book: Book, quantity = 1) {
    const currentQuantity = cart.filter(item => item.id === book.id).length;
    const safeQuantity = Math.min(
      50,
      book.stock_quantity,
      currentQuantity + Math.max(1, Math.floor(quantity))
    );

    if (safeQuantity <= 0) return;

    const updated = [
      ...cart.filter(item => item.id !== book.id),
      ...Array.from({ length: safeQuantity }, () => book),
    ];

    setCart(updated);

    if (user && ready.current) {
      queueServerRequest(() =>
        api.put(`/cart/items/${book.id}`, { quantity: safeQuantity })
      );
    }
  }

  function removeFromCart(index: number) {
    const book = cart[index];
    if (!book) return;

    const updated = cart.filter((_, i) => i !== index);
    setCart(updated);

    if (user && ready.current) {
      const quantity = updated.filter(item => item.id === book.id).length;

      queueServerRequest(() =>
        api.put(`/cart/items/${book.id}`, { quantity })
      );
    }
  }

  function setQuantity(bookId: number, quantity: number) {
    const existing = cart.find(book => book.id === bookId);
    if (!existing) return;

    const safeQuantity = Math.min(
      50,
      existing.stock_quantity,
      Math.max(0, Math.floor(quantity))
    );

    const updated = [
      ...cart.filter(book => book.id !== bookId),
      ...Array.from({ length: safeQuantity }, () => existing),
    ];

    setCart(updated);

    if (user && ready.current) {
      queueServerRequest(() =>
        api.put(`/cart/items/${bookId}`, { quantity: safeQuantity })
      );
    }
  }

  function addPackToCart(pack: BookPack, quantity = 1) {
    const current = cartPacks.find(item => item.pack.id === pack.id);
    const safeQuantity = Math.min(
      maxPackQuantity(pack),
      (current?.quantity || 0) + Math.max(1, Math.floor(quantity))
    );

    if (safeQuantity <= 0) return;

    setCartPacks(previous => [
      ...previous.filter(item => item.pack.id !== pack.id),
      { pack, quantity: safeQuantity },
    ]);

    if (user && ready.current) {
      queueServerRequest(() =>
        api.post(`/cart/packs/${pack.id}`, { quantity: safeQuantity })
      );
    }
  }

  function setPackQuantity(packId: number, quantity: number) {
    const existing = cartPacks.find(item => item.pack.id === packId);
    if (!existing) return;

    const safeQuantity = Math.min(
      maxPackQuantity(existing.pack),
      Math.max(0, Math.floor(quantity))
    );

    setCartPacks(previous =>
      safeQuantity === 0
        ? previous.filter(item => item.pack.id !== packId)
        : previous.map(item =>
            item.pack.id === packId
              ? { ...item, quantity: safeQuantity }
              : item
          )
    );

    if (user && ready.current) {
      queueServerRequest(() =>
        api.put(`/cart/packs/${packId}`, { quantity: safeQuantity })
      );
    }
  }

  function removePackFromCart(packId: number) {
    setCartPacks(previous =>
      previous.filter(item => item.pack.id !== packId)
    );

    if (user && ready.current) {
      queueServerRequest(() => api.delete(`/cart/packs/${packId}`));
    }
  }

  function clearCart() {
    setCart([]);
    setCartPacks([]);

    if (user && ready.current) {
      queueServerRequest(() => api.delete("/cart"));
    }
  }

  return (
    <CartContext.Provider value={{
      cart,
      cartPacks,
      addToCart,
      removeFromCart,
      setQuantity,
      addPackToCart,
      setPackQuantity,
      removePackFromCart,
      clearCart,
      syncing,
    }}>
      {children}
    </CartContext.Provider>
  );
}

export function useCart(): CartContextType {
  const context = useContext(CartContext);

  if (!context) {
    throw new Error("useCart doit être utilisé dans CartProvider.");
  }

  return context;
}