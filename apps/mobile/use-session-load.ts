import { useCallback, useEffect, useRef, useState } from "react";

// Owned by the signed-in screen, so navigating between its tabs shares one snapshot.
export function useSessionLoad<T>(load: () => Promise<T>) {
  const [data, setData] = useState<T | null>(null);
  const [failed, setFailed] = useState(false);
  const [loading, setLoading] = useState(true);
  const revision = useRef(0);
  const mounted = useRef(false);
  const read = useCallback(() => {
    const id = ++revision.current;
    return load().then(next => {
      if (!mounted.current || id !== revision.current) return false;
      setData(next);
      setFailed(false);
      return true;
    }, () => {
      if (mounted.current && id === revision.current) setFailed(true);
      return false;
    }).finally(() => {
      if (mounted.current && id === revision.current) setLoading(false);
    });
  }, [load]);
  useEffect(() => {
    mounted.current = true;
    void read();
    return () => { mounted.current = false; };
  }, [read]);
  const refresh = useCallback(() => {
    setLoading(true);
    return read();
  }, [read]);
  return { data, failed, loading, refresh };
}
