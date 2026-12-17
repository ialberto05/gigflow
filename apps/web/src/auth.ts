import { useQuery, type QueryClient } from '@tanstack/react-query';
import { ApiError, api, type User } from './api';

/** The signed-in user, or null when signed out. */
export function useCurrentUser() {
  return useQuery({
    queryKey: ['me'],
    queryFn: async (): Promise<User | null> => {
      try {
        return (await api.me()).user;
      } catch (error) {
        if (error instanceof ApiError && error.status === 401) return null;
        throw error;
      }
    },
    staleTime: Infinity
  });
}

/**
 * Switches the cached session to `user` (null = signed out) and drops every
 * other cached query, so one account's data never shows for the next.
 * The 'me' query is updated in place, not cleared: components already
 * subscribed to it (the route guards) must see the change and redirect.
 */
export function switchUser(queryClient: QueryClient, user: User | null) {
  queryClient.setQueryData(['me'], user);
  queryClient.removeQueries({ predicate: (q) => q.queryKey[0] !== 'me' });
}
