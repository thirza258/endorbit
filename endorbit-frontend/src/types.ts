export interface SellerMini {
  id: number;
  display_name: string;
  avatar_url: string;
  is_registered: boolean;
  joined_at: string;
}

export interface SellerPublic extends SellerMini {
  bio: string;
  rating_average: number;
  review_count: number;
  products_count: number;
  completed_orders: number;
}

export interface Category {
  id: number;
  name: string;
  slug: string;
  icon?: string;
  description?: string;
  product_count: number;
  children: Category[];
}

export interface FlatCategory {
  id: number;
  name: string;
  slug: string;
  parent: number | null;
  icon: string;
  description: string;
  sort_order: number;
  is_active: boolean;
}

export interface Variant {
  id: number;
  option_type: string;
  option_value: string;
  label: string;
  sku: string;
  stock: number;
  price_adjustment: string;
  effective_price: string;
  in_stock: boolean;
}

export interface ProductImage {
  id: number;
  url: string;
  alt: string;
  is_primary: boolean;
  sort_order: number;
}

export interface Product {
  id: number;
  slug: string;
  name: string;
  price: string;
  original_price: string | null;
  currency: string;
  discount_percent: number;
  condition: string;
  stock: number;
  in_stock: boolean;
  max_per_purchase: number;
  rating_average: string;
  review_count: number;
  views_count: number;
  sales_count: number;
  favorites_count: number;
  seller: SellerMini;
  category: { id: number; name: string; slug: string };
  cover_image: string;
  tags: string[];
  is_featured: boolean;
  is_owner: boolean;
  is_favorited: boolean;
  has_variants: boolean;
  status: string;
  created_at: string;
  published_at: string | null;
  description?: string;
  brand?: string;
  sku?: string;
  specs?: Record<string, string>;
  images?: ProductImage[];
  variants?: Variant[];
  similar?: Product[];
  recent_reviews?: Review[];
  simulation_notice?: string;
  is_removed?: boolean;
  moderation_note?: string;
  updated_at?: string;
}

export interface Review {
  id: number;
  product: { id: number; slug: string; name: string };
  order_number: string;
  rating: number;
  title: string;
  body: string;
  image_urls: string[];
  is_verified: boolean;
  reviewer: { display_name: string; is_guest: boolean };
  is_mine: boolean;
  created_at: string;
  updated_at: string;
}

export interface ReviewPage {
  count: number;
  page: number;
  total_pages: number;
  results: Review[];
  summary: {
    average: number;
    count: number;
    distribution: Record<string, number>;
  };
}

export interface CartProduct {
  id: number;
  slug: string;
  name: string;
  price: string;
  original_price: string | null;
  currency: string;
  cover_image: string;
  status: string;
  in_stock: boolean;
  seller_id: number;
  seller_name: string;
}

export interface CartItem {
  id: number;
  quantity: number;
  unit_price: string;
  line_total: string;
  is_available: boolean;
  available_stock: number;
  max_quantity: number;
  product: CartProduct;
  variant: {
    id: number;
    label: string;
    option_type: string;
    option_value: string;
    price_adjustment: string;
  } | null;
}

export interface CartGroup {
  seller: SellerMini;
  items: CartItem[];
  subtotal: string;
}

export interface CartSummary {
  subtotal: string;
  discount_total: string;
  estimated_shipping: string;
  estimated_total: string;
  item_count: number;
  distinct_count: number;
  currency: string;
  all_available?: boolean;
}

export interface ShippingMethod {
  id: string;
  label: string;
  fee: number;
  eta: string;
}

export interface Cart {
  items: CartItem[];
  groups: CartGroup[];
  summary: CartSummary;
  shipping_methods: ShippingMethod[];
  simulation_notice?: string;
}

export interface OrderItem {
  id: number;
  product: number | null;
  product_name: string;
  product_slug: string;
  image: string;
  seller_name: string;
  variant: string;
  unit_price: string;
  quantity: number;
  line_total: string;
  reviewed: boolean;
  created_at: string;
}

export interface OrderHistory {
  id: number;
  from_status: string;
  to_status: string;
  status_label: string;
  actor_role: string;
  note: string;
  created_at: string;
}

export interface Payment {
  reference: string;
  method: string;
  method_label: string;
  status: string;
  amount: string;
  currency: string;
  created_at: string;
}

export interface Order {
  number: string;
  status: string;
  status_label: string;
  checkout_reference: string;
  seller: SellerMini;
  buyer: { display_name: string; is_guest: boolean };
  item_count: number;
  preview_image: string;
  first_item_name: string;
  subtotal: string;
  discount: string;
  shipping_fee: string;
  total: string;
  currency: string;
  delivery_method: string;
  recipient_name: string;
  delivery_location: string;
  cancellation_deadline: string;
  can_cancel: boolean;
  created_at: string;
  updated_at: string;
  items?: OrderItem[];
  history?: OrderHistory[];
  payment?: Payment | null;
  seller_note?: string;
  completed_at?: string | null;
  cancelled_at?: string | null;
  inventory_restored?: boolean;
  simulation_notice?: string;
}

