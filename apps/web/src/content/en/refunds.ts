/**
 * The Refund Policy, kept as plain data like privacy.ts. Each section becomes a numbered
 * heading on /refund-policy.
 *
 * The rule is a full refund within 7 days of buying a course, and none for renewals. It is also mentioned in terms.ts
 * and under the Buy button (courseText.course.refundNote and renewalRefundNote), so change all of them
 * together, in every language. Update `refundsLastUpdated` whenever this changes.
 */

import type { PolicySection } from "./privacy";

export const refundsLastUpdated: string = "23 December 2026";
export const refundsEffectiveFrom: string = "22 December 2026";

export const refundsSummary: string[] = [
  "Ask within 7 days of buying a course and you get the full amount back.",
  "It doesn't matter if you have already started watching, and you don't have to give a reason.",
  "Renewals can't be refunded, so renew only if you want more time.",
  "The money goes back to the card, UPI or bank account you paid with.",
  "When we refund a course, your access to it ends.",
];

export const refundsSections: PolicySection[] = [
  {
    id: "seven-days",
    title: "7 days to change your mind",
    paragraphs: [
      "If a paid course is not right for you, ask us for a refund within 7 days of the day you paid. You get back the full amount. You can ask even if you have started watching the lectures.",
      "The 7 days are counted from the date and time on your receipt. What matters is when you ask, not when we answer.",
    ],
  },
  {
    id: "renewals",
    title: "Renewals can't be refunded",
    paragraphs: [
      "The 7 days are for the first time you buy a course. When you pay to renew it, you already know the course, so we do not refund renewals because you changed your mind or did not use the extra time.",
      "If something went wrong with a renewal payment, we will still help. See \"When we still help\" below.",
    ],
  },
  {
    id: "how-to-ask",
    title: "How to ask for a refund",
    points: [
      "Write to us at the email address below, from the email address on your student account if you can, or use our contact page.",
      "Tell us the course and your receipt number. It looks like HO-R-000123, and you can find it in your account under \"Payments and receipts\" or in your receipt email.",
      "We may ask a question to make sure the request really comes from you. We will never ask for your card number, UPI PIN or password.",
    ],
  },
  {
    id: "getting-the-money",
    title: "When the money arrives",
    paragraphs: [
      "We send the refund through Razorpay, our payment provider, to the same card, UPI or bank account you paid with. We cannot send it to a different one.",
      "Once we have sent it, it usually takes 5 to 10 working days to reach you, depending on your bank. If it has not arrived by then, write to us and we will help you trace it.",
    ],
  },
  {
    id: "after-a-refund",
    title: "What happens to your course",
    paragraphs: [
      "When we refund a course, your access to its lectures ends. You are welcome to buy the course again later.",
    ],
  },
  {
    id: "when-we-still-help",
    title: "When we still help",
    paragraphs: ["After 7 days we do not refund a course because you changed your mind or did not use it. For courses and renewals alike, we will still help if:"],
    points: [
      "You were charged twice for the same thing.",
      "You paid but the course never opened for you, or the extra time was never added, and we could not fix it.",
      "The law gives you a right to a refund.",
    ],
  },
  {
    id: "cancelling",
    title: "Cancelling",
    paragraphs: [
      "There is nothing to cancel. Our courses are not subscriptions, and we never charge you again automatically. If you do not renew, your access simply ends on the date shown in your account.",
      "Free courses cost nothing, so there is nothing to refund.",
    ],
  },
];
