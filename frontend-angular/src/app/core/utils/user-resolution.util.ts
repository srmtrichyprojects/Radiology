import { SupabaseClient } from '@supabase/supabase-js';

let cachedStaffList: any[] | null = null;
let lastStaffFetch = 0;

export async function getActiveStaffList(supabase: SupabaseClient): Promise<any[]> {
  const now = Date.now();
  if (cachedStaffList && now - lastStaffFetch < 60000) {
    return cachedStaffList;
  }
  try {
    const { data, error } = await supabase.rpc('get_active_staff');
    if (!error && Array.isArray(data)) {
      cachedStaffList = data;
      lastStaffFetch = now;
      return cachedStaffList;
    }
  } catch (err) {
    console.error('Failed to fetch active staff list:', err);
  }
  return cachedStaffList || [];
}

export async function resolveDoctorDbId(supabase: SupabaseClient, userObj?: any): Promise<number | null> {
  let user = userObj;
  if (!user && typeof window !== 'undefined') {
    try {
      const raw = localStorage.getItem('loggedInUser');
      user = raw ? JSON.parse(raw) : null;
    } catch (e) {
      user = null;
    }
  }

  if (!user) return null;

  if (user.id && typeof user.id === 'number' && !isNaN(user.id)) {
    return user.id;
  }
  if (user.id && !isNaN(Number(user.id))) {
    return Number(user.id);
  }

  const staffList = await getActiveStaffList(supabase);

  if (user.employee_id) {
    const match = staffList.find(
      (u) => u.employee_id && String(u.employee_id).toLowerCase() === String(user.employee_id).toLowerCase()
    );
    if (match) return match.id;
  }

  if (user.email) {
    const match = staffList.find(
      (u) => u.email && u.email.toLowerCase() === user.email.toLowerCase()
    );
    if (match) return match.id;
  }

  const nameToMatch = (user.name || user.doctorName || '').trim().toLowerCase();
  if (nameToMatch) {
    const cleanName = (n: string) => (n || '').toLowerCase().replace(/[^a-z0-9]/g, '');
    const targetClean = cleanName(nameToMatch);
    const match = staffList.find((u) => cleanName(u.name) === targetClean);
    if (match) return match.id;
  }

  const docIdStr = String(user.doctorId || user.userId || '');
  const numMatch = docIdStr.match(/\d+/);
  if (numMatch) {
    const num = parseInt(numMatch[0], 10);
    const match = staffList.find((u) => Number(u.id) === num);
    if (match) return match.id;
    return num;
  }

  return null;
}
