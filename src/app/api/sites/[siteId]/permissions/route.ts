import { NextRequest, NextResponse } from 'next/server';
import { withSitePermission, serializePermissions } from '@/lib/permissions';

export async function GET(
  request: NextRequest,
  { params }: { params: { siteId: string } }
) {
  const { siteId } = params;
  const permissionResult = await withSitePermission(siteId);

  if (!permissionResult.success) {
    return permissionResult.response!;
  }

  return NextResponse.json({
    permissions: serializePermissions(permissionResult.access!),
  });
}