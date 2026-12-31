/**
 * A subject's tab of the Dashboard's Data Explorer, as asked: technology, health, education, living standards, population,
 * safety and rights, each the world's figures on it beside the notes board they can be put up on (BoardExplorer). What it lists, and where each
 * figure is from, is in lib/subjectFigures.
 */
import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { SUBJECTS, subjectGroups, type SubjectId } from "../lib/subjectFigures";
import { Empty, useTokens } from "./DataExplorer";
import { BoardExplorer } from "./BoardExplorer";
import type { StatGroup } from "./StatExplorer";

export default function SubjectExplorer({ subject, name, color }: { subject: SubjectId; name: string; color: string }) {
  const t = useTokens();
  const navigate = useNavigate();
  const [groups, setGroups] = useState<StatGroup[] | "failed" | null>(null);
  useEffect(() => {
    let on = true;
    subjectGroups(subject, color).then(
      (g) => on && setGroups(g),
      () => on && setGroups("failed"),
    );
    return () => {
      on = false;
    };
  }, [subject, color]);
  if (!groups) return <Empty t={t}>Loading…</Empty>;
  if (groups === "failed") return <Empty t={t}>These figures could not be read just now. Open the tab again to try once more.</Empty>;
  const { compare } = SUBJECTS[subject];
  return (
    <BoardExplorer
      subject={subject}
      title={name}
      color={color}
      groups={groups}
      action={compare ? { label: "Compare countries", onClick: () => navigate(`/dashboard/rankings?compareOn=${compare}`) } : undefined}
    />
  );
}
