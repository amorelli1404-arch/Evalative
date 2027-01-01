"use client";

import { useUser } from "@clerk/nextjs";

/** The signed-in account; null when signed out. Undefined until sign-in has said which it is: nothing of anybody's is read or kept before that. */
export function useAccountId(): string | null | undefined {
  const { isLoaded, user } = useUser();
  return isLoaded ? user?.id ?? null : undefined;
}
