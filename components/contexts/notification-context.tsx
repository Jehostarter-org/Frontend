"use client";

import React, {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { useAuth } from "@/components/contexts/auth-context";
import {
  createNotificationSocket,
  type UnsubscribeFn,
} from "@/lib/graphql/client";
import {
  useGetNotificationsQuery,
  useMarkAllReadMutation,
  useMarkReadMutation,
  type Notification,
} from "@/lib/api/notificationsApiSlice";
import { useGetMessagingUnreadCountQuery } from "@/lib/api/messagesApiSlice";
import { categoryOf, type NotificationCategory } from "@/lib/notification-types";

export interface GqlNotification {
  id: string;
  notificationType: string;
  category: NotificationCategory;
  title: string;
  message: string;
  isRead: boolean;
  link: string;
  data?: Record<string, any> | null;
  createdAt: string;
  actor?: { username: string; avatar?: string } | null;
}

interface NotificationContextType {
  notifications: GqlNotification[];
  totalUnreadCount: number;
  isConnected: boolean;
  isLoading: boolean;
  onlineUsers: Record<string, boolean>;
  isUserOnline: (userId: string | number) => boolean;
  getInboxCount: () => number;
  getNotificationCount: () => number;
  getCommunityCount: () => number;
  refreshNotifications: () => void;
  markAsRead: (
    source: "notifications" | "inbox" | "community",
    id: string,
  ) => Promise<void>;
  markAllAsRead: (
    source: "notifications" | "inbox" | "community",
  ) => Promise<void>;
  addNotification: (
    source: "notifications" | "inbox" | "community",
    item: any,
  ) => void;
}

const NotificationContext = createContext<NotificationContextType | undefined>(undefined);

// Notification types that announce a new private (or support) message.
const DM_TYPES = new Set(["direct_message", "support_message", "shop_inquiry"]);

function toContextNotification(n: Notification): GqlNotification {
  return {
    id: n.id,
    notificationType: n.notification_type,
    category: categoryOf(n.notification_type, n.category),
    title: n.title,
    message: n.message,
    isRead: n.is_read,
    link: n.link,
    data: n.data ?? null,
    createdAt: n.created_at,
    actor: n.actor_username ? { username: n.actor_username } : null,
  };
}

function mergeById(items: GqlNotification[]) {
  const seen = new Set<string>();
  return items.filter((item) => {
    if (!item.id || seen.has(item.id)) return false;
    seen.add(item.id);
    return true;
  });
}

const newestFirst = (a: GqlNotification, b: GqlNotification) =>
  new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();

export function NotificationProvider({ children }: { children: ReactNode }) {
  const { user, token } = useAuth();
  const [liveNotifications, setLiveNotifications] = useState<GqlNotification[]>([]);
  const [localInboxUnread, setLocalInboxUnread] = useState(0);
  const [communityUnread, setCommunityUnread] = useState(0);
  const [isConnected, setIsConnected] = useState(false);
  const [onlineUsers, setOnlineUsers] = useState<Record<string, boolean>>({});
  const currentUserId = user?.id ? String(user.id) : null;

  const unsubRef = useRef<UnsubscribeFn | null>(null);

  const {
    data: restNotifications = [],
    isLoading,
    refetch,
  } = useGetNotificationsQuery(undefined, {
    skip: !token,
    refetchOnMountOrArgChange: true,
    refetchOnFocus: true,
    refetchOnReconnect: true,
  });

  // Kept in a ref so the socket callback can reload the list without reconnecting.
  const refetchRef = useRef(refetch);
  React.useEffect(() => {
    refetchRef.current = refetch;
  }, [refetch]);

  const [markReadRequest] = useMarkReadMutation();
  const [markAllReadRequest] = useMarkAllReadMutation();

  const backendNotifications = useMemo(
    () => restNotifications.map(toContextNotification),
    [restNotifications],
  );

  const notifications = useMemo(
    // The server's copy wins once it has the notification, so a read made
    // elsewhere (e.g. opening the chat) isn't hidden by the live copy.
    () => mergeById([...backendNotifications, ...liveNotifications]).sort(newestFirst),
    [liveNotifications, backendNotifications],
  );

  const backendUnread = useMemo(
    () => notifications.filter((n) => !n.isRead).length,
    [notifications],
  );

  // Unread private messages, for the chat icon's badge.
  const { data: dmUnreadData, refetch: refetchDmUnread } = useGetMessagingUnreadCountQuery(undefined, {
    skip: !token,
    pollingInterval: 60000,
    refetchOnFocus: true,
    refetchOnReconnect: true,
  });
  const inboxUnread = (dmUnreadData?.unread_count ?? 0) + localInboxUnread;
  // Kept in a ref so the socket callback doesn't need to reconnect when it changes.
  const refetchDmUnreadRef = useRef(refetchDmUnread);
  React.useEffect(() => {
    refetchDmUnreadRef.current = refetchDmUnread;
  }, [refetchDmUnread]);

  const totalUnreadCount = backendUnread + communityUnread;

  const openSocket = useCallback(() => {
    if (!token) return;

    unsubRef.current?.();

    const unsub = createNotificationSocket(
      (event) => {
        if (event.type === "connection_established") {
          setIsConnected(true);
          return;
        }

        if (event.type === "presence" && event.user_id != null) {
          const id = String(event.user_id);
          setOnlineUsers((prev) => ({ ...prev, [id]: !!event.is_online }));
          return;
        }

        if (event.type === "new_notification" && event.payload) {
          // No id means we can't track it; reload the list so it still shows.
          if (!event.payload.notification_id) {
            refetchRef.current();
            return;
          }
          const n: GqlNotification = {
            id: event.payload.notification_id,
            notificationType: event.payload.type,
            category: categoryOf(event.payload.type, event.payload.category),
            title: event.payload.title,
            message: event.payload.message,
            isRead: false,
            link: event.payload.link ?? "",
            data: event.payload.data ?? null,
            createdAt: event.payload.created_at,
          };
          setLiveNotifications((prev) => mergeById([n, ...prev]));
          if (DM_TYPES.has(n.notificationType)) refetchDmUnreadRef.current();
        }
      },
      () => setIsConnected(false),
    );

    unsubRef.current = unsub;
  }, [token]);

  // Reconnect only when the person or token changes, not every time the profile reloads.
  const signedIn = Boolean(user) && Boolean(token);
  React.useEffect(() => {
    if (!signedIn) {
      unsubRef.current?.();
      unsubRef.current = null;
      setLiveNotifications([]);
      setLocalInboxUnread(0);
      setCommunityUnread(0);
      setIsConnected(false);
      return;
    }

    openSocket();

    return () => {
      unsubRef.current?.();
    };
  }, [signedIn, currentUserId, openSocket]);

  const refreshNotifications = useCallback(() => {
    if (token) refetch();
  }, [refetch, token]);

  const markAsRead = useCallback(
    async (source: "notifications" | "inbox" | "community", id: string) => {
      if (source === "community") {
        setCommunityUnread((n) => Math.max(0, n - 1));
        return;
      }

      if (source === "inbox") {
        setLocalInboxUnread((n) => Math.max(0, n - 1));
      }

      try {
        await markReadRequest(id).unwrap();
        setLiveNotifications((prev) =>
          prev.map((n) => (n.id === id ? { ...n, isRead: true } : n)),
        );
      } catch (err) {
        console.error("[Notifications] markAsRead failed:", err);
      }
    },
    [markReadRequest],
  );

  const markAllAsRead = useCallback(
    async (source: "notifications" | "inbox" | "community") => {
      if (source === "community") {
        setCommunityUnread(0);
        return;
      }

      if (source === "inbox") {
        setLocalInboxUnread(0);
      }

      try {
        await markAllReadRequest().unwrap();
        setLiveNotifications((prev) => prev.map((n) => ({ ...n, isRead: true })));
      } catch (err) {
        console.error("[Notifications] markAllAsRead failed:", err);
      }
    },
    [markAllReadRequest],
  );

  const addNotification = useCallback(
    (source: "notifications" | "inbox" | "community", item: any) => {
      if (source === "community") {
        setCommunityUnread((n) => n + 1);
        return;
      }

      if (source === "inbox") {
        setLocalInboxUnread((n) => n + 1);
      }

      if (source === "notifications") {
        setLiveNotifications((prev) =>
          mergeById([{ ...item, isRead: false }, ...prev]),
        );
      }
    },
    [],
  );

  const getNotificationCount = useCallback(() => backendUnread, [backendUnread]);
  const getInboxCount = useCallback(() => inboxUnread, [inboxUnread]);
  const getCommunityCount = useCallback(() => communityUnread, [communityUnread]);

  const isUserOnline = useCallback(
    (userId: string | number) => {
      return onlineUsers[String(userId)] ?? false;
    },
    [onlineUsers],
  );

  // Forget other users' status when the session changes.
  React.useEffect(() => {
    setOnlineUsers({});
  }, [currentUserId]);

  const value = useMemo(
    () => ({
      notifications,
      totalUnreadCount,
      isConnected,
      isLoading,
      onlineUsers,
      isUserOnline,
      getInboxCount,
      getNotificationCount,
      getCommunityCount,
      refreshNotifications,
      markAsRead,
      markAllAsRead,
      addNotification,
    }),
    [
      notifications,
      totalUnreadCount,
      isConnected,
      isLoading,
      onlineUsers,
      isUserOnline,
      getInboxCount,
      getNotificationCount,
      getCommunityCount,
      refreshNotifications,
      markAsRead,
      markAllAsRead,
      addNotification,
    ],
  );

  return (
    <NotificationContext.Provider value={value}>
      {children}
    </NotificationContext.Provider>
  );
}

export function useNotifications() {
  const ctx = useContext(NotificationContext);
  if (!ctx) throw new Error("useNotifications must be used within a NotificationProvider");
  return ctx;
}
