import { useCallback } from 'react';
import { endpoints } from '../services/endpoints.js';

export function useTracking() {
  return useCallback((type, productId, extra = {}) => {
    endpoints.interactions.track({ type, productId, ...extra }).catch(() => {});
  }, []);
}
