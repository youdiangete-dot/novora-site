import { NextRequest, NextResponse } from 'next/server';
import { getStudioSketchJobForMember, serializeJobForClient } from '../../../../../lib/studio/sketch-jobs';
import { readStudioMember } from '../../../../../lib/studio/server-store';

export const runtime = 'nodejs';

const JOB_ID_PATTERN = /^JOB-[A-F0-9]{16}$/;

export async function GET(
  request: NextRequest,
  context: { params: Promise<{ jobId: string }> },
) {
  const member = await readStudioMember(request);
  if (!member) {
    return NextResponse.json(
      { error: 'Authentication required.', code: 'AUTH_REQUIRED' },
      { status: 401, headers: { 'Cache-Control': 'private, no-store' } },
    );
  }
  const { jobId } = await context.params;
  if (!JOB_ID_PATTERN.test(jobId)) {
    return NextResponse.json({ error: 'Invalid job ID.' }, { status: 400, headers: { 'Cache-Control': 'private, no-store' } });
  }
  const job = await getStudioSketchJobForMember(member, jobId);
  if (!job) {
    // Strict cross-account isolation: never reveal whether another member's job exists.
    return NextResponse.json({ error: 'Job not found.' }, { status: 404, headers: { 'Cache-Control': 'private, no-store' } });
  }
  return NextResponse.json(serializeJobForClient(job), {
    status: 200,
    headers: { 'Cache-Control': 'private, no-store' },
  });
}
