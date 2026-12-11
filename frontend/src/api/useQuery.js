import { useEffect, useState } from "react";
import api from "./axios";
export function useQuery(path, params = {}, delay = 0, revision = 0) {
  const key = JSON.stringify(params);
  const [state, setState] = useState({});
  useEffect(() => {
    if (!path) return;
    const controller = new AbortController();
    const timer = setTimeout(async () => {
      try {
        const { data } = await api.get(path, {
          params: JSON.parse(key),
          signal: controller.signal,
        });
        if (!controller.signal.aborted) setState({ path, key, data });
      } catch {
        if (!controller.signal.aborted) setState({ path, key, error: true });
      }
    }, delay);
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [path, key, delay, revision]);
  return state.path === path && state.key === key ? state : {};
}
