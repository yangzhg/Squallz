export type DialogModule = typeof import("@tauri-apps/plugin-dialog");
export type PickerOptions<K extends "open" | "save"> = NonNullable<Parameters<DialogModule[K]>[0]>;

export type FilePicker<K extends "open" | "save"> = (
  purpose: string,
  show: DialogModule[K],
  options: PickerOptions<K>,
  isCurrent: () => boolean,
) => ReturnType<DialogModule[K]>;
