import { createClient } from '@supabase/supabase-js';

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL as string;
const supabasePublishableKey = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY as string;

export const supabase = createClient(supabaseUrl, supabasePublishableKey);

export function buildStudentAuthEmail(studentCode: string): string {
  return `${studentCode.trim().toLowerCase()}@hs.english4.app`;
}

export function buildStudentAuthPassword(classCode: string, pin: string): string {
  return `PIN-${classCode.trim().toUpperCase()}-${pin.trim()}`;
}

export async function invokeSchoolPortal<T = unknown>(
  payload: Record<string, unknown>,
  accessToken?: string
): Promise<T> {
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    apikey: supabasePublishableKey,
  };
  if (accessToken) {
    headers['Authorization'] = `Bearer ${accessToken}`;
  }

  const res = await fetch(`${supabaseUrl}/functions/v1/school-portal`, {
    method: 'POST',
    headers,
    body: JSON.stringify(payload),
  });

  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data?.error || 'Có lỗi kết nối máy chủ. Vui lòng thử lại!');
  }
  return data as T;
}
