"use client";

import { toast } from "sonner";
import { useState } from "react";
import { RootState } from "@/lib/store";
import { useSelector } from "react-redux";
import { useRouter } from "next/navigation";
import { useInitializePaymentMutation } from "@/lib/api/paymentsApiSlice";

/** Where the payment verify page sends the user back to after a Gold checkout. */
export const GOLD_RETURN_KEY = "jeho:gold-return-path";

interface StartPaymentOptions {
  /** Page to return to after paying (read by the verify page). */
  returnPath?: string;
  /** Page Stripe sends the user to if they leave checkout without paying. */
  cancelPath?: string;
}

export function usePaymentInitialization() {
  const router = useRouter();
  const { user } = useSelector((state: RootState) => state.auth);
  const [initializePayment, { isLoading }] = useInitializePaymentMutation();

  const startPayment = async (options: StartPaymentOptions = {}) => {
    if (!user?.email) {
      toast.error("Authentication required", {
        description: "Please log in to upgrade your plan.",
      });
      router.push("/auth/login");
      return;
    }

    try {
      // 2. Initialize Transaction on Backend
      // Expected response: { checkout_url / authorization_url: "https://checkout.stripe.com/...", reference: "..." }
      const response = await initializePayment({
        amount: 2500, // $25 USD
        email: user.email,
        plan: "gold",
        callback_url: `${window.location.origin}/customer-details/payment/verify`,
        ...(options.cancelPath ? { cancel_url: `${window.location.origin}${options.cancelPath}` } : {}),
      }).unwrap();

      const redirectUrl =
        response?.checkout_url ||
        response?.authorization_url ||
        response?.data?.checkout_url ||
        response?.data?.authorization_url;

      if (!redirectUrl) {
        throw new Error("No authorization URL returned from payment provider.");
      }

      if (options.returnPath) {
        sessionStorage.setItem(GOLD_RETURN_KEY, options.returnPath);
      } else {
        sessionStorage.removeItem(GOLD_RETURN_KEY);
      }
      toast.loading("Redirecting to secure payment gateway...");
      window.location.href = redirectUrl;

    } catch (error: any) {
      console.error("Payment initialization failed:", error);
      // The server refuses Gold it may not sell (already Gold, or after arrival) with a
      // `detail` message the user can act on.
      toast.error(
        error?.data?.detail || error?.data?.message || "Could not start payment. Please try again."
      );
    }
  };

  return {
    isLoading,
    startPayment,
  };
}