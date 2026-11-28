
export const environment = {
  production: true,
  apiUrl: 'https://radiology-backend-tbnu.onrender.com/api',
  patientPortalBaseUrl: 'https://radiology-management-system-delta.vercel.app',
  supabaseUrl: (typeof window !== "undefined" && (window as any).__ENV__?.SUPABASE_URL) || "",
  supabaseKey: (typeof window !== "undefined" && (window as any).__ENV__?.SUPABASE_PUBLISHABLE_KEY) || "",
};
