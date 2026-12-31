import type { SubjectId } from "./subjectFigures";

/** Each subject's colour in the Data Explorer - its tab, its charts, and what is put on the notes board from it - the same the Compare page's categories have. In a file of its own, since the figures themselves are loaded only when a tab is opened. */
export const SUBJECT_COLOR: Record<SubjectId, string> = {
  technology: "#8b5cf6",
  health: "#ec4899",
  education: "#eab308",
  living: "#14b8a6",
  population: "#84cc16",
  safety: "#a9713f",
  rights: "#f97316",
};
/** And its name, on its tab and over what is put on the board from it. */
export const SUBJECT_NAME: Record<SubjectId, string> = {
  technology: "Technology",
  health: "Health",
  education: "Education",
  living: "Living standards",
  population: "Population",
  safety: "Safety",
  rights: "Rights",
};
