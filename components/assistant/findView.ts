import { WORKSPACE_SECTIONS, type WorkspaceView, type WorkspaceViewKey } from "../../lib/workspaceNav";

/** A page of the dashboard by its key. */
export const findView = (key: WorkspaceViewKey): WorkspaceView | undefined => WORKSPACE_SECTIONS.flatMap(({ views }) => views).find((view) => view.key === key);
