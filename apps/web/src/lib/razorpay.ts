"use client";

import { absoluteApiUrl, type Checkout } from "./api";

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

/**
 * In-app browsers (Instagram, Facebook, some others) can't show Checkout as a pop-up,
 * so there Razorpay takes the buyer to its own page and sends them back to the API,
 * which records the payment and returns them to the website.
 */
function isInAppBrowser(): boolean {
  return /Instagram|FBAN|FBAV|FB_IAB|Messenger|OPR\/|Opera Mini|UCBrowser|Line\//i.test(navigator.userAgent);
}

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
 * null if the buyer closed the window. A failed try doesn't end it: the window stays open
 * so the buyer can try again, and `onFailed` gets the reason each time.
 */
export async function payWithRazorpay(
  checkout: Checkout,
  options: { name: string; color: string; returnPath: string; onFailed: (reason: string) => void },
): Promise<RazorpaySuccess | null> {
  await loadCheckout();
  const Razorpay = window.Razorpay;
  if (!Razorpay) throw new Error("checkout-load-failed");
  return new Promise((resolve) => {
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
      ...(isInAppBrowser()
        ? {
            redirect: true,
            callback_url: `${absoluteApiUrl()}/payments/razorpay/callback?next=${encodeURIComponent(options.returnPath)}`,
          }
        : {}),
      modal: { ondismiss: () => resolve(null), confirm_close: true },
    });
    instance.on("payment.failed", (response) => options.onFailed(response.error.description ?? ""));
    instance.open();
  });
}
