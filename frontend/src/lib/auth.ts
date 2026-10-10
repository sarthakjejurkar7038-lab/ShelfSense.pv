"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { api, clearToken, getToken, User } from "@/lib/api";

// Returns the logged-in user, or sends the visitor back to the login page.
export function useRequireRole(role: string) {
  const router = useRouter();
  const [user, setUser] = useState<User | null>(null);

  useEffect(() => {
    if (!getToken()) {
      router.replace("/");
      return;
    }
    api<User>("/auth/me")
      .then((u) => {
        if (u.role !== role) router.replace("/");
        else setUser(u);
      })
      .catch(() => {
        clearToken();
        router.replace("/");
      });
  }, [role, router]);

  return user;
}