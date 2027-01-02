import { apiSlice } from "./apiSlice";

// ── Types (mirror shops/serializers.py → OrderSerializer) ─────────────────────

export interface InstallmentItem {
  id: string;
  installment_number: number;
  amount: string;
  platform_fee_amount: string;
  /** Stripe's card fee for this instalment, taken off before the split (0 until paid) */
  card_fee?: string;
  seller_amount: string;
  due_date: string | null;
  status: "pending" | "authorized" | "paid" | "failed" | "refunded";
  paid_at: string | null;
  attempts: number;
  refunded_amount: string;
  created_at: string;
}

export type OrderStatus =
  | "proposed"
  | "declined"
  | "expired"
  | "pending"
  | "approved"
  | "rejected"
  | "in_fulfillment"
  | "ready_for_collection"
  | "completed"
  | "cancelled"
  | "refund_pending"
  | "refunded";

export interface CancelPreview {
  paid: string;
  cancellation_fee: string;
  refund: string;
}

export interface OrderItem {
  id: string;
  buyer: string;
  buyer_username: string;
  shop: string;
  shop_name: string;
  listing: string;
  listing_title: string;
  total_price: string;
  currency: string;
  payment_type: "full" | "installment";
  plan: "" | "weekly" | "monthly";
  fee_percent: string;
  status: OrderStatus;
  rejection_reason: string;
  proposal_expires_at?: string | null;
  installments: InstallmentItem[];
  collected_at: string | null;
  cancelled_by: "" | "buyer" | "seller" | "missed_payment" | "admin";
  cancel_reason: string;
  cancelled_at: string | null;
  cancellation_fee: string;
  refund_amount: string;
  refunded_at: string | null;
  seller_owed_amount: string;
  seller_owed_since: string | null;
  /** How the signed-in user relates to this order */
  my_role: "buyer" | "seller" | "admin" | null;
  /** What the buyer would get back if this user cancelled now; null when it can't be cancelled */
  cancel_preview: CancelPreview | null;
  created_at: string;
  updated_at: string;
}

export interface CreateOrderPayload {
  listing_id: string;
  /** Jehostarter only handles instalment plans */
  payment_type: "installment";
  plan: "weekly" | "monthly";
}

export interface CreateOrderResponse {
  order: OrderItem;
  client_secret: string | null;
  customer_id: string;
}

export interface AttachPaymentMethodResponse {
  order_id: string;
  status: string;
  message: string;
  charged_amount?: number;
  payment_id?: string;
}

type Paginated<T> = T[] | { results: T[] };

/** The API may return a bare array or a DRF page ({ results: [...] }). */
export const unwrapList = <T,>(data: Paginated<T> | undefined): T[] =>
  Array.isArray(data) ? data : data?.results ?? [];

export const ordersApiSlice = apiSlice.injectEndpoints({
  endpoints: (builder) => ({
    createOrder: builder.mutation<CreateOrderResponse, CreateOrderPayload>({
      query: (body) => ({ url: "/shops/orders/", method: "POST", body }),
      invalidatesTags: ["Order"],
    }),

    attachOrderPaymentMethod: builder.mutation<
      AttachPaymentMethodResponse,
      { orderId: string; payment_method_id: string; customer_id?: string }
    >({
      query: ({ orderId, ...body }) => ({
        url: `/shops/orders/${orderId}/payment-method/`,
        method: "POST",
        body,
      }),
      invalidatesTags: ["Order", "AdminOrder"],
    }),

    getMyOrders: builder.query<Paginated<OrderItem>, void>({
      query: () => "/shops/orders/my/",
      providesTags: ["Order"],
    }),

    getShopOrders: builder.query<Paginated<OrderItem>, void>({
      query: () => "/shops/orders/shop/",
      providesTags: ["Order"],
    }),

    cancelOrder: builder.mutation<OrderItem, { orderId: string; reason?: string }>({
      query: ({ orderId, ...body }) => ({
        url: `/shops/orders/${orderId}/cancel/`,
        method: "POST",
        body,
      }),
      invalidatesTags: ["Order", "AdminOrder"],
    }),

    respondToProposal: builder.mutation<OrderItem, { orderId: string; action: "accept" | "decline"; reason?: string }>({
      query: ({ orderId, ...body }) => ({
        url: `/shops/orders/${orderId}/respond/`,
        method: "POST",
        body,
      }),
      invalidatesTags: ["Order", "AdminOrder"],
    }),

    confirmOrderCollection: builder.mutation<OrderItem, { orderId: string }>({
      query: ({ orderId }) => ({
        url: `/shops/orders/${orderId}/confirm-collection/`,
        method: "POST",
      }),
      invalidatesTags: ["Order", "AdminOrder"],
    }),

    adminMarkSellerRepaid: builder.mutation<OrderItem & { buyer_refunded: boolean }, { orderId: string }>({
      query: ({ orderId }) => ({
        url: `/shops/admin/orders/${orderId}/seller-repaid/`,
        method: "POST",
      }),
      invalidatesTags: ["AdminOrder", "Order"],
    }),

    adminGetOrders: builder.query<Paginated<OrderItem>, { status?: string } | void>({
      query: (params) => ({ url: "/shops/admin/orders/", params: params ?? {} }),
      providesTags: ["AdminOrder"],
    }),

    adminProcessOrder: builder.mutation<
      { order_id: string; status: string; message: string },
      { orderId: string; action: "approve" | "reject"; reason?: string }
    >({
      query: ({ orderId, ...body }) => ({
        url: `/shops/admin/orders/${orderId}/process-approval/`,
        method: "POST",
        body,
      }),
      invalidatesTags: ["AdminOrder", "Order"],
    }),
  }),
});

export const {
  useRespondToProposalMutation,
  useCreateOrderMutation,
  useAttachOrderPaymentMethodMutation,
  useGetMyOrdersQuery,
  useGetShopOrdersQuery,
  useAdminGetOrdersQuery,
  useAdminProcessOrderMutation,
  useCancelOrderMutation,
  useConfirmOrderCollectionMutation,
  useAdminMarkSellerRepaidMutation,
} = ordersApiSlice;
