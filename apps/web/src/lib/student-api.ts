"use client";

import type { Checkout, Certificate, LearnCourse, MyCourse, Payment, PaymentCheck, Progress, Student } from "./api";
import { request } from "./admin-api";

const json = (body: unknown): RequestInit => ({
  method: "POST",
  headers: { "Content-Type": "application/json" },
  body: JSON.stringify(body),
});

const path = (slug: string) => `/learn/courses/${encodeURIComponent(slug)}`;

/** Calls for students on the public website. The API keeps them signed in with a cookie. */
export const studentApi = {
  me: () => request<Student>("/students/me"),
  signUp: (name: string, email: string, password: string) =>
    request<Student>("/students/signup", json({ name, email, password })),
  signIn: (email: string, password: string) => request<Student>("/students/login", json({ email, password })),
  signOut: () => request<void>("/students/logout", { method: "POST" }),

  myCourses: () => request<MyCourse[]>("/learn/courses"),
  myCertificates: () => request<Certificate[]>("/learn/certificates"),
  status: (slug: string) => request<{ enrolled: boolean; progress: Progress | null }>(`${path(slug)}/status`),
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
