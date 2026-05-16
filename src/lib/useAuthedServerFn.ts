import { useServerFn } from "@tanstack/react-start";
import { useCallback, useRef } from "react";
import { supabase } from "@/integrations/supabase/client";

/**
 * Wraps useServerFn to automatically inject the current Supabase session's
 * access token as the Authorization header. The returned function reference
 * is STABLE across renders (uses useCallback with []), so it is safe to put
 * in useEffect/useCallback dependency arrays without causing infinite loops.
 */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export function useAuthedServerFn<T extends (...args: any[]) => any>(fn: T): T {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const wrapped = useServerFn(fn) as unknown as (opts?: any) => unknown;
  const wrappedRef = useRef(wrapped);
  wrappedRef.current = wrapped;

  return useCallback(
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    async (opts?: any) => {
      const { data } = await supabase.auth.getSession();
      const token = data.session?.access_token;
      const headers: Record<string, string> = { ...(opts?.headers ?? {}) };
      if (token) headers.Authorization = `Bearer ${token}`;
      return wrappedRef.current({ ...(opts ?? {}), headers });
    },
    [],
  ) as T;
}
