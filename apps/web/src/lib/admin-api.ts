"use client";

import { API_URL, type TeamMember } from "./api";

export class ApiError extends Error {
  constructor(
    public status: number,
    message: string,
  ) {
    super(message);
  }
}

async function request<T>(path: string, init: RequestInit = {}): Promise<T> {
  let response: Response;
  try {
    response = await fetch(`${API_URL}${path}`, { ...init, credentials: "include" });
  } catch {
    throw new ApiError(0, "Can't reach the server. Check that the API is running and try again.");
  }
  if (!response.ok) {
    let message = "Something went wrong. Please try again.";
    try {
      const body = await response.json();
      if (typeof body.detail === "string") message = body.detail;
      else if (Array.isArray(body.detail) && body.detail[0]?.msg) message = body.detail[0].msg;
    } catch {
      // Keep the generic message.
    }
    throw new ApiError(response.status, message);
  }
  if (response.status === 204) return undefined as T;
  return (await response.json()) as T;
}

export type Admin = { id: number; email: string; name: string };

export const adminApi = {
  login: (email: string, password: string) =>
    request<Admin>("/auth/login", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email, password }),
    }),
  logout: () => request<void>("/auth/logout", { method: "POST" }),
  me: () => request<Admin>("/auth/me"),

  listTeam: () => request<TeamMember[]>("/admin/team"),
  getTeamMember: (id: number) => request<TeamMember>(`/admin/team/${id}`),
  createTeamMember: (data: FormData) => request<TeamMember>("/admin/team", { method: "POST", body: data }),
  updateTeamMember: (id: number, data: FormData) =>
    request<TeamMember>(`/admin/team/${id}`, { method: "PUT", body: data }),
  deleteTeamMember: (id: number) => request<void>(`/admin/team/${id}`, { method: "DELETE" }),
};
