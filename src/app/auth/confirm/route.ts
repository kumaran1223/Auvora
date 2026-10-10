import { type NextRequest, NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';

export const dynamic = 'force-dynamic';

export async function GET(request: NextRequest) {
  const { searchParams } = new URL(request.url);
  const code = searchParams.get('code');
  const next = searchParams.get('next') ?? '/dashboard';

  // Prevent open redirects by ensuring the next URL is internal
  if (!next.startsWith('/') || next.startsWith('//')) {
    const errorUrl = request.nextUrl.clone();
    errorUrl.pathname = '/login';
    errorUrl.searchParams.set('error', 'Invalid redirect destination.');
    return NextResponse.redirect(errorUrl);
  }

  if (code) {
    const supabase = await createClient();

    const { error } = await supabase.auth.exchangeCodeForSession(code);

    if (!error) {
      // Successfully exchanged, redirect to the next path
      const redirectUrl = request.nextUrl.clone();
      redirectUrl.pathname = next;
      redirectUrl.searchParams.forEach((_, key) => redirectUrl.searchParams.delete(key));
      return NextResponse.redirect(redirectUrl);
    }
  }

  // Failed verification or missing code
  const errorUrl = request.nextUrl.clone();
  errorUrl.pathname = '/login';
  errorUrl.searchParams.forEach((_, key) => errorUrl.searchParams.delete(key));
  errorUrl.searchParams.set('error', 'Could not verify your email. The link may have expired or is invalid.');
  return NextResponse.redirect(errorUrl);
}
