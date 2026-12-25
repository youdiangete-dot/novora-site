import { NextRequest, NextResponse } from 'next/server';
import { listMemberStudioSketches, readStudioMember } from '../../../lib/studio/server-store';
import { maskEmailAddress } from '../../../lib/studio/sketch-backup-email';

export const runtime = 'nodejs';

export async function GET(request: NextRequest) {
  const member = await readStudioMember(request);
  if (!member) {
    return NextResponse.json(
      { error: 'Authentication required.' },
      { status: 401, headers: { 'Cache-Control': 'private, no-store' } },
    );
  }

  const sketches = await listMemberStudioSketches(member.id, 24);
  return NextResponse.json(
    {
      memberEmail: maskEmailAddress(member.email),
      sketches: sketches.map((s) => ({
        sketchId: s.sketchId,
        rootSketchId: s.rootSketchId,
        assetId: s.assetId,
        assetUrl: `/api/studio-assets/${s.assetId}`,
        downloadUrl: `/api/studio-assets/${s.assetId}?download=1`,
        title: s.title,
        locale: s.locale,
        createdAt: s.createdAt,
        isFreeRefinement: s.isFreeRefinement,
        refinementsTotal: s.freeRefinementsTotal,
        refinementsUsed: s.freeRefinementsUsed,
        refinementsRemaining: Math.max(0, s.freeRefinementsTotal - s.freeRefinementsUsed),
        storySummary: typeof s.brief?.storySummary === 'string' ? s.brief.storySummary : null,
        detailNotes: s.detailNotes,
      })),
    },
    { status: 200, headers: { 'Cache-Control': 'private, no-store' } },
  );
}
