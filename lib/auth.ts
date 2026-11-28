"use client";

import { useRouter } from "next/navigation";
import { useCallback } from "react";
import { api, ApiError } from "./api";

export interface UserInfo {
  email?: string;
  name?: string;
  picture?: string;
  auth_provider?: string;
  role?: string;
  tenant?: {
    id: number;
    slug: string;
    name: string;
  } | null;
}

export interface SignInResult {
  status: "success" | "two_step_required" | string;
  challenge?: string;
}

/**
 * Auth hook — provides login, signup, google auth, logout, and redirect helpers.
 * JWT tokens are managed via httponly cookies by the backend.
 */
export function useAuth() {
  const router = useRouter();

  const handleAuthSuccess = useCallback(
    async () => {
      const me = await api.get<UserInfo>("/api/auth/me");
      if (me.role === "super_admin") {
        // Platform admins must have two-step sign-in set up first.
        const twoStep = await api
          .get<{ required: boolean; enabled: boolean }>("/api/auth/two-step/status")
          .catch(() => null);
        router.push(
          twoStep && twoStep.required && !twoStep.enabled ? "/workspace/admin/security" : "/workspace/admin/tenants"
        );
      } else {
        router.push("/workspace/testing");
      }
      return me;
    },
    [router]
  );

  // Password (or Google) is right but an authenticator code is needed next:
  // the result carries a short-lived challenge for verifyTwoStep().
  const login = useCallback(
    async (email: string, password: string): Promise<SignInResult> => {
      const res = await api.post<SignInResult>("/api/auth/login", {
        email,
        password,
      });
      if (res.status === "two_step_required") return res;
      if (res.status !== "success") {
        throw new ApiError("Login did not succeed", 500);
      }
      await handleAuthSuccess();
      return res;
    },
    [handleAuthSuccess]
  );

  const verifyTwoStep = useCallback(
    async (challenge: string, code: string) => {
      const res = await api.post<{ status: string; recovery_codes_left?: number }>("/api/auth/two-step/verify", {
        challenge,
        code,
      });
      await handleAuthSuccess();
      return res;
    },
    [handleAuthSuccess]
  );

  const signup = useCallback(
    async (fullName: string, email: string, password: string) => {
      const res = await api.post<{ status: string }>("/api/auth/signup", {
        full_name: fullName,
        email,
        password,
      });
      if (res.status !== "success") {
        throw new ApiError("Registration did not succeed", 500);
      }
      await handleAuthSuccess();
      return res;
    },
    [handleAuthSuccess]
  );

  const googleAuth = useCallback(
    async (credential: string): Promise<SignInResult> => {
      const res = await api.post<SignInResult>("/api/auth/google", {
        credential,
      });
      if (res.status === "two_step_required") return res;
      if (res.status !== "success") {
        throw new ApiError("Google authentication did not succeed", 500);
      }
      await handleAuthSuccess();
      return res;
    },
    [handleAuthSuccess]
  );

  const logout = useCallback(async () => {
    try {
      await api.post("/api/auth/logout");
      router.push("/");
    } catch (err) {
      console.error("Logout failed", err);
      alert("Logout failed. Please check your connection and try again.");
    }
  }, [router]);

  return { login, signup, googleAuth, verifyTwoStep, logout };
}

