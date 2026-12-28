import { useCallback } from 'react';
import { request, useSession } from '@/features/session';

export function useAdminSession() {
  const { handleAccessError, ...session } = useSession();
  const api = useCallback(async (path, options) => {
    try {
      return await request(path, options);
    } catch (error) {
      handleAccessError(error);
      throw error;
    }
  }, [handleAccessError]);

  return { ...session, api };
}
