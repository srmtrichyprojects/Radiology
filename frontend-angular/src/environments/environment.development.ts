// Local development configuration for mobile testing
// Update LAN_IP to match your computer's actual Wi-Fi IPv4 address (from ipconfig)
// Current value: 172.31.99.203
const LAN_IP = '172.31.99.203';

export const environment = {
  production: false,
  // Backend API (port 5001)
  apiUrl: `http://${LAN_IP}:5001/api`,
  // Patient portal Angular app (port 4200)
  patientPortalBaseUrl: `http://${LAN_IP}:4200`,
  supabaseUrl: (typeof window !== "undefined" && (window as any).__ENV__?.SUPABASE_URL) || "",
  supabaseKey: (typeof window !== "undefined" && (window as any).__ENV__?.SUPABASE_PUBLISHABLE_KEY) || "",
};
