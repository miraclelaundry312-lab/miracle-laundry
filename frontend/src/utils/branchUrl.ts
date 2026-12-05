import { getApiBaseUrl } from '../services/api';

/**
 * Build the external POS dashboard URL for a registered branch.
 */
export const getBranchLaunchUrl = (branch: { url?: string; isSelf?: boolean }): string => {
  const raw = (branch.url || '').trim().replace(/\/+$/, '');

  if (
    branch.isSelf &&
    typeof window !== 'undefined' &&
    window.location.hostname !== 'localhost' &&
    window.location.hostname !== '127.0.0.1' &&
    (!raw || raw.includes('localhost') || raw.includes('127.0.0.1'))
  ) {
    const apiOrigin = getApiBaseUrl().replace(/\/api\/?$/, '');
    const fallbackOrigin =
      apiOrigin && !apiOrigin.includes('localhost') && !apiOrigin.includes('127.0.0.1')
        ? apiOrigin
        : window.location.origin;
    return `${fallbackOrigin}/dashboard`;
  }

  try {
    const withProtocol = /^https?:\/\//i.test(raw) ? raw : `https://${raw}`;
    return `${new URL(withProtocol).origin}/dashboard`;
  } catch {
    return raw ? `${raw}/dashboard` : '/dashboard';
  }
};
