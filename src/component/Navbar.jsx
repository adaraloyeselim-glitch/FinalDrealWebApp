import { Link } from "react-router-dom";
import { FaBagShopping, FaBars, FaXmark } from "react-icons/fa6";
import { useState } from "react";
import driplogo from "../assets/driplogo.png";

function Navbar({ cartCount }) {
  const [open, setOpen] = useState(false);
  const close = () => setOpen(false);

  return (
    <header className="site-header">
      <Link to="/" className="brand" onClick={close}><img src={driplogo} alt="Dreal Drip" /></Link>
      {open && <button className="nav-backdrop" onClick={close} aria-label="Close navigation" />}
      <nav className={open ? "main-nav open" : "main-nav"}>
        <Link to="/" className="nav-link" onClick={close}>Home</Link>
        <Link to="/shop" className="nav-link" onClick={close}>Collection</Link>
        <Link to="/contact" className="nav-link" onClick={close}>Contact</Link>
      </nav>
      <div className="mobile-actions">
        <button className="menu-toggle" onClick={() => setOpen(!open)} aria-label="Toggle navigation" aria-expanded={open}>
          {open ? <FaXmark /> : <FaBars />}
        </button>
        <Link to="/cart" className="cart-icon" onClick={close} aria-label={`Cart with ${cartCount} items`}>
          <span>Cart</span><FaBagShopping />{cartCount > 0 && <b>{cartCount}</b>}
        </Link>
      </div>
    </header>
  );
}
export default Navbar;
