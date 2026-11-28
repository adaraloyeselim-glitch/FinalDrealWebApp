import { Link } from "react-router-dom";
import { FaMinus, FaPlus, FaTrash, FaArrowRight } from "react-icons/fa6";

const money = (value) => `₦${value.toLocaleString()}`;
function Cart({ cart, updateQuantity, removeFromCart }) {
  const subtotal = cart.reduce((sum, item) => sum + item.price * item.quantity, 0);
  return (
    <div className="cart-page page-shell">
      <header className="page-heading cart-heading"><div><span className="eyebrow">Your selection</span><h1>The<br />cart.</h1></div><span>{cart.length} item{cart.length !== 1 ? "s" : ""}</span></header>
      {cart.length === 0 ? (
        <div className="empty-cart"><span>00</span><h2>Your cart is quiet.</h2><p>Fill it with something that speaks before you do.</p><Link className="arrow-button" to="/shop">Explore the collection <FaArrowRight /></Link></div>
      ) : (
        <div className="cart-layout">
          <section className="cart-items">
            {cart.map((item) => <article className="cart-item" key={item.id}><img src={item.image || item.image_url} alt={item.name} /><div className="cart-item-main"><span>{item.category}</span><h2>{item.name}</h2><p>{item.edition}</p></div><div className="quantity-control"><button onClick={() => updateQuantity(item.id, item.quantity - 1)} aria-label="Decrease quantity"><FaMinus /></button><span>{item.quantity}</span><button onClick={() => updateQuantity(item.id, item.quantity + 1)} aria-label="Increase quantity"><FaPlus /></button></div><strong>{money(item.price * item.quantity)}</strong><button className="remove-button" onClick={() => removeFromCart(item.id)} aria-label={`Remove ${item.name}`}><FaTrash /></button></article>)}
          </section>
          <aside className="order-summary"><span className="eyebrow">Order summary</span><div><span>Subtotal</span><strong>{money(subtotal)}</strong></div><div><span>Delivery</span><strong>Calculated next</strong></div><hr /><div className="summary-total"><span>Total</span><strong>{money(subtotal)}</strong></div><Link className="checkout-button" to="/checkout">Proceed to checkout <FaArrowRight /></Link><Link to="/shop">Continue shopping</Link></aside>
        </div>
      )}
    </div>
  );
}
export default Cart;

