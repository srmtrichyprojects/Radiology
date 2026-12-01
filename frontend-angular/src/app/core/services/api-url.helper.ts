import { environment } from '../../../environments/environment';

export const TARGET_LAN_IP = '192.168.0.3';

/**
 * Resolves the backend API URL based on environment configuration.
 * 
 * Production build uses environment.prod.ts with HTTPS backend.
 * Development build uses environment.ts with localhost backend.
 */
export function resolveApiUrl(): string {
  // Always use environment.apiUrl as the source of truth
  // Angular build system replaces environment.ts with environment.prod.ts in production builds
  return environment.apiUrl || 'http://localhost:5001/api';
}

/**
 * Resolves the patient portal base URL for QR codes.
 * 
 * Production build uses environment.prod.ts with HTTPS Vercel URL.
 * Development build uses environment.ts with LAN IP for mobile testing.
 */
export function resolvePatientPortalBaseUrl(): string {
  // Use environment.patientPortalBaseUrl from environment files
  const baseUrl = (environment as any)?.patientPortalBaseUrl || 'https://radiology-management-system-delta.vercel.app';
  return baseUrl.replace(/\/+$/, '');
}

