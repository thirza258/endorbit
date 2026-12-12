import type { Product } from "../../types";
import { ProductCard } from "./ProductCard";

export function ProductGrid({
  products,
  columns = 4,
  className = "",
}: {
  products: Product[];
  columns?: 3 | 4 | 5;
  className?: string;
}) {
  const grid = {
    3: "sm:grid-cols-2 lg:grid-cols-3",
    4: "sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4",
    5: "sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-5",
  }[columns];

  return (
    <div className={`grid grid-cols-2 gap-3 sm:gap-4 ${grid} ${className}`}>
      {products.map((product) => (
        <ProductCard key={product.id} product={product} />
      ))}
    </div>
  );
}