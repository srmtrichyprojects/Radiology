import { Injectable, inject } from '@angular/core';
import { Router } from '@angular/router';
import { BehaviorSubject, Observable } from 'rxjs';
import { SupabaseService } from './supabase.service';
import { User } from '../models';
import { isLoginableRole, getLandingPage } from '../config/role.config';
import usersRaw from '../../../assets/data/users.json';
import { environment } from '../../../environments/environment';
import { resolveApiUrl } from './api-url.helper';

@Injectable({
  providedIn: 'root',
})
export class AuthService {
  private supabase = inject(SupabaseService).client;
  private router = inject(Router);

  private usersData: User[] = usersRaw as unknown as User[];
  private loggedInUserSubject = new BehaviorSubject<User | null>(this.getInitialSession());
  public loggedInUser$: Observable<User | null> = this.loggedInUserSubject.asObservable();
  public currentUser$: Observable<User | null> = this.loggedInUserSubject.asObservable();

  constructor() {
    this.initSupabaseAuthListener();
  }

  private getInitialSession(): User | null {
    if (typeof window === 'undefined') return null;
    try {
      const raw = localStorage.getItem('loggedInUser');
      return raw ? JSON.parse(raw) : null;
    } catch (e) {
      console.error('Failed to parse loggedInUser from localStorage:', e);
      return null;
    }
  }

  public get currentUser(): User | null {
    return this.loggedInUserSubject.value;
  }

  public isAuthenticated(): boolean {
    return !!this.currentUser;
  }

