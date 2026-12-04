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

// Turn Supabase's messages into plain ones
function friendly(message: string): string {
  if (/invalid login/i.test(message)) return "Wrong email or password.";
  if (/already registered/i.test(message)) {
    return "An account with this email already exists. Try signing in.";
  }
  if (/rate limit|too many/i.test(message)) {
    return "Too many attempts. Please wait a little and try again.";
  }
  return message;
}

// Account state for the browser: sign up, sign in, reset password.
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
    return error ? friendly(error.message) : "";
  }, []);

  // Creates an account. If the project asks people to confirm their email, no
  // session comes back and `notice` tells them to check their inbox.
  const signUp = useCallback(async (email: string, password: string) => {
    const { data, error } = await supabaseBrowser().auth.signUp({
      email: email.trim(),
      password,
    });
    if (error) return { error: friendly(error.message), notice: "" };
    if (data.session) return { error: "", notice: "" }; // signed in straight away
    // Supabase hides whether an address is taken: an empty identities list
    // means the account already exists
    if (data.user && data.user.identities?.length === 0) {
      return {
        error: "An account with this email already exists. Try signing in.",
        notice: "",
      };
    }
    return {
      error: "",
      notice: "Check your email to confirm your account, then sign in.",
    };
  }, []);

  // Sends the "reset your password" email. Returns "" on success.
  const sendReset = useCallback(async (email: string) => {
    const { error } = await supabaseBrowser().auth.resetPasswordForEmail(
      email.trim(),
      { redirectTo: `${window.location.origin}/reset-password` },
    );
    return error ? friendly(error.message) : "";
  }, []);

  // For the page the reset link opens. Returns "" on success.
  const updatePassword = useCallback(async (password: string) => {
    const { error } = await supabaseBrowser().auth.updateUser({ password });
    return error ? friendly(error.message) : "";
  }, []);

  const signOut = useCallback(async () => {
    await supabaseBrowser().auth.signOut();
  }, []);

  // fetch() that sends the signed-in account's token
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

  return {
    ...state,
    signIn,
    signUp,
    sendReset,
    updatePassword,
    signOut,
    authFetch,
  };
}
