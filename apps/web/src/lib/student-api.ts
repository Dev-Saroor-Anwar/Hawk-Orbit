"use client";

import type { Locale } from "@/i18n/config";

import type { Checkout, Certificate, EnrollmentStatus, LearnCourse, MyCourse, ParentCodeNeeded, Payment, PaymentCheck, Student } from "./api";
import { request } from "./admin-api";

const json = (body: unknown, method = "POST"): RequestInit => ({
  method,
  headers: { "Content-Type": "application/json" },
  body: JSON.stringify(body),
});

const path = (slug: string) => `/learn/courses/${encodeURIComponent(slug)}`;

/** Calls for students on the public website. The API keeps them signed in with a cookie. */
export const studentApi = {
  me: () => request<Student>("/students/me"),
  /** Students under 18 also give a parent's email, and get back `ParentCodeNeeded`. */
  signUp: (details: {
    name: string;
    email: string;
    password: string;
    under_18: boolean;
    parent_email: string | null;
    language: Locale;
  }) => request<Student | ParentCodeNeeded>("/students/signup", json(details)),
  /** The language is the one emails to the student are written in. */
  signIn: (email: string, password: string, language: Locale) =>
    request<Student | ParentCodeNeeded>("/students/login", json({ email, password, language })),
  enterParentCode: (token: string, code: string) => request<Student>("/students/parent-code", json({ token, code })),
  resendParentCode: (token: string, language: Locale) =>
    request<null>("/students/parent-code/resend", json({ token, language })),
  forgotPassword: (email: string, language: Locale) =>
    request<null>("/students/forgot-password", json({ email, language })),
  resetPassword: (token: string, password: string) =>
    request<Student>("/students/reset-password", json({ token, password })),
  rename: (name: string) => request<Student>("/students/me", json({ name }, "PATCH")),
  changePassword: (current: string, password: string) =>
    request<void>("/students/me/password", json({ current_password: current, new_password: password })),
  /** Sends a link to the new address. The account keeps the old one until the link is opened. */
  changeEmail: (email: string, password: string, language: Locale) =>
    request<null>("/students/me/email", json({ email, password, language })),
  /** Sends a link to the address the account has now. */
  sendConfirmation: (language: Locale) => request<null>("/students/me/confirm-email", json({ language })),
  confirmEmail: (token: string) => request<{ email: string }>("/students/confirm-email", json({ token })),
  deleteAccount: (password: string) => request<void>("/students/me/delete", json({ password })),
  signOut: () => request<void>("/students/logout", { method: "POST" }),

  myCourses: () => request<MyCourse[]>("/learn/courses"),
  myCertificates: () => request<Certificate[]>("/learn/certificates"),
  status: (slug: string) => request<EnrollmentStatus>(`${path(slug)}/status`),
  enroll: (slug: string) => request<LearnCourse>(`${path(slug)}/enroll`, { method: "POST" }),
  course: (slug: string) => request<LearnCourse>(path(slug)),
  completeLesson: (slug: string, lessonId: number) =>
    request<LearnCourse>(`${path(slug)}/lessons/${lessonId}/complete`, { method: "POST" }),
  checkout: (slug: string) => request<Checkout>(`${path(slug)}/checkout`, { method: "POST" }),
  confirmPayment: (
    slug: string,
    payment: { razorpay_order_id: string; razorpay_payment_id: string; razorpay_signature: string },
  ) => request<LearnCourse>(`${path(slug)}/payment`, json(payment)),
  checkPayment: (slug: string) => request<PaymentCheck>(`${path(slug)}/payment/check`, { method: "POST" }),
  myPayments: () => request<Payment[]>("/learn/payments"),
  receipt: (id: number) => request<Payment>(`/learn/payments/${id}`),
};
