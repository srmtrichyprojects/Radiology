// Local development configuration
// For testing on the same machine, use localhost
// For mobile/LAN testing, update LAN_IP to match your computer's actual Wi-Fi IPv4 address (from ipconfig)
const LAN_IP = '172.31.99.203';
const USE_LOCALHOST = true; // Set to false for mobile/LAN testing

export const environment = {
  production: false,
  // Backend API (port 5001) - defaults to localhost for same-machine testing
  apiUrl: USE_LOCALHOST ? 'http://localhost:5001/api' : `http://${LAN_IP}:5001/api`,
  // Patient portal Angular app (port 4200)
  patientPortalBaseUrl: USE_LOCALHOST ? 'http://localhost:4200' : `http://${LAN_IP}:4200`,
  supabaseUrl: (typeof window !== "undefined" && (window as any).__ENV__?.SUPABASE_URL) || "",
  supabaseKey: (typeof window !== "undefined" && (window as any).__ENV__?.SUPABASE_PUBLISHABLE_KEY) || "",
};
