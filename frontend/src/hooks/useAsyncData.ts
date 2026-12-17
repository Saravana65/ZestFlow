import { useEffect, useState } from 'react';

export interface AsyncDataState<T> {
  data: T | null;
  loading: boolean;
  error: string | null;
}

export function useAsyncData<T>(
  key: string | null,
  fetcher: (signal: AbortSignal) => Promise<T>,
): AsyncDataState<T> {
  const [state, setState] = useState<{
    resolvedKey: string | null;
    data: T | null;
    error: string | null;
  }>({
    resolvedKey: null,
    data: null,
    error: null,
  });

  useEffect(() => {
    if (key === null) {
      return;
    }

    const controller = new AbortController();
    void fetcher(controller.signal)
      .then((data) => {
        if (!controller.signal.aborted) {
          setState({ resolvedKey: key, data, error: null });
        }
      })
      .catch((err: unknown) => {
        if (!controller.signal.aborted) {
          setState({
            resolvedKey: key,
            data: null,
            error: err instanceof Error ? err.message : 'Request failed',
          });
        }
      });

    return () => {
      controller.abort();
    };
    // fetcher is expected to be keyed by `key`
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);

  if (key === null) {
    return { data: null, loading: false, error: null };
  }

  const loading = state.resolvedKey !== key;
  return {
    data: state.resolvedKey === key ? state.data : null,
    loading,
    error: state.resolvedKey === key ? state.error : null,
  };
}
