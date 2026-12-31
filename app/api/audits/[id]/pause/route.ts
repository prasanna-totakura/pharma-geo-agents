import { NextResponse } from 'next/server';
import { pauseAudit } from '@/lib/audit/run';

export async function POST(_: Request, { params }: { params: Promise<{ id: string }> }) {
  return NextResponse.json({ paused: await pauseAudit((await params).id) });
}
