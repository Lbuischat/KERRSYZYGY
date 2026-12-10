import { BadRequestException, ConflictException } from "@nestjs/common";

function record(value: unknown, keys: string[]): Record<string, unknown> {
  if (
    !value ||
    typeof value !== "object" ||
    Array.isArray(value) ||
    Object.keys(value).length !== keys.length ||
    !keys.every((key) => Object.prototype.hasOwnProperty.call(value, key))
  ) {
    throw new BadRequestException("Invalid quest fields.");
  }
  return value as Record<string, unknown>;
}
export function parsePersonalQuest(value: unknown) {
  const d = record(value, [
    "clientId",
    "title",
    "details",
    "mode",
    "difficulty",
    "durationSeconds",
    "syncConsent",
  ]);
  if (
    d.syncConsent !== true ||
    typeof d.clientId !== "string" ||
    !/^[a-zA-Z0-9_-]{16,80}$/.test(d.clientId) ||
    typeof d.title !== "string" ||
    !d.title.trim() ||
    d.title.length > 120 ||
    typeof d.details !== "string" ||
    d.details.length > 1000 ||
    (d.mode !== "normal" && d.mode !== "focus") ||
    !["easy", "medium", "hard"].includes(d.difficulty as string) ||
    typeof d.durationSeconds !== "number" ||
    !Number.isSafeInteger(d.durationSeconds) ||
    (d.mode === "normal"
      ? d.durationSeconds !== 0
      : d.durationSeconds < 60 || d.durationSeconds > 86400)
  ) {
    throw new BadRequestException(
      "Invalid personal quest or missing sync consent.",
    );
  }
  return {
    clientId: d.clientId,
    title: d.title.trim(),
    details: d.details,
    mode: d.mode,
    difficulty: d.difficulty as string,
    durationSeconds: d.durationSeconds,
  };
}
export function parseQuestCommand(value: unknown) {
  const d = record(value, ["revision", "action"]);
  if (
    typeof d.revision !== "number" ||
    !Number.isSafeInteger(d.revision) ||
    d.revision < 0 ||
    d.revision >= 2147483647 ||
    (d.action !== "start" && d.action !== "complete" && d.action !== "archive")
  )
    throw new BadRequestException("Invalid quest action.");
  return { revision: d.revision, action: d.action };
}
export function questTransition(
  q: {
    status: string;
    mode: string;
    duration_seconds: number;
    ends_at: Date | null;
  },
  action: ReturnType<typeof parseQuestCommand>["action"],
  now: Date,
) {
  if (action === "start" && q.status === "pending" && q.mode === "focus") {
    return {
      status: "active",
      started_at: now,
      ends_at: new Date(now.getTime() + q.duration_seconds * 1000),
    };
  }
  if (
    action === "complete" &&
    ((q.mode === "normal" && q.status === "pending") ||
      (q.mode === "focus" &&
        q.status === "active" &&
        q.ends_at instanceof Date &&
        now >= q.ends_at))
  ) {
    return { status: "completed", completed_at: now };
  }
  if (action === "archive" && q.status !== "archived")
    return { status: "archived" };
  throw new ConflictException("Quest action is not available.");
}
