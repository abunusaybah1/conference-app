"use client";

import { useEffect, useState } from "react";
import { useTeacher } from "@/components/useTeacher";

export type Me = {
  email: string;
  confirmed: boolean;
  isTeacher: boolean;
  isRep: boolean;
  isStudent: boolean;
  canStart: boolean;
  startOptions: { id: string; name: string }[];
};

// What the signed-in person can do (null while loading or signed out)
export function useMe(): Me | null {
  const { status, authFetch } = useTeacher();
  const [me, setMe] = useState<Me | null>(null);

  useEffect(() => {
    if (status !== "in") return;
    let alive = true;
    authFetch("/api/me")
      .then(async (res) => {
        const data = await res.json().catch(() => null);
        if (alive && res.ok) setMe(data);
      })
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, [status, authFetch]);

  return status === "in" ? me : null;
}
