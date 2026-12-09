"use client";

import * as React from "react";

/**
 * The sign-up and log-in forms belong to the auth feature, and a feature may
 * not import another. The app layer (`app/invite/[token]/page.tsx`) composes
 * them and hands them in here; the sign-up panel only chooses which to show.
 */
type AuthFormSlotsValue = {
  /** The compact sign-up form. */
  signup: React.ReactNode;
  /** The code and log-in screens that can follow sign-up. */
  other: React.ReactNode;
};

const AuthFormSlotsContext = React.createContext<AuthFormSlotsValue>({
  signup: null,
  other: null,
});

export function AuthFormSlots({
  signup,
  other,
  children,
}: AuthFormSlotsValue & { children: React.ReactNode }) {
  const value = React.useMemo(() => ({ signup, other }), [signup, other]);
  return (
    <AuthFormSlotsContext.Provider value={value}>
      {children}
    </AuthFormSlotsContext.Provider>
  );
}

export function useAuthFormSlots() {
  return React.useContext(AuthFormSlotsContext);
}
