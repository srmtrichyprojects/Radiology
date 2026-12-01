export const environment = {
  production: false,
  apiUrl: 'http://localhost:5001/api',
  patientPortalBaseUrl: 'http://192.168.0.3:50516',
  supabaseUrl: (typeof window !== "undefined" && (window as any).__ENV__?.SUPABASE_URL) || "",
  supabaseKey: (typeof window !== "undefined" && (window as any).__ENV__?.SUPABASE_PUBLISHABLE_KEY) || "",
};
