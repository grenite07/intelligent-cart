export interface Product {
  id: number;
  name: string;
  category: string;
  price: number;
  description: string;
  is_organic: boolean;
  sku: string;
  stock: number;
  image_filename: string | null;
  image_url: string | null;
  average_rating: number;
  review_count: number;
}

export interface ReviewItem {
  id: number;
  product_id: number;
  rating: number;
  reviewer_name: string;
  review_text: string;
}

export interface ProductReviewsResponse {
  product: {
    id: number;
    name: string;
    sku: string;
    price: number;
    image_url: string | null;
  };
  product_id: number;
  average_rating: number;
  review_count: number;
  reviews: ReviewItem[];
}

export interface CartItem {
  product_id: number;
  name: string;
  category: string;
  sku: string;
  unit_price: number;
  quantity: number;
  line_total: number;
  stock: number;
  is_organic: boolean;
  image_url: string | null;
}

export interface CartState {
  session_id: string;
  items: CartItem[];
  total_items: number;
  subtotal: number;
}

export interface ToolStep {
  tool: string;
  label: string;
  status: string;
  count?: number;
}

export interface PendingAction {
  action: "add" | "remove" | "checkout";
  requires_confirmation: boolean;
  product_id: number | null;
  name: string;
  sku: string;
  unit_price: number;
  quantity: number;
  subtotal: number;
  stock: number | null;
  image_url?: string | null;
  average_rating?: number;
  summary: string;
}

export interface ChatResponse {
  reply: string;
  tool_steps: ToolStep[];
  products: Product[];
  cart_state: CartState;
  pending_action: PendingAction | null;
  mode?: string;
}

export interface ChatEntry {
  id: string;
  role: "user" | "assistant";
  content: string;
  tool_steps?: ToolStep[];
  products?: Product[];
  pending_action?: PendingAction | null;
  action_status?: "pending" | "confirmed" | "cancelled";
}

export interface CartConfirmPayload {
  session_id: string;
  action: "add" | "update" | "remove" | "clear" | "checkout";
  product_id?: number | null;
  quantity?: number;
  idempotency_key?: string;
}

export interface AuthUser {
  id: string;
  email: string;
  name: string;
  picture?: string | null;
}

export interface CartConfirmResponse {
  status: string;
  action: string;
  message: string;
  cart_state: CartState;
  order_ids?: number[];
  total?: number;
  idempotent_replay?: boolean;
}
