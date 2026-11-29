import { BrowserRouter as Router, Routes, Route } from "react-router-dom";
import { useEffect, useState } from "react";
import { isSupabaseConfigured, supabase } from "./lib/supabase";
import Cart from "./page/Cart";
import Contact from "./page/Contact";
import Shop from "./page/Shop";
import Home from "./page/Home";
import Checkout from "./page/Checkout";
import Admin from "./page/Admin";
import Navbar from "./component/Navbar";
import Footer from "./component/Footer";
import "./App.css";
import "./component/Navbar.css";
import drip01 from "./assets/drip01.JPG";
import drip02 from "./assets/drip02.JPG";
import drip03 from "./assets/drip03.JPG";

const fallbackProducts = [
  { id: 'drip-001', name: "Timeless Vibes", description: "A premium statement piece from the Dreal 001 collection.", category: "DROP — 001", price: 26000, image_url: drip01, image: drip01, edition: "CORE / BLACK", sizes: ["S", "M", "L", "XL"], colors: ["Black"], stock: 20, active: true },
  { id: 'drip-002', name: "Different Mindset", description: "A bold everyday essential designed for the modern street lifestyle.", category: "DROP — 002", price: 25400, image_url: drip02, image: drip02, edition: "OFF DUTY / WHITE", sizes: ["S", "M", "L", "XL"], colors: ["White"], stock: 20, active: true },
  { id: 'drip-003', name: "It's A Lifestyle", description: "Limited Dreal Drip energy built for everyday wear.", category: "DROP — 003", price: 21000, image_url: drip03, image: drip03, edition: "LIMITED / BLACK", sizes: ["S", "M", "L", "XL"], colors: ["Black"], stock: 20, active: true },
    { id: 'drip-003', name: "It's A Lifestyle", description: "Limited Dreal Drip energy built for everyday wear.", category: "DROP — 003", price: 21000, image_url: drip03, image: drip03, edition: "LIMITED / BLACK", sizes: ["S", "M", "L", "XL"], colors: ["Black"], stock: 20, active: true }

];

function App() {
  const [products, setProducts] = useState(fallbackProducts);
  const [productsLoading, setProductsLoading] = useState(isSupabaseConfigured);

  useEffect(() => {
    if (!isSupabaseConfigured) return;

    let mounted = true;
    supabase.from('products')
      .select('*')
      .eq('active', true)
      .order('created_at', { ascending: true })
      .then(({ data, error }) => {
        if (!mounted) return;
        if (error) console.error('Unable to load products:', error.message);
        else if (data?.length) setProducts(data.map((product) => ({ ...product, image: product.image_url })));
        setProductsLoading(false);
      });
    return () => { mounted = false; };
  }, []);

  const [cart, setCart] = useState(() => {
    try { return JSON.parse(localStorage.getItem("dreal-cart")) || []; }
    catch { return []; }
  });

  useEffect(() => localStorage.setItem("dreal-cart", JSON.stringify(cart)), [cart]);

  const addToCart = (product) => {
    setCart((current) => {
      const existing = current.find((item) => item.id === product.id);
      return existing
        ? current.map((item) => item.id === product.id ? { ...item, quantity: item.quantity + 1 } : item)
        : [...current, { ...product, quantity: 1 }];
    });
  };
  const updateQuantity = (id, quantity) => setCart((current) => quantity < 1
    ? current.filter((item) => item.id !== id)
    : current.map((item) => item.id === id ? { ...item, quantity } : item));
  const removeFromCart = (id) => setCart((current) => current.filter((item) => item.id !== id));
  const clearCart = () => setCart([]);
  const cartCount = cart.reduce((total, item) => total + item.quantity, 0);

  return (
    <Router>
      <Navbar cartCount={cartCount} />
      <main>
        <Routes>
          <Route path="/" element={<Home products={products} productsLoading={productsLoading} addToCart={addToCart} />} />
          <Route path="/contact" element={<Contact />} />
          <Route path="/shop" element={<Shop products={products} productsLoading={productsLoading} addToCart={addToCart} />} />
          <Route path="/cart" element={<Cart cart={cart} updateQuantity={updateQuantity} removeFromCart={removeFromCart} />} />
          <Route path="/checkout" element={<Checkout cart={cart} clearCart={clearCart} />} />
          <Route path="/admin" element={<Admin />} />
        </Routes>
      </main>
      <Footer />
    </Router>
  );
}

export default App;

