import { redirect } from "next/navigation";

export default async function InstagramSettingsRedirect({
  searchParams,
}: {
  searchParams: Promise<{ connected?: string; error?: string }>;
}) {
  const { connected, error } = await searchParams;
  const params = new URLSearchParams();
  if (connected) params.set("connected", connected);
  if (error) params.set("error", error);
  const query = params.toString();
  redirect(query ? `/admin/settings?${query}` : "/admin/settings");
}
