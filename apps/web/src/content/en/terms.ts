/**
 * The Terms & Conditions, kept as plain data like privacy.ts. Each section becomes a numbered
 * heading on /terms.
 *
 * Have this reviewed before relying on it legally, and update `termsLastUpdated`
 * whenever it changes. Keep terms.ts in the other languages in step.
 */

import type { PolicySection } from "./privacy";

export const termsLastUpdated: string = "24 December 2026";
export const termsEffectiveFrom: string = "22 December 2026";

export const termsSummary: string[] = [
  "Anyone can browse our courses. You need a free account to join or buy one.",
  "Your account and the courses you buy are for you alone. Please don't share or copy the lectures.",
  "Paid courses last for the period shown on the course page. Nothing renews or charges you by itself.",
  "You can ask for a full refund within 7 days of buying a course. Renewals can't be refunded.",
];

export const termsSections: PolicySection[] = [
  {
    id: "about",
    title: "About these terms",
    paragraphs: [
      "These terms are the agreement between you and Hawk Orbit (\"Hawk Orbit\", \"we\", \"us\" or \"our\") when you use this website, create a student account, or join or buy a course. By doing any of these, you agree to them. If you do not agree, please do not use the website.",
      "Hawk Orbit is based in New Delhi, India.",
      "Our Privacy Policy explains how we handle your personal data, and our Refund & Cancellation Policy explains how to get your money back. Both are part of these terms.",
    ],
  },
  {
    id: "accounts",
    title: "Your student account",
    points: [
      "Give your real name and an email address you can open. Your name is printed on your certificates, and receipts and password reset links go to your email.",
      "Keep your password to yourself. The account is for one person, so please do not share it or let others sign in with it.",
      "Tell us straight away if you think someone else has used your account. You can choose a new password at any time with \"Forgot password?\" on the sign-in page, which also signs out every other device.",
      "If you are under 18, you must say so and give us the email address of your parent or guardian. We send them a code, and your account opens once you enter it. Please ask them to read these terms, and ask them before you buy anything.",
      "To buy a course yourself, you must be 18 or older and able to make a binding agreement under Indian law. If you are under 18, your parent or guardian must agree to these terms for you and approve every purchase.",
    ],
  },
  {
    id: "courses",
    title: "Courses and access",
    paragraphs: [
      "Our courses are recorded video lectures that you watch online, at your own pace. Nothing is posted to you.",
    ],
    points: [
      "Free courses open as soon as you join them. Paid courses open as soon as your payment is confirmed, usually within a few minutes. If you have paid and the course has not opened, open its page again while signed in, or contact us.",
      "The course page shows how long a paid course stays open for you. When that time ends, the lectures lock. Your progress and any certificate you earned are kept.",
      "You can renew at the price shown on the course page once your access has ended, or in its last 15 days. If you renew early, the new time is added to the time you have left.",
      "We may improve, update or replace lectures. If we ever have to withdraw a course you paid for while you still have access to it, contact us and we will put it right.",
    ],
  },
  {
    id: "payments",
    title: "Prices and payments",
    points: [
      "Prices are in Indian rupees. The price you pay is the one shown when you press Buy or Renew.",
      "Payments are handled by Razorpay. We do not see or store your card number, UPI PIN or bank password.",
      "Each payment is made once, by you. There is no subscription, and we never charge you again automatically.",
      "You get a receipt for every payment. It is always available in your account, under \"Payments and receipts\".",
      "If a payment fails but money leaves your account, your bank usually returns it by itself. If it does not, contact us with the date and amount and we will look into it.",
      "We try to keep every price and description right. If a price is clearly a mistake, or we have good reason to suspect fraud, we may cancel the order. If you have already paid, we refund you in full.",
    ],
  },
  {
    id: "refunds",
    title: "Refunds and cancellation",
    paragraphs: [
      "You can ask for a full refund within 7 days of buying a course, even if you have started watching. When we refund a course, your access to it ends. Renewals can't be refunded, unless something went wrong with the payment or the law gives you the right. The Refund & Cancellation Policy has the details.",
    ],
  },
  {
    id: "certificates",
    title: "Certificates",
    points: [
      "You earn a certificate of completion when you have watched every lecture in a course. It shows that you completed the course with Hawk Orbit. It is not a degree, a diploma or a government-recognised qualification, and it does not promise a job or admission.",
      "Anyone with the certificate's ID or link can check that it is genuine.",
      "We may cancel a certificate that was obtained dishonestly, for example under someone else's name.",
    ],
  },
  {
    id: "fair-use",
    title: "Using the website fairly",
    paragraphs: ["Please do not:"],
    points: [
      "Copy, download, record, sell, upload or share our lectures or other course material, or show them to a group, unless we have agreed in writing.",
      "Pretend to be someone else, or send us false information.",
      "Try to break into the website or other people's accounts, get around its limits, or overload it with automated requests.",
      "Collect data or content from the website with bots, scrapers or other automated tools. Search engines are welcome.",
      "Use the website for anything unlawful, or to harass or harm anyone.",
    ],
    subsections: [
      {
        title: "If someone breaks these rules",
        paragraphs: [
          "We may pause or close the account. We will tell you why, unless the law stops us, and you can write to us if you think we have made a mistake.",
        ],
      },
    ],
  },
  {
    id: "content",
    title: "Who owns the content",
    paragraphs: [
      "The lectures, text, photographs, logo and design on this website belong to Hawk Orbit or to the people who have allowed us to use them. When you join a course, we give you permission to watch it yourself, for your own learning, while your access lasts. You do not become the owner of the material.",
      "The same applies to the graphics and software on this website. The Hawk Orbit name and logo may not be used without our written permission.",
      "What you make yourself while learning, such as your own designs or projects, belongs to you.",
    ],
  },
  {
    id: "responsibility",
    title: "What we can and cannot promise",
    paragraphs: [
      "We work hard to keep our courses accurate and the website running, but we cannot promise that it will never be interrupted or free of mistakes, or that a course will lead to a particular result, such as a job or an income.",
      "Some lectures play from services such as YouTube, Vimeo or Google Drive, and the website links to other sites. We do not control those services, and their own terms apply to them.",
      "As far as the law allows, we are not responsible for indirect losses, or for delays and failures caused by things outside our reasonable control, such as natural disasters, power or internet failures, or banking and payment outages.",
      "As far as the law allows, if something goes wrong with a course, the most we are responsible for is the amount you paid for it. Nothing in these terms takes away the rights you have as a consumer under Indian law, or limits responsibility that the law does not allow us to limit.",
    ],
  },
  {
    id: "changes",
    title: "Changes to these terms",
    paragraphs: [
      "We may update these terms when our courses, our services or the law changes. We will publish the new version here and change the date at the top. A change will not take away access you have already paid for, or a right to a refund for a payment you have already made. If you keep using the website after we publish a change, you accept the new version.",
    ],
  },
  {
    id: "law",
    title: "Law and disputes",
    paragraphs: [
      "These terms follow the laws of India. If you have a complaint, please contact us first so that we can try to put it right. If we cannot agree, the matter can be taken to the courts or consumer commissions in India that have the power to hear it.",
    ],
  },
];
