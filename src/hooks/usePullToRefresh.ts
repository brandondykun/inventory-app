import { useState } from "react";

/**
 * Backs a list's pull-to-refresh gesture. Spread the result onto a FlashList:
 * `<FlashList {...usePullToRefresh(...)} />`.
 *
 * `refresh` should resolve only once everything the pull is meant to reload has
 * landed — await all of it (Promise.all over several refetches, where a screen
 * reads from more than one query) so the spinner doesn't clear early while a
 * request is still in flight.
 *
 * The pending flag lives here rather than being read off a query's
 * `isRefetching`: that flag also trips on background refetches the user didn't
 * ask for, which would flash the spinner unprompted, and it knows nothing about
 * any sibling queries the same pull reloads.
 */
export function usePullToRefresh(refresh: () => Promise<unknown>) {
  const [refreshing, setRefreshing] = useState(false);

  const onRefresh = async () => {
    setRefreshing(true);
    try {
      await refresh();
    } finally {
      setRefreshing(false);
    }
  };

  return { refreshing, onRefresh };
}
