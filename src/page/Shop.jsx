import { useState } from "react";
import { FaCheck, FaPlus } from "react-icons/fa6";

function Shop({ products, productsLoading, addToCart }) {
  const [added, setAdded] = useState(null);
  const handleAdd = (product) => {
    addToCart(product);
    setAdded(product.id);
    window.setTimeout(() => setAdded(null), 1400);
  };

  return (
    <div className="shop-page page-shell">
      <header className="page-heading"><div><span className="eyebrow">The first collection</span><h1>Shop the<br />drop.</h1></div><p>3 silhouettes.<br />Limited quantities.</p></header>
      <div className="shop-toolbar"><span>Collection 001</span><span>{products.length} pieces</span></div>
      <section className="shop-grid">
        {products.map((product) => (
          <article className="shop-card" key={product.id}>
            <div className="shop-card-image"><img src={product.image || product.image_url} alt={product.name} /><span className="edition-tag">{product.edition}</span></div>
            <div className="shop-card-details"><div><span>{product.category}</span><h2>{product.name}</h2><p className="size-list">{(product.sizes || []).join(' — ')}</p></div><strong>₦{product.price.toLocaleString()}</strong></div>
            <button className={added === product.id ? "add-button added" : "add-button"} onClick={() => handleAdd(product)}>{added === product.id ? <><FaCheck /> Added to cart</> : <><FaPlus /> Add to cart</>}</button>
          </article>
        ))}
      </section>
    </div>
  );
}
export default Shop;

