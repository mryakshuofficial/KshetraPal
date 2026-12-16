"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { BarChart3, Calendar, Megaphone, Vote } from "lucide-react";
import { Alert } from "@/components/ui/Alert";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { Input } from "@/components/ui/Input";
import { Select } from "@/components/ui/Select";
import { Textarea } from "@/components/ui/Textarea";
import { postCommunityAction } from "@/features/community/shared/communityApi";
import { EmptyState } from "@/features/shared/components/EmptyState";
import { StatCard } from "@/features/shared/components/StatCard";
import type { MeetingItem, NoticeItem, PollItem } from "@/types/operations";

interface CommunicationConsoleProps {
  communitySlug: string;
  canManage: boolean;
  notices: NoticeItem[];
  polls: PollItem[];
  meetings: MeetingItem[];
}

type CommTab = "notices" | "polls" | "meetings";

export function CommunicationConsole({
  communitySlug,
  canManage,
  notices,
  polls,
  meetings,
}: CommunicationConsoleProps) {
  const router = useRouter();
  const endpoint = `/api/c/${communitySlug}/communication`;

  const [tab, setTab] = useState<CommTab>("notices");
  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState<{ tone: "success" | "error"; message: string } | null>(
    null
  );

  // Notice state
  const [noticeTitle, setNoticeTitle] = useState("");
  const [noticeBody, setNoticeBody] = useState("");
  const [noticeCategory, setNoticeCategory] = useState("general");
  const [noticePriority, setNoticePriority] = useState("normal");
  const [noticeStatus, setNoticeStatus] = useState("published");
  const [noticeTarget, setNoticeTarget] = useState("all");

  // Poll state
  const [pollTitle, setPollTitle] = useState("");
  const [pollDesc, setPollDesc] = useState("");
  const [pollOptionsText, setPollOptionsText] = useState("Approve proposal\nDefer to next quarter");
  const [pollClosesAt, setPollClosesAt] = useState("");

  // Meeting state
  const [meetTitle, setMeetTitle] = useState("");
  const [meetType, setMeetType] = useState("committee");
  const [meetAt, setMeetAt] = useState("");
  const [meetLocation, setMeetLocation] = useState("Community Clubhouse");
  const [meetAgenda, setMeetAgenda] = useState("");
  const [meetMinutes, setMeetMinutes] = useState("");

  async function runAction(
    action: string,
    payload: Record<string, unknown>,
    successMsg: string,
    onDone?: () => void
  ) {
    setBusy(true);
    setFeedback(null);
    const res = await postCommunityAction(endpoint, action, payload);
    setBusy(false);
    if (!res.ok) {
      setFeedback({ tone: "error", message: res.message });
      return;
    }
    setFeedback({ tone: "success", message: successMsg });
    onDone?.();
    router.refresh();
  }

  return (
    <div className="space-y-6">
      <div className="grid gap-4 sm:grid-cols-3">
        <StatCard label="Notices & Alerts" value={notices.length} icon={Megaphone} />
        <StatCard label="Community Polls" value={polls.length} icon={BarChart3} tone="accent" />
        <StatCard label="Meeting Records" value={meetings.length} icon={Calendar} tone="neutral" />
      </div>

      {feedback ? (
        <Alert tone={feedback.tone} title={feedback.tone === "success" ? "Updated" : "Error"}>
          {feedback.message}
        </Alert>
      ) : null}

      <div className="flex flex-wrap gap-2 border-b border-border pb-3">
        {(
          [
            { id: "notices", label: "Digital Notice Board" },
            { id: "polls", label: "Polls & Surveys" },
            { id: "meetings", label: "Meetings & Minutes" },
          ] as const
        ).map((item) => (
          <Button
            key={item.id}
            size="sm"
            variant={tab === item.id ? "primary" : "secondary"}
            onClick={() => setTab(item.id)}
          >
            {item.label}
          </Button>
        ))}
      </div>

      {tab === "notices" ? (
        <div className="grid gap-6 lg:grid-cols-3">
          {canManage ? (
            <Card className="space-y-3 p-5">
              <h3 className="text-sm font-semibold text-foreground">Publish Community Notice</h3>
              <Input
                label="Title"
                value={noticeTitle}
                onChange={(e) => setNoticeTitle(e.target.value)}
                placeholder="Overhead tank cleaning schedule"
              />
              <div className="grid grid-cols-2 gap-3">
                <Select
                  label="Category"
                  value={noticeCategory}
                  onChange={(e) => setNoticeCategory(e.target.value)}
                  options={[
                    { label: "General", value: "general" },
                    { label: "Maintenance", value: "maintenance" },
                    { label: "Water Shutdown", value: "water_shutdown" },
                    { label: "Electricity Alert", value: "electricity_alert" },
                    { label: "Event", value: "event" },
                    { label: "Meeting", value: "meeting" },
                    { label: "Emergency", value: "emergency" },
                  ]}
                />
                <Select
                  label="Priority"
                  value={noticePriority}
                  onChange={(e) => setNoticePriority(e.target.value)}
                  options={[
                    { label: "Normal", value: "normal" },
                    { label: "High", value: "high" },
                    { label: "Emergency", value: "emergency" },
                  ]}
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <Select
                  label="Status"
                  value={noticeStatus}
                  onChange={(e) => setNoticeStatus(e.target.value)}
                  options={[
                    { label: "Publish Now", value: "published" },
                    { label: "Draft", value: "draft" },
                    { label: "Scheduled", value: "scheduled" },
                  ]}
                />
                <Select
                  label="Target Scope"
                  value={noticeTarget}
                  onChange={(e) => setNoticeTarget(e.target.value)}
                  options={[
                    { label: "All Residents", value: "all" },
                    { label: "Selected Buildings", value: "buildings" },
                    { label: "Selected Roles", value: "roles" },
                  ]}
                />
              </div>
              <Textarea
                label="Notice Body"
                value={noticeBody}
                onChange={(e) => setNoticeBody(e.target.value)}
              />
              <Button
                className="w-full"
                loading={busy}
                onClick={() =>
                  runAction(
                    "create_notice",
                    {
                      title: noticeTitle,
                      body: noticeBody,
                      category: noticeCategory,
                      priority: noticePriority,
                      status: noticeStatus,
                      targetScope: noticeTarget,
                    },
                    "Notice saved.",
                    () => {
                      setNoticeTitle("");
                      setNoticeBody("");
                    }
                  )
                }
              >
                Post Notice
              </Button>
            </Card>
          ) : null}

          <Card
            className={canManage ? "space-y-4 p-5 lg:col-span-2" : "space-y-4 p-5 lg:col-span-3"}
          >
            <h3 className="text-sm font-semibold text-foreground">Notice Board</h3>
            {notices.length === 0 ? (
              <EmptyState
                icon={Megaphone}
                title="No notices published"
                description="Maintenance updates, water shutdown alerts, and official announcements appear here."
              />
            ) : (
              <div className="space-y-3">
                {notices.map((n) => (
                  <div key={n.id} className="rounded-lg border border-border p-4 text-xs">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-sm font-semibold text-foreground">{n.title}</span>
                        <Badge tone={n.priority === "emergency" ? "accent" : "brand"}>
                          {n.priority}
                        </Badge>
                        <Badge tone="neutral">{n.category.replaceAll("_", " ")}</Badge>
                        {n.status !== "published" ? <Badge tone="neutral">{n.status}</Badge> : null}
                      </div>
                      <span className="text-[11px] text-muted">
                        {new Date(n.createdAt).toLocaleDateString()}
                      </span>
                    </div>
                    <p className="mt-2 whitespace-pre-line leading-5 text-muted">{n.body}</p>
                  </div>
                ))}
              </div>
            )}
          </Card>
        </div>
      ) : null}

      {tab === "polls" ? (
        <div className="space-y-4">
          <Alert tone="info" title="Community Polling Scope">
            Polls enforce single-vote uniqueness per member for informal community feedback and
            surveys. They are not presented or certified as legally binding statutory AGM voting.
          </Alert>
          <div className="grid gap-6 lg:grid-cols-3">
            {canManage ? (
              <Card className="space-y-3 p-5">
                <h3 className="text-sm font-semibold text-foreground">Create Community Poll</h3>
                <Input
                  label="Poll Question"
                  value={pollTitle}
                  onChange={(e) => setPollTitle(e.target.value)}
                />
                <Textarea
                  label="Context (Optional)"
                  value={pollDesc}
                  onChange={(e) => setPollDesc(e.target.value)}
                />
                <Textarea
                  label="Options (One per line)"
                  value={pollOptionsText}
                  onChange={(e) => setPollOptionsText(e.target.value)}
                />
                <Input
                  label="Closes At"
                  type="datetime-local"
                  value={pollClosesAt}
                  onChange={(e) => setPollClosesAt(e.target.value)}
                />
                <Button
                  className="w-full"
                  loading={busy}
                  onClick={() => {
                    const parsed = pollClosesAt ? new Date(pollClosesAt) : null;
                    if (!parsed || Number.isNaN(parsed.getTime())) {
                      setFeedback({
                        tone: "error",
                        message: "Select a closing date and time for this poll.",
                      });
                      return;
                    }
                    runAction(
                      "create_poll",
                      {
                        title: pollTitle,
                        description: pollDesc,
                        optionsText: pollOptionsText,
                        closesAt: parsed.toISOString(),
                      },
                      "Community poll opened.",
                      () => {
                        setPollTitle("");
                        setPollDesc("");
                        setPollClosesAt("");
                      }
                    );
                  }}
                >
                  Open Poll
                </Button>
              </Card>
            ) : null}

            <Card
              className={canManage ? "space-y-4 p-5 lg:col-span-2" : "space-y-4 p-5 lg:col-span-3"}
            >
              <h3 className="text-sm font-semibold text-foreground">Active &amp; Closed Polls</h3>
              {polls.length === 0 ? (
                <EmptyState
                  icon={Vote}
                  title="No community polls yet"
                  description="Resident polls and committee surveys will appear here."
                />
              ) : (
                <div className="space-y-4">
                  {polls.map((p) => (
                    <div
                      key={p.id}
                      className="space-y-3 rounded-lg border border-border p-4 text-xs"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div>
                          <p className="text-sm font-semibold text-foreground">{p.title}</p>
                          {p.description ? <p className="text-muted">{p.description}</p> : null}
                        </div>
                        <Badge tone={p.status === "open" ? "success" : "neutral"}>
                          {p.totalVotes} vote(s) • {p.status}
                        </Badge>
                      </div>
                      <div className="space-y-2">
                        {p.options.map((opt) => {
                          const pct =
                            p.totalVotes > 0 ? Math.round((opt.votes / p.totalVotes) * 100) : 0;
                          const votedThis = p.userVotedOptionId === opt.id;
                          return (
                            <div
                              key={opt.id}
                              className="flex items-center justify-between gap-3 rounded-md border border-border bg-surface-subtle p-2.5"
                            >
                              <div className="min-w-0 flex-1">
                                <div className="flex items-center justify-between">
                                  <span className="font-medium text-foreground">
                                    {opt.label} {votedThis ? "(Your vote)" : ""}
                                  </span>
                                  <span className="tabular-nums text-muted">
                                    {opt.votes} ({pct}%)
                                  </span>
                                </div>
                                <div className="mt-1.5 h-1.5 w-full rounded-full bg-border">
                                  <div
                                    className="h-1.5 rounded-full bg-brand"
                                    style={{ width: `${pct}%` }}
                                  />
                                </div>
                              </div>
                              {!p.userVotedOptionId && p.status === "open" ? (
                                <Button
                                  size="sm"
                                  variant="secondary"
                                  loading={busy}
                                  onClick={() =>
                                    runAction(
                                      "cast_vote",
                                      { pollId: p.id, optionId: opt.id },
                                      "Vote recorded."
                                    )
                                  }
                                >
                                  Vote
                                </Button>
                              ) : null}
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </Card>
          </div>
        </div>
      ) : null}

      {tab === "meetings" ? (
        <div className="grid gap-6 lg:grid-cols-3">
          {canManage ? (
            <Card className="space-y-3 p-5">
              <h3 className="text-sm font-semibold text-foreground">
                Record Meeting &amp; Minutes
              </h3>
              <Input
                label="Meeting Title"
                value={meetTitle}
                onChange={(e) => setMeetTitle(e.target.value)}
              />
              <div className="grid grid-cols-2 gap-3">
                <Input
                  label="Meeting Type"
                  value={meetType}
                  onChange={(e) => setMeetType(e.target.value)}
                />
                <Input
                  label="Location"
                  value={meetLocation}
                  onChange={(e) => setMeetLocation(e.target.value)}
                />
              </div>
              <Input
                label="Scheduled At"
                type="datetime-local"
                value={meetAt}
                onChange={(e) => setMeetAt(e.target.value)}
              />
              <Textarea
                label="Agenda"
                value={meetAgenda}
                onChange={(e) => setMeetAgenda(e.target.value)}
              />
              <Textarea
                label="Minutes / Decisions (Optional)"
                value={meetMinutes}
                onChange={(e) => setMeetMinutes(e.target.value)}
              />
              <Button
                className="w-full"
                loading={busy}
                onClick={() => {
                  const parsed = meetAt ? new Date(meetAt) : null;
                  if (!parsed || Number.isNaN(parsed.getTime())) {
                    setFeedback({
                      tone: "error",
                      message: "Select a scheduled date and time for this meeting.",
                    });
                    return;
                  }
                  runAction(
                    "create_meeting",
                    {
                      title: meetTitle,
                      meetingType: meetType,
                      scheduledAt: parsed.toISOString(),
                      location: meetLocation,
                      agenda: meetAgenda,
                      minutes: meetMinutes,
                    },
                    "Meeting record saved.",
                    () => {
                      setMeetTitle("");
                      setMeetAt("");
                      setMeetAgenda("");
                      setMeetMinutes("");
                    }
                  );
                }}
              >
                Save Meeting Record
              </Button>
            </Card>
          ) : null}

          <Card
            className={canManage ? "space-y-4 p-5 lg:col-span-2" : "space-y-4 p-5 lg:col-span-3"}
          >
            <h3 className="text-sm font-semibold text-foreground">Meetings &amp; Minutes</h3>
            {meetings.length === 0 ? (
              <EmptyState
                icon={Calendar}
                title="No meeting records"
                description="Committee agendas, decisions, and recorded minutes appear here."
              />
            ) : (
              <div className="space-y-3">
                {meetings.map((m) => (
                  <div key={m.id} className="rounded-lg border border-border p-4 text-xs">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="text-sm font-semibold text-foreground">{m.title}</span>
                      <Badge tone="brand">{m.meetingType}</Badge>
                    </div>
                    <p className="mt-0.5 text-muted">
                      {new Date(m.scheduledAt).toLocaleString()} • {m.location}
                    </p>
                    <p className="mt-2 font-medium text-foreground">Agenda</p>
                    <p className="whitespace-pre-line text-muted">{m.agenda}</p>
                    {m.minutes ? (
                      <>
                        <p className="mt-2 font-medium text-foreground">Minutes &amp; Decisions</p>
                        <p className="whitespace-pre-line text-muted">{m.minutes}</p>
                      </>
                    ) : null}
                  </div>
                ))}
              </div>
            )}
          </Card>
        </div>
      ) : null}
    </div>
  );
}
