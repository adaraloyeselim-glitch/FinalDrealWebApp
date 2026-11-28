import { FaLongArrowAltRight, FaTiktok, FaWhatsapp } from "react-icons/fa";
import { FaXTwitter } from "react-icons/fa6";
import { Link } from "react-router-dom";

function Footer() {
  return (
    <footer className="site-footer">
      <div className="newsletter">
        <div><span className="eyebrow">Private access</span><h2>Get first access.</h2></div>
        <form onSubmit={(e) => { e.preventDefault(); }}>
          <label htmlFor="newsletter">Email address</label>
          <div className="newsletter-input"><input id="newsletter" type="email" required placeholder="you@email.com" /><button aria-label="Join mailing list"><FaLongArrowAltRight /></button></div>
        </form>
      </div>
      <div className="main-footer">
        <div className="footer-brand"><img src="/src/assets/driplogo.png" alt="" /><p>Same soul. Different fits.</p></div>
        <div className="footer-column"><h3>Shop</h3><Link to="/shop">Latest drop</Link></div>
        <div className="footer-column"><h3>Information</h3><Link to="/contact">Contact</Link></div>
        <div className="footer-column"><h3>Follow</h3><div className="socials"><a href="https://wa.me/2347032091643" target="_blank" rel="noopener noreferrer" aria-label="WhatsApp"><FaWhatsapp /></a><a href="https://x.com" aria-label="X"><FaXTwitter /></a><a href="https://www.tiktok.com/@dreal.drip?_r=1&_t=ZS-9B0p1ra6e5E" target="_blank" rel="noopener noreferrer" aria-label="TikTok"><FaTiktok /></a></div></div>
      </div>
      <div className="footer-bottom"><span>© 2026 Dreal Drip</span><span>Built different.</span></div>
    </footer>
  );
}
export default Footer;
