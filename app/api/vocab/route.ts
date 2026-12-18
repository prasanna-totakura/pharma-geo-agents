import { NextResponse } from 'next/server';
import { allTypes } from '@/lib/schema/vocab';

/** All Schema.org class names (for the generator's "Other Schema.org types" group). */
export async function GET() {
  return NextResponse.json({ types: allTypes() }, { headers: { 'cache-control': 'private, max-age=3600' } });
}