export interface CheckoutPreview {
  groups: {
    seller: SellerMini;
    items: {
      cart_item_id: number;
      product_id: number;
      name: string;
      slug: string;
      image: string;
      variant: string;
      quantity: number;
      unit_price: string;
      line_total: string;
    }[];
    subtotal: string;
    discount: string;
    shipping_fee: string;
    total: string;
  }[];
  summary: {
    subtotal: string;
    discount_total: string;
    shipping_total: string;
    grand_total: string;
    item_count: number;
    seller_count: number;
    currency: string;
    delivery_method?: string;
  };
  shipping_methods: ShippingMethod[];
  payment_methods: { id: string; label: string }[];
  simulation_notice: string;
}

export interface Checkout {
  reference: string;
  subtotal: string;
  discount_total: string;
  shipping_total: string;
  grand_total: string;
  item_count: number;
  currency: string;
  delivery_method: string;
  recipient_name: string;
  delivery_location: string;
  payment_method: string;
  payment_status: string;
  note: string;
  orders: Order[];
  payment: Payment | null;
  summary: CheckoutPreview["summary"];
  simulation_notice: string;
  created_at: string;
  duplicate_submission?: boolean;
}

export interface Me {
  authenticated: boolean;
  user: {
    id: number;
    username: string;
    email: string;
    display_name: string;
    bio: string;
    avatar_url: string;
    is_staff: boolean;
    joined_at: string;
  } | null;
  guest: {
    display_name: string;
    created_at: string;
    is_guest: boolean;
    is_suspended: boolean;
    migrated: boolean;
  } | null;
  is_admin: boolean;
  cart_count: number;
  simulation: boolean;
}

export interface NotificationItem {
  id: number;
  kind: string;
  kind_label: string;
  title: string;
  message: string;
  url: string;
  is_read: boolean;
  created_at: string;
}

export interface HomeFeed {
  featured: Product[];
  trending: Product[];
  recent: Product[];
  best_rated: Product[];
  popular: Product[];
  recommended: Product[];
  new_sellers: {
    seller_id: number;
    seller__display_name: string;
    seller__avatar_url: string;
    seller__joined_at: string;
    products: number;
  }[];
  categories: Category[];
  stats: {
    products: number;
    sellers: number;
    guests: number;
    users: number;
    simulated_orders: number;
    completed_orders: number;
    reviews: number;
    simulation: boolean;
  };
  activity: {
    type: string;
    title: string;
    subtitle: string;
    product: { slug: string; name: string; cover_image: string };
    at: string;
  }[];
}

export interface Paginated<T> {
  count: number;
  page: number;
  page_size: number;
  total_pages: number;
  next: string | null;
  previous: string | null;
  results: T[];
}

export interface EligibleReviewItem {
  order_item_id: number;
  order_number: string;
  product: { id: number; slug: string; name: string; image: string };
  variant: string;
  quantity: number;
  delivered_at: string;
  status: string;
}

export interface SellerOverview {
  products: number;
  active_listings: number;
  draft_products: number;
  out_of_stock: number;
  total_orders: number;
  pending_orders: number;
  processing_orders: number;
  completed_orders: number;
  simulated_gross_sales: number;
  product_views: number;
  conversion_rate: number;
  average_rating: number;
  review_count: number;
  recent_orders: Order[];
  low_stock: {
    id: number;
    name: string;
    stock: number;
    slug: string;
    status: string;
  }[];
  simulation: boolean;
}

export interface SellerAnalytics {
  period: string;
  series: { bucket: string; orders: number; sales: number }[];
  status_distribution: { status: string; count: number }[];
  top_products: { name: string; quantity: number; sales: number }[];
  top_viewed: {
    id: number;
    name: string;
    slug: string;
    views_count: number;
    sales_count: number;
    stock: number;
  }[];
  totals: { orders: number; sales: number; views: number };
  simulation: boolean;
}

export interface BuyerOverview {
  orders: number;
  pending_orders: number;
  completed_orders: number;
  cancelled_orders: number;
  simulated_spend: number;
  reviews: number;
  wishlist: number;
  cart_items: number;
  simulation: boolean;
}

export interface AdminStats {
  users: number;
  guests: number;
  sellers: number;
  products: number;
  published_products: number;
  orders: number;
  pending_orders: number;
  completed_orders: number;
  checkouts: number;
  simulated_gmv: number;
  reviews: number;
  pending_reports: number;
  categories: number;
  simulation: boolean;
}

export interface AdminReport {
  id: number;
  product: number | null;
  product_name: string;
  product_slug: string;
  seller: number | null;
  seller_name: string;
  reason: string;
  reason_label: string;
  details: string;
  status: string;
  status_label: string;
  reporter: { display_name: string; is_guest: boolean };
  resolution_note: string;
  created_at: string;
  reviewed_at: string | null;
}

export interface AdminIdentity {
  id: number;
  kind: "user" | "guest";
  display_name: string;
  username: string;
  email: string;
  joined_at: string;
  is_suspended: boolean;
  products_count: number;
  orders_count: number;
  migrated: boolean;
}

export interface AdminTransaction {
  reference: string;
  buyer: string;
  buyer_type: string;
  grand_total: string;
  currency: string;
  payment_method: string;
  payment_status: string;
  order_count: number;
  orders: string[];
  created_at: string;
}

export interface AiRecommendation {
  query: string;
  answer: string;
  filters: {
    min_price: number | null;
    max_price: number | null;
    category: string | null;
    tokens: string[];
  };
  products: (Product & { match_reason: string; score: number })[];
  assistant: string;
  simulation_notice: string;
}