import { environment } from '../../../environments/environment';

export const TARGET_LAN_IP = '192.168.0.5';

/**
 * Resolves the backend API URL dynamically based on current host or environment configuration.
 * - When loaded in a browser on a LAN address (e.g. 192.168.0.5), ensures requests target that LAN host on port 5001.
 * - When loaded on localhost / 127.0.0.1, routes to http://localhost:5001/api.
 * - Rejects loopback addresses when accessed from external mobile devices so requests connect to the PC backend.
 */
export function resolveApiUrl(): string {
  if (typeof window !== 'undefined' && window.location?.hostname) {
    const host = window.location.hostname;
    if (host && host !== 'localhost' && host !== '127.0.0.1' && !host.startsWith('127.')) {
      return `http://${host}:5001/api`;
    }
  }

  if (environment.apiUrl) {
    return environment.apiUrl.replace(/\/+$/, '');
  }
  return 'http://localhost:5001/api';
}

/**
 * Resolves the patient portal base URL specifically for QR codes and deep links.
 * CRITICAL: A QR code is generated to be scanned by external mobile devices on the local network.
 * It MUST NEVER contain 'localhost' or '127.0.0.1', because scanning 'localhost' on a phone
 * directs the phone to its own loopback interface and results in ERR_CONNECTION_REFUSED.
 * Even when the receptionist operates the desktop portal on http://localhost:4200 or 50516,
 * the generated QR code MUST resolve to the reachable LAN address: http://192.168.0.5:50516.
 */
export function resolvePatientPortalBaseUrl(): string {
  // 1. Check explicitly configured environment URL (must not be localhost/127.0.0.1)
  const configured = (environment as any)?.patientPortalBaseUrl;
  if (configured && typeof configured === 'string') {
    const trimmed = configured.trim().replace(/\/+$/, '');
    if (!trimmed.includes('localhost') && !trimmed.includes('127.0.0.1')) {
      return trimmed;
    }
  }

  // 2. If the receptionist is using an external LAN IP/hostname in their browser, use that
  if (typeof window !== 'undefined' && window.location?.hostname) {
    const host = window.location.hostname;
    if (host && host !== 'localhost' && host !== '127.0.0.1' && !host.startsWith('127.')) {
      const port = window.location.port ? `:${window.location.port}` : '';
      return `${window.location.protocol}//${host}${port}`;
    }
  }

  // 3. Fallback to explicitly configured reachable LAN base URL
  return `http://${TARGET_LAN_IP}:50516`;
}
