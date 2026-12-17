import crypto from 'node:crypto';
import { cookies } from 'next/headers';
import { NextResponse } from 'next/server';
import { getAdminSupabase } from '@/lib/supabase';

const COOKIE_NAME = 'feedback_admin_session';

function getAdminPassword(): string | null {
  const pwd = process.env.FEEDBACK_ADMIN_PASSWORD?.trim();
  return pwd && pwd.length > 0 ? pwd : null;
}

function deriveSessionToken(password: string): string {
  return crypto
    .createHmac('sha256', password)
    .update('my-jamaica-news-feed:feedback-results:v1')
    .digest('hex');
}

function safeEqual(a: string, b: string): boolean {
  const bufA = Buffer.from(a, 'utf8');
  const bufB = Buffer.from(b, 'utf8');
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

async function fetchFeedbackRows() {
  const db = getAdminSupabase();
  if (!db) {
    return { error: 'SUPABASE_SERVICE_ROLE_KEY is not configured on the server.', status: 503 as const };
  }

  const { data, error } = await db
    .from('beta_feedback')
    .select('*')
    .order('created_at', { ascending: false });

  if (error) {
    return { error: error.message, status: 500 as const };
  }

  return { responses: data ?? [], status: 200 as const };
}

export async function GET() {
  const adminPassword = getAdminPassword();
  if (!adminPassword) {
    return NextResponse.json(
      { error: 'FEEDBACK_ADMIN_PASSWORD is not configured on the server.' },
      { status: 503 },
    );
  }

  const cookieStore = await cookies();
  const token = cookieStore.get(COOKIE_NAME)?.value ?? '';
  const expected = deriveSessionToken(adminPassword);

  if (!token || !safeEqual(token, expected)) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const result = await fetchFeedbackRows();
  if ('error' in result) {
    return NextResponse.json({ error: result.error }, { status: result.status });
  }

  return NextResponse.json({ ok: true, responses: result.responses });
}

export async function POST(request: Request) {
  const adminPassword = getAdminPassword();
  if (!adminPassword) {
    return NextResponse.json(
      { error: 'FEEDBACK_ADMIN_PASSWORD is not configured on the server.' },
      { status: 503 },
    );
  }

  let body: { password?: string };
  try {
    body = (await request.json()) as { password?: string };
  } catch {
    return NextResponse.json({ error: 'Invalid JSON' }, { status: 400 });
  }

  const submitted = typeof body.password === 'string' ? body.password : '';
  if (!submitted || !safeEqual(submitted, adminPassword)) {
    return NextResponse.json({ error: 'Incorrect password.' }, { status: 401 });
  }

  const result = await fetchFeedbackRows();
  if ('error' in result) {
    return NextResponse.json({ error: result.error }, { status: result.status });
  }

  const res = NextResponse.json({ ok: true, responses: result.responses });
  res.cookies.set(COOKIE_NAME, deriveSessionToken(adminPassword), {
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
    path: '/',
    maxAge: 60 * 60 * 24, // 24 hours
  });
  return res;
}

export async function DELETE() {
  const res = NextResponse.json({ ok: true });
  res.cookies.set(COOKIE_NAME, '', {
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
    path: '/',
    maxAge: 0,
  });
  return res;
}
