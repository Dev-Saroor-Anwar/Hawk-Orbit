"use client";

import type { Checkout } from "./api";

const CHECKOUT_SCRIPT = "https://checkout.razorpay.com/v1/checkout.js";

export type RazorpaySuccess = {
  razorpay_order_id: string;
  razorpay_payment_id: string;
  razorpay_signature: string;
};

type RazorpayInstance = {
  open: () => void;
  on: (event: "payment.failed", handler: (response: { error: { description?: string } }) => void) => void;
};

declare global {
  interface Window {
    Razorpay?: new (options: Record<string, unknown>) => RazorpayInstance;
  }
}

let loading: Promise<void> | null = null;

/** Loads Razorpay Checkout once, the first time someone buys a course. */
function loadCheckout(): Promise<void> {
  if (window.Razorpay) return Promise.resolve();
  loading ??= new Promise<void>((resolve, reject) => {
    const script = document.createElement("script");
    script.src = CHECKOUT_SCRIPT;
    script.async = true;
    script.onload = () => resolve();
    script.onerror = () => {
      loading = null;
      script.remove();
      reject(new Error("checkout-load-failed"));
    };
    document.body.appendChild(script);
  });
  return loading;
}

/**
 * Opens Razorpay Checkout for an order. Resolves with the payment details to confirm, or
 * null if the buyer closed the window. Rejects with the reason if the payment failed.
 */
export async function payWithRazorpay(
  checkout: Checkout,
  options: { name: string; color: string; language?: string },
): Promise<RazorpaySuccess | null> {
  await loadCheckout();
  const Razorpay = window.Razorpay;
  if (!Razorpay) throw new Error("checkout-load-failed");
  return new Promise((resolve, reject) => {
    const instance = new Razorpay({
      key: checkout.key_id,
      order_id: checkout.order_id,
      amount: checkout.amount_paise,
      currency: checkout.currency,
      name: options.name,
      description: checkout.course_title,
      prefill: { name: checkout.student_name, email: checkout.student_email },
      theme: { color: options.color },
      handler: (response: RazorpaySuccess) => resolve(response),
      modal: { ondismiss: () => resolve(null), confirm_close: true },
    });
    instance.on("payment.failed", (response) => reject(new Error(response.error.description || "payment failed")));
    instance.open();
  });
}
