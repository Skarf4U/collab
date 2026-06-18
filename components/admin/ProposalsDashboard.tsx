"use client";

import { useCallback, useEffect, useState } from "react";
import { Label, ListBox, SearchField, Select, Tabs } from "@heroui/react";
import { getLocalTimeZone, type DateValue } from "@internationalized/date";
import { Button } from "@/components/ui/Button";
import { DatePickerField } from "@/components/ui/DatePickerField";
import { ProposalTable } from "./ProposalTable";
import { ProposalDetailDrawer } from "./ProposalDetailDrawer";
import type {
  AdminCampaign,
  AdminProposal,
  BrandRole,
  MatchTier,
  TeamMemberSummary,
  WorkflowStatus,
} from "@/lib/adminTypes";
import type { PlanEntitlements } from "@/lib/marketing/plans";

const TIER_TABS: { value: MatchTier; label: string }[] = [
  { value: "GREEN", label: "Green" },
  { value: "YELLOW", label: "Yellow" },
  { value: "ARCHIVED", label: "Archived" },
];

const STATUS_FILTERS: { value: WorkflowStatus | "ALL"; label: string }[] = [
  { value: "ALL", label: "All" },
  { value: "NEW", label: "New" },
  { value: "CONTACTED", label: "Contacted" },
  { value: "APPROVED", label: "Approved" },
  { value: "REJECTED", label: "Rejected" },
];

