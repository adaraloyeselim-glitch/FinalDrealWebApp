import { Link } from "react-router-dom";
import { FaArrowRight, FaPlus } from "react-icons/fa6";
import drip01 from "../assets/drip01.JPG";

function Home({ products, productsLoading, addToCart }) {
  return (
    <>
      <section className="hero-section">
        <div className="hero-grain" />
        <div className="hero-copy">
          <span className="eyebrow">Dreal 001 Collection / 2026</span>
          <h1>Built different.</h1>
          <p>Statement layers for people who never move quietly.</p>
          <Link className="arrow-button" to="/shop">Explore the collection <FaArrowRight /></Link>
        </div>
        <div className="hero-index">001<span>/</span>003</div>
      </section>

      <section className="drop-intro">
        <div className="drop-title">
          <span className="eyebrow">Dreal Drip / Collection 001</span>
          <h2>First<br />Drop</h2>
        </div>
        <div className="drop-details">
          <p className="drop-count">03</p>
          <div>
            <span>Limited release</span>
            <p>Three pieces made for everyday movement and after-dark energy.</p>
          </div>
          <Link to="/shop">View the collection <FaArrowRight /></Link>
        </div>
      </section>

      <section className="featured-grid">
        {products.map((product, index) => (
          <article className="product-card" key={product.id}>
            <Link to="/shop" className="product-image-wrap"><img src={product.image || product.image_url} alt={product.name} /><span>0{index + 1}</span></Link>
            <div className="product-info"><div><span>{product.category}</span><h3>{product.name}</h3></div><strong>₦{product.price.toLocaleString()}</strong></div>
            <button className="quick-add" onClick={() => addToCart(product)}><FaPlus /> Add to cart</button>
          </article>
        ))}
      </section>

      <section className="manifesto">
        <div className="manifesto-copy"><span className="eyebrow">Our philosophy</span><h2>Not just clothes.<br />It’s a lifestyle.</h2><p>Premium construction meets the raw energy of modern street culture. We create pieces for people who refuse to fit in.</p><Link className="outline-button" to="/shop">Shop the drop <FaArrowRight /></Link></div>
        <div className="manifesto-image"><img src={drip01} alt="Dreal Drip look" /><span>Same soul.<br />Different fits.</span></div>
      </section>
    </>
  );
}
export default Home;
