export const environment = {
  production: false,
  apiUrl: 'http://127.0.0.1:5001/api',
  patientPortalBaseUrl: 'http://192.168.0.3:50516',
  supabaseUrl: (typeof window !== "undefined" && (window as any).__ENV__?.SUPABASE_URL) || "",
  supabaseKey: (typeof window !== "undefined" && (window as any).__ENV__?.SUPABASE_PUBLISHABLE_KEY) || "",
};