export function ProposalsDashboard({
  campaigns,
  currentMember,
  entitlements,
  teamMembers,
}: {
  campaigns: AdminCampaign[];
  currentMember: { id: string; role: BrandRole };
  entitlements: PlanEntitlements | null;
  teamMembers: TeamMemberSummary[];
}) {
  const [tier, setTier] = useState<MatchTier>("GREEN");
  const [status, setStatus] = useState<WorkflowStatus | "ALL">("ALL");
  const [campaignId, setCampaignId] = useState<string>("");
  const [assignedTo, setAssignedTo] = useState<string>("");
  const [query, setQuery] = useState("");
  const [debouncedQuery, setDebouncedQuery] = useState("");
  const [from, setFrom] = useState<DateValue | null>(null);
  const [to, setTo] = useState<DateValue | null>(null);

  const [proposals, setProposals] = useState<AdminProposal[]>([]);
  const [loading, setLoading] = useState(true);
  const [selected, setSelected] = useState<AdminProposal | null>(null);
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [bulkBusy, setBulkBusy] = useState<string | null>(null);
  const [bulkError, setBulkError] = useState<string | null>(null);

  useEffect(() => {
    const timer = window.setTimeout(() => setDebouncedQuery(query), 300);
    return () => window.clearTimeout(timer);
  }, [query]);

  const buildParams = useCallback(() => {
    const params = new URLSearchParams();
    params.set("matchTier", tier);
    if (status !== "ALL") params.set("workflowStatus", status);
    if (campaignId) params.set("campaignId", campaignId);
    if (assignedTo) params.set("assignedTo", assignedTo);
    if (debouncedQuery) params.set("q", debouncedQuery);
    if (from) params.set("from", from.toDate(getLocalTimeZone()).toISOString());
    if (to) params.set("to", to.toDate(getLocalTimeZone()).toISOString());
    return params;
  }, [tier, status, campaignId, assignedTo, debouncedQuery, from, to]);

  // Fetch whenever filters change. All state updates happen inside async
  // promise callbacks (never synchronously in the effect body) so we keep
  // stale data visible during refetch instead of flashing a skeleton.
  useEffect(() => {
    const controller = new AbortController();
    fetch(`/api/admin/proposals?${buildParams().toString()}`, {
      signal: controller.signal,
    })
      .then((res) => res.json().then((data) => ({ ok: res.ok, data })))
      .then(({ ok, data }) => {
        if (ok) setProposals(data.proposals ?? []);
        setLoading(false);
      })
      .catch((err: Error) => {
        if (err.name !== "AbortError") setLoading(false);
      });
    return () => controller.abort();
  }, [buildParams]);

  const handleUpdated = (updated: AdminProposal) => {
    setProposals((prev) =>
      prev.map((p) => (p.id === updated.id ? { ...p, ...updated } : p)),
    );
    setSelected((prev) =>
      prev && prev.id === updated.id ? { ...prev, ...updated } : prev,
    );
  };

  const selectedCount = selectedIds.size;
  const canBulk =
    Boolean(entitlements?.bulkActions) &&
    (currentMember.role === "OWNER" || currentMember.role === "MEMBER");

  const toggleSelected = (proposalId: string) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(proposalId)) next.delete(proposalId);
      else next.add(proposalId);
      return next;
    });
  };

  const toggleAllSelected = () => {
    setSelectedIds((prev) => {
      if (prev.size === proposals.length) return new Set();
      return new Set(proposals.map((proposal) => proposal.id));
    });
  };

  const runBulkAction = async (action: "approve" | "reject") => {
    if (selectedIds.size === 0) return;
    if (
      !window.confirm(
        `${action === "approve" ? "Approve" : "Reject"} ${selectedIds.size} proposals?`,
      )
    ) {
      return;
    }
    setBulkBusy(action);
    setBulkError(null);
    const res = await fetch("/api/admin/proposals/bulk", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action, proposalIds: [...selectedIds] }),
    });
    const data = await res.json();
    setBulkBusy(null);
    if (!res.ok) {
      setBulkError(data.error ?? "Bulk action failed.");
      return;
    }
    const byId = new Map<string, AdminProposal>(
      (data.proposals ?? []).map((proposal: AdminProposal) => [
        proposal.id,
        proposal,
      ]),
    );
    setProposals((prev) =>
      prev.map((proposal) => byId.get(proposal.id) ?? proposal),
    );
    setSelectedIds(new Set());
  };

  const exportSelected = async () => {
    if (selectedIds.size === 0) return;
    setBulkBusy("export");
    setBulkError(null);
    const res = await fetch("/api/admin/proposals/bulk/export", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ proposalIds: [...selectedIds] }),
    });
    setBulkBusy(null);
    if (!res.ok) {
      const data = await res.json().catch(() => ({}));
      setBulkError(data.error ?? "Export failed.");
      return;
    }
    const blob = await res.blob();
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `proposals-selected-${new Date()
      .toISOString()
      .slice(0, 10)}.csv`;
    link.click();
    URL.revokeObjectURL(url);
  };

  const exportCsv = () => {
    window.location.href = `/api/admin/proposals/export?${buildParams().toString()}`;
  };

  return (
    <div>
      <div className="mb-6 flex items-center justify-between">
        <div>
          <h1 className="text-xl font-semibold tracking-tight text-foreground">
            Proposals
          </h1>
          <p className="text-sm text-muted-foreground">
            {loading ? "Loading…" : `${proposals.length} in view`}
          </p>
        </div>
        <Button variant="secondary" size="sm" onClick={exportCsv}>
          Export CSV
        </Button>
      </div>

      <div className="mb-4 rounded-xl border border-border bg-surface p-3">
        {entitlements?.bulkActions ? (
          <div className="flex flex-wrap items-center gap-2">
            <span className="mr-auto text-sm text-muted-foreground">
              {selectedCount} selected
            </span>
            <Button
              size="sm"
              disabled={!canBulk || selectedCount === 0 || bulkBusy !== null}
              onClick={() => runBulkAction("approve")}
            >
              {bulkBusy === "approve" ? "Approving…" : "Approve selected"}
            </Button>
            <Button
              size="sm"
              variant="danger"
              disabled={!canBulk || selectedCount === 0 || bulkBusy !== null}
              onClick={() => runBulkAction("reject")}
            >
              {bulkBusy === "reject" ? "Rejecting…" : "Reject selected"}
            </Button>
            <Button
              size="sm"
              variant="secondary"
              disabled={!canBulk || selectedCount === 0 || bulkBusy !== null}
              onClick={exportSelected}
            >
              {bulkBusy === "export" ? "Exporting…" : "Export selected"}
            </Button>
            <Button
              size="sm"
              variant="ghost"
              disabled={selectedCount === 0}
              onClick={() => setSelectedIds(new Set())}
            >
              Clear
            </Button>
          </div>
        ) : (
          <p className="text-sm text-muted-foreground">
            Bulk approve, reject, and selected export are available on Team.
          </p>
        )}
        {bulkError ? (
          <p className="mt-2 text-sm text-danger" role="alert">
            {bulkError}
          </p>
        ) : null}
      </div>

      <Tabs
        className="mb-4 md:max-w-xs"
        variant="primary"
        selectedKey={tier}
        onSelectionChange={(key) => setTier(key as MatchTier)}
      >
        <Tabs.ListContainer>
          <Tabs.List aria-label="Match tier">
            {TIER_TABS.map((tab) => (
              <Tabs.Tab key={tab.value} id={tab.value}>
                {tab.label}
                <Tabs.Indicator />
              </Tabs.Tab>
            ))}
          </Tabs.List>
        </Tabs.ListContainer>
      </Tabs>

      <div className="mb-4 flex flex-wrap items-end gap-3">
        <SearchField
          aria-label="Search proposals"
          className="min-w-[180px] flex-1"
          value={query}
          onChange={setQuery}
          variant="secondary"
        >
          <Label className="mb-1 block text-xs font-medium text-muted-foreground">
            Search
          </Label>
          <SearchField.Group>
            <SearchField.SearchIcon />
            <SearchField.Input placeholder="Handle, name, or email" />
            <SearchField.ClearButton />
          </SearchField.Group>
        </SearchField>

        <Select
          aria-label="Status"
          className="w-48"
          variant="secondary"
          value={status}
          onChange={(key) => setStatus((key as WorkflowStatus | "ALL") ?? "ALL")}
        >
          <Label className="mb-1 block text-xs font-medium text-muted-foreground">
            Status
          </Label>
          <Select.Trigger>
            <Select.Value />
            <Select.Indicator />
          </Select.Trigger>
          <Select.Popover>
            <ListBox>
              {STATUS_FILTERS.map((s) => (
                <ListBox.Item key={s.value} id={s.value} textValue={s.label}>
                  {s.label}
                  <ListBox.ItemIndicator />
                </ListBox.Item>
              ))}
            </ListBox>
          </Select.Popover>
        </Select>

        {campaigns.length > 1 ? (
          <Select
            aria-label="Campaign"
            className="w-48"
            variant="secondary"
            value={campaignId || "ALL"}
            onChange={(key) =>
              setCampaignId(key === "ALL" ? "" : String(key ?? ""))
            }
          >
            <Label className="mb-1 block text-xs font-medium text-muted-foreground">
              Campaign
            </Label>
            <Select.Trigger>
              <Select.Value />
              <Select.Indicator />
            </Select.Trigger>
            <Select.Popover>
              <ListBox>
                <ListBox.Item id="ALL" textValue="All campaigns">
                  All campaigns
                  <ListBox.ItemIndicator />
                </ListBox.Item>
                {campaigns.map((c) => (
                  <ListBox.Item key={c.id} id={c.id} textValue={c.name}>
                    {c.name}
                    <ListBox.ItemIndicator />
                  </ListBox.Item>
                ))}
              </ListBox>
            </Select.Popover>
          </Select>
        ) : null}

        {entitlements?.teamCollaboration ? (
          <Select
            aria-label="Assignee"
            className="w-48"
            variant="secondary"
            value={assignedTo || "ALL"}
            onChange={(key) =>
              setAssignedTo(key === "ALL" ? "" : String(key ?? ""))
            }
          >
            <Label className="mb-1 block text-xs font-medium text-muted-foreground">
              Assignee
            </Label>
            <Select.Trigger>
              <Select.Value />
              <Select.Indicator />
            </Select.Trigger>
            <Select.Popover>
              <ListBox>
                <ListBox.Item id="ALL" textValue="All assignees">
                  All assignees
                  <ListBox.ItemIndicator />
                </ListBox.Item>
                <ListBox.Item id="me" textValue="Assigned to me">
                  Assigned to me
                  <ListBox.ItemIndicator />
                </ListBox.Item>
                <ListBox.Item id="unassigned" textValue="Unassigned">
                  Unassigned
                  <ListBox.ItemIndicator />
                </ListBox.Item>
                {teamMembers
                  .filter((member) => member.status === "ACTIVE")
                  .map((member) => (
                    <ListBox.Item
                      key={member.id}
                      id={member.id}
                      textValue={member.name ?? member.email}
                    >
                      {member.name ?? member.email}
                      <ListBox.ItemIndicator />
                    </ListBox.Item>
                  ))}
              </ListBox>
            </Select.Popover>
          </Select>
        ) : null}

        <DatePickerField
          label="From"
          className="w-48"
          value={from}
          onChange={setFrom}
        />
        <DatePickerField
          label="To"
          className="w-48"
          value={to}
          onChange={setTo}
        />
      </div>

      <ProposalTable
        proposals={proposals}
        loading={loading}
        teamEnabled={Boolean(entitlements?.teamCollaboration)}
        selectedIds={selectedIds}
        bulkEnabled={Boolean(entitlements?.bulkActions)}
        onToggleSelected={toggleSelected}
        onToggleAllSelected={toggleAllSelected}
        onSelect={setSelected}
      />

      <ProposalDetailDrawer
        proposal={selected}
        currentMember={currentMember}
        entitlements={entitlements}
        teamMembers={teamMembers}
        onClose={() => setSelected(null)}
        onUpdated={handleUpdated}
      />
    </div>
  );
}
