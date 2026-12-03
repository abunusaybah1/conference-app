"use client";

import { useCallback, useEffect, useState } from "react";
import type { Session } from "@supabase/supabase-js";
import { supabaseBrowser } from "@/lib/supabase-browser";

type State =
  | { status: "loading"; email: ""; error: "" }
  | { status: "out"; email: ""; error: "" }
  | { status: "in"; email: string; error: "" }
  | { status: "error"; email: ""; error: string };

function fromSession(session: Session | null): State {
  return session?.user.email
    ? { status: "in", email: session.user.email, error: "" }
    : { status: "out", email: "", error: "" };
}

// Teacher sign-in state for the browser.
export function useTeacher() {
  const [state, setState] = useState<State>({
    status: "loading",
    email: "",
    error: "",
  });

  useEffect(() => {
    let alive = true;
    let stop = () => {};

    Promise.resolve()
      .then(async () => {
        const sb = supabaseBrowser();
        const { data } = await sb.auth.getSession();
        if (!alive) return;
        setState(fromSession(data.session));
        const { data: sub } = sb.auth.onAuthStateChange((_event, session) => {
          if (alive) setState(fromSession(session));
        });
        stop = () => sub.subscription.unsubscribe();
      })
      .catch((e: unknown) => {
        if (alive) {
          setState({
            status: "error",
            email: "",
            error: e instanceof Error ? e.message : "Could not start sign-in",
          });
        }
      });

    return () => {
      alive = false;
      stop();
    };
  }, []);

  // Returns "" on success, or a message to show
  const signIn = useCallback(async (email: string, password: string) => {
    const { error } = await supabaseBrowser().auth.signInWithPassword({
      email: email.trim(),
      password,
    });
    if (!error) return "";
    return /invalid login/i.test(error.message)
      ? "Wrong email or password."
      : error.message;
  }, []);

  const signOut = useCallback(async () => {
    await supabaseBrowser().auth.signOut();
  }, []);

  // fetch() that sends the teacher's sign-in token
  const authFetch = useCallback(async (url: string, init: RequestInit = {}) => {
    const { data } = await supabaseBrowser().auth.getSession();
    return fetch(url, {
      ...init,
      headers: {
        ...(init.headers ?? {}),
        Authorization: `Bearer ${data.session?.access_token ?? ""}`,
      },
    });
  }, []);

  return { ...state, signIn, signOut, authFetch };
}
