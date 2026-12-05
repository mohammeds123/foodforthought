import { useCallback, useEffect, useState } from 'react';
import { api } from './client.js';

// Loads GET /api<path> and loads it again when the path changes or reload() is called.
export function useApi(path) {
  const [reloads, setReloads] = useState(0);
  const [result, setResult] = useState({ request: null, data: null, error: null });
  const request = `${reloads} ${path}`;

  useEffect(() => {
    let ignore = false; // set when a newer request replaces this one
    api.get(path).then(
      (data) => !ignore && setResult({ request, data, error: null }),
      (error) => !ignore && setResult({ request, data: null, error }),
    );
    return () => {
      ignore = true;
    };
  }, [path, request]);

  const reload = useCallback(() => setReloads((n) => n + 1), []);

  // Still loading until the stored result belongs to the current request.
  const loading = result.request !== request;
  return { data: result.data, error: result.error, loading, reload };
}
