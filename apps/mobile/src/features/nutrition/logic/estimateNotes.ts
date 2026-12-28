/** Which notes under a daily estimate are worth showing. */
import { noticeText } from "../../health/logic/healthCopy";
import type { NoticeKey } from "../../health/logic/healthContext";

/** Calculation notes, minus ones that repeat what the screen already says. */
export function visibleNotes(notes: readonly string[]): string[] {
  return notes.filter((n) => !n.startsWith("That pace was slowed"));
}

/** Health notices that have words to show (some conditions add none). */
export function visibleNotices(
  notices: readonly NoticeKey[],
  options: { hideUnknown?: boolean } = {},
): NoticeKey[] {
  return notices.filter(
    (n) => noticeText[n] && !(options.hideUnknown && n === "unknown"),
  );
}
