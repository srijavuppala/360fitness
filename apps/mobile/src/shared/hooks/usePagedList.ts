import { useFocusEffect } from "expo-router";
import { useCallback, useEffect, useRef, useState } from "react";
import { ApiError } from "../../api/http";
import { appendPage, type Page } from "../../api/pagination";

type State<T> = {
  /** Which list these items belong to. */
  key: string | null;
  items: T[];
  cursor: string | null;
  loaded: boolean;
  loading: boolean;
  loadingMore: boolean;
  error: string | null;
};

const start = <T>(): State<T> => ({
  key: null,
  items: [],
  cursor: null,
  loaded: false,
  loading: true,
  loadingMore: false,
  error: null,
});

const message = (e: unknown) =>
  e instanceof ApiError ? e.message : "Something went wrong.";

/**
 * A list that loads a page at a time. The first page loads whenever the
 * screen comes into view and when `key` changes (say, a different tab);
 * loadMore() adds the next page under it.
 */
export function usePagedList<T extends { id: string }>(
  fetchPage: (cursor: string | null) => Promise<Page<T>>,
  key: string = "",
) {
  const [state, setState] = useState<State<T>>(start);
  // Each first-page load gets a number, so a slow answer for an old key or
  // an earlier visit can't overwrite a newer one.
  const latest = useRef(0);
  const fetchRef = useRef(fetchPage);
  useEffect(() => {
    fetchRef.current = fetchPage;
  });

  const reload = useCallback(async () => {
    const run = ++latest.current;
    setState((s) => ({ ...s, loading: true, error: null }));
    try {
      const page = await fetchRef.current(null);
      if (run !== latest.current) return;
      setState({
        key,
        items: page.items,
        cursor: page.nextCursor,
        loaded: true,
        loading: false,
        loadingMore: false,
        error: null,
      });
    } catch (e) {
      if (run !== latest.current) return;
      setState((s) => ({ ...s, loading: false, error: message(e) }));
    }
    // `key` is what makes a new list load from the top.
  }, [key]);

  const loadMore = useCallback(async () => {
    const run = latest.current;
    const cursor = state.cursor;
    if (!cursor || state.loadingMore) return;
    setState((s) => ({ ...s, loadingMore: true, error: null }));
    try {
      const page = await fetchRef.current(cursor);
      if (run !== latest.current) return;
      setState((s) => ({
        ...s,
        items: appendPage(s.items, page.items),
        cursor: page.nextCursor,
        loadingMore: false,
      }));
    } catch (e) {
      if (run !== latest.current) return;
      setState((s) => ({ ...s, loadingMore: false, error: message(e) }));
    }
  }, [state.cursor, state.loadingMore]);

  useFocusEffect(
    useCallback(() => {
      void reload();
    }, [reload]),
  );

  // Until the new list arrives, show nothing rather than the old list's rows.
  const current = state.key === key;
  return {
    items: current ? state.items : [],
    loaded: current && state.loaded,
    loading: state.loading,
    loadingMore: state.loadingMore,
    error: state.error,
    hasMore: current && state.cursor !== null,
    loadMore,
    reload,
  };
}
