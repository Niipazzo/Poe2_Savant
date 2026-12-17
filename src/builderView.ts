export type BuilderView = {
  status: string;
  busy: boolean;
  checked: number;
  canUndo: boolean;
  history: { at: number; message: string }[];
  versions: { patch: string; revision: string; bases: number; mods: number }[];
};