  public isSupabaseConfigured(): boolean {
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

  public async login(emailInput: string, passwordInput: string): Promise<{ success: boolean; message?: string }> {
    const trimmedEmail = (emailInput || '').trim().toLowerCase();

    // 1. Authenticate with ASP.NET Core Backend API First
    const apiUrl = resolveApiUrl();
    if (apiUrl) {
      try {
        const response = await fetch(`${apiUrl}/auth/login`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ email: trimmedEmail, password: passwordInput }),
        });
        const res = await response.json();
        if (response.ok && res.success && res.data) {
          const apiData = res.data;
          if (typeof window !== 'undefined') {
            localStorage.setItem('authToken', apiData.token);
            if (apiData.refreshToken) {
              localStorage.setItem('refreshToken', apiData.refreshToken);
            }
          }
          const userSession: User = {
            userId: apiData.user.doctorId || apiData.user.employee_id || `USR${String(apiData.user.id).padStart(3, '0')}`,
            id: apiData.user.id,
            employee_id: apiData.user.employee_id || null,
            name: apiData.user.name,
            email: apiData.user.email,
            assignedRoom: apiData.user.assignedRoom || null,
            role: apiData.user.role,
            loginLogId: apiData.user.loginLogId || null,
            authProvider: 'api',
            ...(apiData.user.doctorId && { doctorId: apiData.user.doctorId }),
            ...(apiData.user.doctorName && { doctorName: apiData.user.doctorName }),
          };
          this.setSession(userSession);
          return { success: true };
        } else if (response.status === 400 || response.status === 401) {
          return { success: false, message: res.message || 'Invalid Email or Password' };
        }
      } catch (apiErr) {
        console.warn('Backend API login unavailable, falling back to local auth:', apiErr);
      }
    }

    // Check if target is an Admin account
    const adminUserMatch = this.usersData.find(
      (u) => u.email && u.email.toLowerCase() === trimmedEmail && (u.role === 'Admin' || u.role === 'Administrator')
    );
    const isAdminAttempt = Boolean(adminUserMatch) || trimmedEmail === 'clgworkspace22@gmail.com' || trimmedEmail === 'admin.demo@radiology-srm.com';

    if (isAdminAttempt) {
      sessionStorage.setItem('admin_login_in_progress', 'true');
      try {
        // 1. DEVELOPMENT MODE - ADMIN DEMO LOGIN (BEFORE any Supabase request)
        if (!environment.production) {
          const adminRecord =
            adminUserMatch || this.usersData.find((u) => u.email?.toLowerCase() === 'clgworkspace22@gmail.com');
          const expectedPassword = adminRecord ? adminRecord.password : '123456';

          if (passwordInput === expectedPassword) {
            if (adminRecord && adminRecord.status && adminRecord.status !== 'active') {
              return { success: false, message: 'Your account is disabled. Contact admin.' };
            }

            const userSession: User = {
              userId: adminRecord?.employee_id || 'EMP-038',
              id: adminRecord?.id || 38,
              employee_id: adminRecord?.employee_id || 'EMP-038',
              name: adminRecord?.name || 'System Admin',
              email: adminRecord?.email || 'clgworkspace22@gmail.com',
              assignedRoom: null,
              role: 'Admin',
              loginLogId: null,
              authProvider: 'mock',
            };

            this.setSession(userSession);
            return { success: true };
          } else {
            return { success: false, message: 'Invalid Email or Password' };
          }
        }

        // 2. PRODUCTION MODE - ADMIN AUTHENTICATION (via Supabase)
        if (environment.production) {
          if (!this.isSupabaseConfigured()) {
            return {
              success: false,
              message: 'Supabase authentication is unconfigured in production. Please supply valid SUPABASE_URL and SUPABASE_PUBLISHABLE_KEY.',
            };
          }

          const { data: authData, error: authErr } = await this.supabase.auth.signInWithPassword({
            email: emailInput.trim(),
            password: passwordInput,
          });

          if (authErr) {
            return { success: false, message: authErr.message || 'Invalid Email or Password' };
          }

          if (!authData?.user) {
            return { success: false, message: 'Authentication failed. Please try again.' };
          }

          // Resolve Admin user profile
          let dbUser: any = null;
          try {
            const { data: resolveData, error: resolveErr } = await this.supabase.rpc('resolve_admin_user', {
              p_auth_user_id: authData.user.id,
              p_email: authData.user.email,
            });
            if (!resolveErr && resolveData) {
              dbUser = resolveData;
            }
          } catch (rErr) {
            console.error('RPC resolve_admin_user failed:', rErr);
          }

          if (!dbUser) {
            try {
              const { data: directUser, error: directErr } = await this.supabase
                .from('users')
                .select('*')
                .ilike('email', authData.user.email || '')
                .single();
              if (!directErr && directUser) {
                dbUser = directUser;
              }
            } catch (dErr) {
              console.error('Direct public.users query failed:', dErr);
            }
          }

          if (!dbUser && adminUserMatch) {
            dbUser = {
              id: adminUserMatch.id,
              employee_id: adminUserMatch.employee_id,
              name: adminUserMatch.name,
              email: authData.user.email,
              role: adminUserMatch.role,
              active: adminUserMatch.status === 'active',
            };
          }

          if (!dbUser) {
            return { success: false, message: 'Admin user profile not found in system database.' };
          }

          if (!dbUser.active) {
            return { success: false, message: 'Your account is disabled. Contact admin.' };
          }

          if (dbUser.role !== 'Admin' && dbUser.role !== 'Administrator') {
            return { success: false, message: 'Access denied. User does not have Admin privileges.' };
          }

          let loginLogId: any = null;
          try {
            const { data: logRes, error: logErr } = await this.supabase.rpc('record_staff_login', {
              p_user_id: dbUser.id,
            });
            if (!logErr && logRes?.id) {
              loginLogId = logRes.id;
              sessionStorage.setItem('last_admin_login_time', String(Date.now()));
            }
          } catch (lErr) {
            console.error('Failed to record staff login for Admin:', lErr);
          }

          const userSession: User = {
            userId: dbUser.employee_id || `USR${String(dbUser.id).padStart(3, '0')}`,
            id: dbUser.id,
            employee_id: dbUser.employee_id || null,
            name: dbUser.name,
            email: dbUser.email,
            assignedRoom: null,
            role: 'Admin',
            loginLogId: loginLogId,
            authProvider: 'supabase',
          };

          this.setSession(userSession);
          return { success: true };
        }

        return { success: false, message: 'Invalid Email or Password' };
      } catch (err: any) {
        console.error('Admin login error:', err);
        return { success: false, message: err.message || 'An unexpected error occurred during login.' };
      } finally {
        sessionStorage.removeItem('admin_login_in_progress');
      }
    }

    // Mock Login for Radiologist, HOD, Receptionist
    const matchedUser = this.usersData.find(
      (user) => user.email && user.email.toLowerCase() === trimmedEmail && user.password === passwordInput
    );

    if (!matchedUser) {
      return { success: false, message: 'Invalid Email or Password' };
    }

    if (matchedUser.status !== 'active') {
      return { success: false, message: 'Your account is disabled. Contact admin.' };
    }

    if (!isLoginableRole(matchedUser.role)) {
      return { success: false, message: `Role "${matchedUser.role}" is not implemented yet. Please contact your administrator.` };
    }

    let loginLogId: any = null;
    if (this.isSupabaseConfigured()) {
      try {
        const { data: logRes, error: logErr } = await this.supabase.rpc('record_staff_login', {
          p_user_id: matchedUser.id,
        });
        if (!logErr && logRes?.id) {
          loginLogId = logRes.id;
        }
      } catch (lErr) {
        console.warn('Failed to record staff login for mock user:', lErr);
      }
    }

    const userSession: User = {
      userId: matchedUser.doctorId || `USR${String(matchedUser.id).padStart(3, '0')}`,
      id: matchedUser.id,
      employee_id: matchedUser.employee_id || null,
      name: matchedUser.doctorName || matchedUser.name,
      email: matchedUser.email,
      assignedRoom: matchedUser.assignedRoom || null,
      role: matchedUser.role,
      loginLogId: loginLogId,
      authProvider: 'mock',
      ...(matchedUser.doctorId && { doctorId: matchedUser.doctorId }),
      ...(matchedUser.doctorName && { doctorName: matchedUser.doctorName }),
    };

    this.setSession(userSession);
    return { success: true };
  }

  public setSession(user: User): void {
    localStorage.setItem('loggedInUser', JSON.stringify(user));
    this.loggedInUserSubject.next(user);
  }

  public async logout(): Promise<void> {
    const currentUser = this.currentUser;
    const loginLogId = currentUser?.loginLogId;
    const userId = currentUser?.id;
    const isAdmin = currentUser?.role === 'Admin' || currentUser?.authProvider === 'supabase';

    if (loginLogId && userId && this.isSupabaseConfigured()) {
      try {
        await this.supabase.rpc('record_staff_logout', {
          p_login_id: loginLogId,
          p_user_id: userId,
        });
      } catch (err) {
        console.error('Failed to record staff logout:', err);
      }
    }

    if (typeof window !== 'undefined') {
      const token = localStorage.getItem('authToken');
      const apiUrl = resolveApiUrl();
      if (token && apiUrl) {
        try {
          await fetch(`${apiUrl}/auth/logout`, {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              'Authorization': `Bearer ${token}`,
            },
          });
        } catch (e) {
          console.warn('Backend logout call skipped:', e);
        }
      }
      localStorage.removeItem('authToken');
      localStorage.removeItem('refreshToken');
    }

    sessionStorage.removeItem('admin_login_in_progress');
    sessionStorage.removeItem('last_admin_login_time');
    localStorage.removeItem('loggedInUser');
    this.loggedInUserSubject.next(null);

    if (isAdmin && this.isSupabaseConfigured()) {
      try {
        await this.supabase.auth.signOut();
      } catch (err) {
        console.error('Error signing out Supabase auth:', err);
      }
    }

    this.router.navigate(['/login']);
  }

  public async resetPasswordForEmail(email: string): Promise<{ success: boolean; message?: string }> {
    const trimmed = email.trim().toLowerCase();
    const isAdminEmail = trimmed === 'clgworkspace22@gmail.com' || trimmed === 'admin.demo@radiology-srm.com';
    if (!isAdminEmail) {
      return {
        success: false,
        message: 'Password reset via email is currently enabled only for Administrator accounts. For other staff roles, please contact your administrator.',
      };
    }

    if (!this.isSupabaseConfigured()) {
      return {
        success: false,
        message: 'Supabase authentication is unconfigured. Password reset via email is unavailable in development without Supabase configuration.',
      };
    }

    try {
      const { error } = await this.supabase.auth.resetPasswordForEmail(email.trim(), {
        redirectTo: window.location.origin,
      });
      if (error) {
        return { success: false, message: error.message || 'Failed to send password reset email.' };
      }
      return {
        success: true,
        message: 'A password reset link has been sent to your email. Please check your inbox and click the link to reset your password.',
      };
    } catch (err: any) {
      return { success: false, message: err.message || 'An unexpected error occurred.' };
    }
  }

  public async updatePassword(password: string): Promise<{ success: boolean; message?: string }> {
    if (!this.isSupabaseConfigured()) {
      return { success: false, message: 'Supabase authentication is unconfigured.' };
    }
    try {
      const { error } = await this.supabase.auth.updateUser({ password });
      if (error) {
        return { success: false, message: error.message || 'Failed to update password.' };
      }
      try {
        await this.supabase.auth.signOut();
      } catch (e) {}
      return { success: true };
    } catch (err: any) {
      return { success: false, message: err.message || 'An unexpected error occurred.' };
    }
  }

  private initSupabaseAuthListener(): void {
    if (typeof window === 'undefined') return;
    if (!this.isSupabaseConfigured()) return;

    this.supabase.auth.onAuthStateChange(async (event, session) => {
      if (event === 'PASSWORD_RECOVERY') {
        this.router.navigate(['/reset-password']);
        return;
      }

      if (event === 'SIGNED_IN' && session?.user) {
        const userEmail = session.user.email?.toLowerCase();
        if (userEmail === 'clgworkspace22@gmail.com' || userEmail === 'admin.demo@radiology-srm.com') {
          if (sessionStorage.getItem('admin_login_in_progress') === 'true') {
            return;
          }

          const currentStored = this.currentUser;
          if (currentStored && (currentStored.role === 'Admin' || currentStored.role === 'Administrator') && currentStored.loginLogId) {
            return;
          }

          const isDemoAdmin = userEmail === 'admin.demo@radiology-srm.com';
          const adminSession: User = {
            userId: isDemoAdmin ? 'EMP-039' : 'EMP-038',
            id: isDemoAdmin ? 39 : 38,
            name: isDemoAdmin ? 'Demo Admin' : 'System Admin',
            email: session.user.email || userEmail,
            role: 'Admin',
            authProvider: 'supabase',
          };
          this.setSession(adminSession);
        }
      }

      if (event === 'SIGNED_OUT') {
        const stored = this.currentUser;
        if (stored?.authProvider === 'supabase' || stored?.role === 'Admin') {
          this.setSession(null as any);
          this.router.navigate(['/login']);
        }
      }
    });
  }
}
