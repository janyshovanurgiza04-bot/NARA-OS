/** Loads something that takes time (a file, a dictionary lookup) and remembers it under its key. */
import { useEffect, useState } from "./dom.js";

const cache = new Map();

export function useQuery({ queryKey, queryFn, enabled = true }) {
  const key = JSON.stringify(queryKey);
  const [, again] = useState(0);
  const refresh = () => again((n) => n + 1);
  const entry = cache.get(key);
  const load = () => {
    const next = { isPending: true, isError: false, waiting: new Set([refresh]) };
    cache.set(key, next);
    const finish = (result) => { Object.assign(next, { isPending: false }, result); next.waiting.forEach((f) => f()); next.waiting.clear(); };
    queryFn().then((data) => finish({ data }), (error) => { console.error(error); finish({ isError: true, error }); });
  };
  useEffect(() => {
    if (!enabled) return;
    if (!cache.has(key)) { load(); refresh(); }
    else cache.get(key).waiting.add(refresh);
    return () => { cache.get(key)?.waiting.delete(refresh); if (cache.get(key)?.isError) cache.delete(key); }; // a failed load is tried again next time
  }, [key, enabled]);
  return { data: entry?.data, error: entry?.error, isPending: !entry || entry.isPending, isError: Boolean(entry?.isError), refetch: () => { load(); refresh(); } };
}
