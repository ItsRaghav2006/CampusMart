import { useEffect } from "react";

// Cancel obsolete loads when route/filter dependencies change or the page is left.
export function useRequestEffect(load, revision) {
  useEffect(() => {
    const controller = new AbortController();
    void load(controller.signal);
    return () => controller.abort();
  }, [load, revision]);
}
