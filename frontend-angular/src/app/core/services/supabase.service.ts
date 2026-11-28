import { Injectable } from "@angular/core";
import { createClient, SupabaseClient } from "@supabase/supabase-js";
import { environment } from "../../../environments/environment";

export function isSupabaseConfigured(): boolean {
  return (
    !!environment.supabaseUrl &&
    typeof environment.supabaseUrl === 'string' &&
    environment.supabaseUrl.trim().length > 0 &&
    !environment.supabaseUrl.includes('placeholder') &&
    !!environment.supabaseKey &&
    typeof environment.supabaseKey === 'string' &&
    environment.supabaseKey.trim().length > 0 &&
    !environment.supabaseKey.includes('placeholder')
  );
}

@Injectable({
  providedIn: "root"
})
export class SupabaseService {
  public client: SupabaseClient;

  constructor() {
    if (isSupabaseConfigured()) {
      this.client = createClient(environment.supabaseUrl, environment.supabaseKey);
    } else {
      // Safe offline client preventing any DNS/network calls to placeholder domains
      this.client = createClient("https://offline-demo.local", "offline-demo-key", {
        auth: {
          autoRefreshToken: false,
          persistSession: false,
          detectSessionInUrl: false,
        },
        global: {
          fetch: async () => {
            return new Response(JSON.stringify({ error: 'Supabase is not configured' }), {
              status: 503,
              headers: { 'Content-Type': 'application/json' },
            });
          },
        },
      });
    }
  }
}
