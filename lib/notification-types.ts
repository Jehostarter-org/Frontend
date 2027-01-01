// lib/notification-types.ts
// Every notification type the backend sends, grouped by area. Mirrors
// Backend/notifications/types.py: keep the two lists in step. The backend also
// sends `category` on each notification; this map is the fallback for older rows.

export type NotificationCategory =
  | "messages"
  | "community"
  | "chaperone"
  | "airport_pickup"
  | "marketplace"
  | "membership"
  | "account";

export const CATEGORY_LABELS: Record<NotificationCategory, string> = {
  messages: "Messages",
  community: "Community",
  chaperone: "Chaperone",
  airport_pickup: "Airport pickup",
  marketplace: "Marketplace",
  membership: "Membership",
  account: "Account",
};

export const CATEGORY_ORDER: NotificationCategory[] = [
  "messages",
  "community",
  "chaperone",
  "airport_pickup",
  "marketplace",
  "membership",
  "account",
];

const TYPE_CATEGORY: Record<string, NotificationCategory> = {
  direct_message: "messages",
  support_message: "messages",
  shop_inquiry: "messages",

  community_message: "community",
  community_post: "community",
  community_join_request: "community",
  community_join_result: "community",
  community_invite: "community",
  comment: "community",
  like: "community",
  mention: "community",

  chaperone_request: "chaperone",
  chaperone_booked: "chaperone",
  chaperone_accepted: "chaperone",
  chaperone_update: "chaperone",
  chaperone_completed: "chaperone",
  chaperone_cancelled: "chaperone",

  pickup_request: "airport_pickup",
  pickup_accepted: "airport_pickup",
  pickup_update: "airport_pickup",
  pickup_completed: "airport_pickup",
  pickup_cancelled: "airport_pickup",
  pickup_reminder: "airport_pickup",

  order_placed: "marketplace",
  order_approved: "marketplace",
  order_rejected: "marketplace",
  order_update: "marketplace",
  order_cancelled: "marketplace",
  payment_failed: "marketplace",
  refund_update: "marketplace",
  shop_status: "marketplace",
  boost_approved: "marketplace",
  boost_expired: "marketplace",

  membership_activated: "membership",
  membership_expiry: "membership",
  membership_expired: "membership",

  eligibility_result: "account",
  provider_approval: "account",
  review_received: "account",
  system: "account",
};

export function categoryOf(type?: string | null, category?: string | null): NotificationCategory {
  if (category && category in CATEGORY_LABELS) return category as NotificationCategory;
  if (type && TYPE_CATEGORY[type]) return TYPE_CATEGORY[type];
  // Older rows saved before each activity had its own type.
  if (type?.startsWith("service_")) return "chaperone";
  return "account";
}

// Types that need attention (shown in red / amber).
export const WARNING_TYPES = new Set([
  "payment_failed",
  "order_rejected",
  "order_cancelled",
  "chaperone_cancelled",
  "pickup_cancelled",
  "membership_expiry",
  "membership_expired",
  "boost_expired",
]);
