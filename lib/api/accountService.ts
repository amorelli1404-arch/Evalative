"use client";

/**
 * lib/api/accountService.ts
 *
 * Whether this page uses the account service, and the token for asking it.
 * The samples (/demo-dashboard-pro, /demo-dashboard-max, and /dashboard for
 * somebody without a plan) do not:
 * whatever address the site is set up with, and whoever is signed in, they
 * run on a sample home or typed-in figures. Without an address for the
 * service nobody can use it. Either way the answer is known before anything
 * is asked, so no page starts out offering what it then takes back.
 */

import { useAuth } from "@clerk/nextjs";
import { createContext, useContext } from "react";
import { API_NOT_CONFIGURED_MESSAGE, isApiConfigured, type GetToken } from "./client";

/** Set to false around a page that must not ask the account service for anything. */
export const AccountServiceContext = createContext(true);

/** One object, so a hook's error keeps its identity between renders. */
export const NOT_SWITCHED_ON = new Error(API_NOT_CONFIGURED_MESSAGE);

const refuseToken: GetToken = () => Promise.reject(NOT_SWITCHED_ON);

export interface AccountService {
  isOn: boolean;
  /** Rejects while the service is off, so nothing can be sent by mistake. */
  getToken: GetToken;
}

export function useAccountService(): AccountService {
  const { getToken } = useAuth();
  const isOn = useContext(AccountServiceContext) && isApiConfigured();
  return { isOn, getToken: isOn ? getToken : refuseToken };
}
