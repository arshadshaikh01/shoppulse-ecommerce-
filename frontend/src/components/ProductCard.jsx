import { Heart, ShoppingCart, Star } from "lucide-react";

function ProductCard({ product, isWishlisted, onAddToCart, onToggleWishlist }) {
  const outOfStock = product.stock <= 0;

  return (
    <div className="product-card">
      <div className="product-img-wrap">
        <img src={product.image_url} alt={product.name} loading="lazy" />
        <button
          type="button"
          className={`wish-btn ${isWishlisted ? "active" : ""}`}
          onClick={() => onToggleWishlist(product.id)}
          title={isWishlisted ? "Remove from Wishlist" : "Save to Wishlist"}
        >
          <Heart size={16} fill={isWishlisted ? "currentColor" : "none"} />
        </button>
        <span className="cat-badge">{product.category}</span>
      </div>

      <div className="product-body">
        <div className="prod-meta-row">
          <span className="rating-pill">
            <Star size={12} fill="currentColor" /> {product.rating || 4.5}
          </span>
          <span className={`stock-text ${product.stock <= 5 ? "low" : ""}`}>
            {outOfStock ? "Out of stock" : `${product.stock} in stock`}
          </span>
        </div>

        <h3>{product.name}</h3>
        <p className="prod-desc">{product.description}</p>

        <div className="prod-footer">
          <strong className="prod-price">
            ₹{Number(product.price).toLocaleString("en-IN")}
          </strong>
          <button
            type="button"
            className="add-cart-btn"
            disabled={outOfStock}
            onClick={() => onAddToCart(product.id)}
          >
            <ShoppingCart size={15} />
            {outOfStock ? "Sold Out" : "Add"}
          </button>
        </div>
      </div>
    </div>
  );
}

export default ProductCard;
