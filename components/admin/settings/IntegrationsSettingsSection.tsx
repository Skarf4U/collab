import { InstagramConnectionPanel } from "@/components/admin/InstagramConnectionPanel";
import type { ConnectionStatus } from "@/lib/services/instagramConnectionService";

type IntegrationsSettingsSectionProps = {
  initialStatus: ConnectionStatus;
  notice?: { type: "connected" | "error"; message: string } | null;
};

export function IntegrationsSettingsSection({
  initialStatus,
  notice,
}: IntegrationsSettingsSectionProps) {
  return (
    <section>
      <div className="mb-3">
        <h2 className="text-sm font-semibold text-foreground">Integrations</h2>
        <p className="mt-0.5 text-sm text-muted-foreground">
          Connect external services for your brand.
        </p>
      </div>
      <InstagramConnectionPanel initialStatus={initialStatus} notice={notice} />
    </section>
  );
}
