import { useFocusEffect } from "expo-router";
import { useCallback, useEffect, useRef, useState } from "react";
import { ApiError } from "../../api/http";

/**
 * Loads data whenever the screen comes into view, and again when `key` changes
 * (for example the selected day). Call reload() after a change.
 */
export function useLoader<T>(load: () => Promise<T>, key: string = "") {
  const [data, setData] = useState<T | undefined>(undefined);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const latest = useRef(0);
  const loadRef = useRef(load);

  useEffect(() => {
    loadRef.current = load;
  });

  const reload = useCallback(async () => {
    const id = ++latest.current;
    setLoading(true);
    try {
      const value = await loadRef.current();
      if (id === latest.current) {
        setData(value);
        setError(null);
      }
    } catch (e) {
      if (id === latest.current)
        setError(e instanceof ApiError ? e.message : "Something went wrong.");
    } finally {
      if (id === latest.current) setLoading(false);
    }
    // `key` is what makes a new day or workout load again.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);

  useFocusEffect(
    useCallback(() => {
      void reload();
    }, [reload]),
  );

  return { data, error, loading, reload, setData };
}
