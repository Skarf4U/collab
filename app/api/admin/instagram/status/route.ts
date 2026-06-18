import { jsonOk, requireBrandMember } from "@/lib/api";
import { getStatus } from "@/lib/services/instagramConnectionService";

export async function GET() {
  const admin = await requireBrandMember("team:read");
  if (admin instanceof Response) return admin;

  const status = await getStatus(admin.brandId);
  return jsonOk(status);
}
