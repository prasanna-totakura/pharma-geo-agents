import { NextResponse } from 'next/server';
import { runBatch } from '@/lib/audit/run';

export const maxDuration = 60;

/** Process the next batch (≤3 URLs or ~40 s). The client calls this repeatedly until finished. */
export async function POST(_: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    return NextResponse.json(await runBatch((await params).id));
  } catch (e) {
    return NextResponse.json({ error: e instanceof Error ? e.message : 'Batch failed.' }, { status: 500 });
  }
}
