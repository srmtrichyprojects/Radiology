import { environment } from '../../../environments/environment';

export const TARGET_LAN_IP = '192.168.0.3';

/**
 * Resolves the backend API URL dynamically based on current environment and network context.
 *
 * 1. Production / HTTPS:
 *    When deployed to Vercel (or any HTTPS domain), requests MUST ALWAYS route to the production
 *    backend (https://radiology-backend-tbnu.onrender.com/api) to avoid Mixed Content browser blocks
 *    and port 5001 failures.
 *
 * 2. Mobile LAN Testing (Local Dev):
 *    When accessed via a local Wi-Fi / private IP address (192.168.x.x, 10.x.x.x, 172.16-31.x.x),
 *    requests target that LAN host on port 5001 (e.g. http://192.168.0.3:5001/api).
 *
 * 3. Localhost Development:
 *    Routes to IPv4 http://127.0.0.1:5001/api (or configured environment.apiUrl) to prevent
 *    Windows IPv6 ::1 collision with WSL/Docker services.
 */
export function resolveApiUrl(): string {
  // 1. When loaded over HTTPS (e.g. deployed on Vercel), always use the secure production API URL
  // This covers all production deployments and ensures mobile devices use the correct backend
  if (typeof window !== 'undefined' && window.location?.protocol === 'https:') {
    const prodUrl = environment.apiUrl || 'https://radiology-backend-tbnu.onrender.com/api';
    console.log('[API URL] HTTPS detected, using production backend:', prodUrl);
    return prodUrl.replace(/\/+$/, '');
  }

  // 2. If loaded in a browser on a private LAN IP (testing on local Wi-Fi, e.g. 192.168.0.5:4200)
  if (typeof window !== 'undefined' && window.location?.hostname) {
    const host = window.location.hostname;
    const isPrivateLanIp = /^192\.168\.|^10\.|^172\.(1[6-9]|2[0-9]|3[0-1])\./.test(host);
    if (isPrivateLanIp) {
      const lanUrl = `http://${host}:5001/api`;
      console.log('[API URL] LAN IP detected, using local network backend:', lanUrl);
      return lanUrl;
    }
    if (host === 'localhost' || host === '127.0.0.1') {
      console.log('[API URL] Localhost detected, using local backend');
      return 'http://127.0.0.1:5001/api';
    }
  }

  // 3. In production environment (server-side rendering or production fallback)
  if (environment.production) {
    const prodUrl = environment.apiUrl || 'https://radiology-backend-tbnu.onrender.com/api';
    console.log('[API URL] Production environment, using:', prodUrl);
    return prodUrl.replace(/\/+$/, '');
  }

  // 4. Fallback to configured environment URL or IPv4 localhost
  if (environment.apiUrl) {
    const trimmed = environment.apiUrl.replace(/\/+$/, '');
    const resolved = trimmed.replace('localhost:5001', '127.0.0.1:5001');
    console.log('[API URL] Fallback to environment URL:', resolved);
    return resolved;
  }
  console.log('[API URL] Final fallback to 127.0.0.1');
  return 'http://127.0.0.1:5001/api';
}

/**
 * Resolves the patient portal base URL specifically for QR codes and deep links.
 *
 * 1. Production / HTTPS:
 *    Always returns the production Vercel frontend URL (https://radiology-management-system-delta.vercel.app).
 *
 * 2. Local LAN / Mobile Testing:
 *    A QR code is generated to be scanned by external mobile devices on the local Wi-Fi.
 *    It MUST NEVER contain 'localhost' or '127.0.0.1', because scanning 'localhost' on a phone
 *    directs the phone to its own loopback interface and results in ERR_CONNECTION_REFUSED.
 *    It resolves to the reachable LAN address (e.g. http://192.168.0.3:50516).
 */
export function resolvePatientPortalBaseUrl(): string {
  // 1. In production or when accessed over HTTPS, always return production patient portal domain
  if (environment.production || (typeof window !== 'undefined' && window.location?.protocol === 'https:')) {
    const prodUrl = (environment as any)?.patientPortalBaseUrl || 'https://radiology-management-system-delta.vercel.app';
    return prodUrl.replace(/\/+$/, '');
  }

  // 2. Check explicitly configured non-localhost environment URL
  const configured = (environment as any)?.patientPortalBaseUrl;
  if (configured && typeof configured === 'string') {
    const trimmed = configured.trim().replace(/\/+$/, '');
    if (!trimmed.includes('localhost') && !trimmed.includes('127.0.0.1')) {
      return trimmed;
    }
  }

  // 3. If receptionist operates on a LAN IP/hostname, use that host and port
  if (typeof window !== 'undefined' && window.location?.hostname) {
    const host = window.location.hostname;
    const isPrivateLanIp = /^192\.168\.|^10\.|^172\.(1[6-9]|2[0-9]|3[0-1])\./.test(host);
    if (isPrivateLanIp) {
      const port = window.location.port ? `:${window.location.port}` : '';
      return `${window.location.protocol}//${host}${port}`;
    }
  }

  // 4. Default reachable LAN fallback
  return `http://${TARGET_LAN_IP}:50516`;
}
