import type { DesktopPathPlatform } from "./desktop-path";
import type { ArchiveInfo, JobSpec } from "./ipc";
import type { Task } from "./jobs.svelte";
import type { UiMode } from "./uiMode.svelte";
import type { DialogModule, FilePicker } from "./native-dialog";

export type RecoveryOutputKind = "export_sqz" | "repair_sqz" | "repair_zip" | "repair_recovery";

export interface RecoverySessionPorts {
  read(): Readonly<{
    active: boolean;
    mode: UiMode;
    generation: number;
    archive: ArchiveInfo | null;
    tasks: readonly Task[];
    selection: string[] | null;
    platform: DesktopPathPlatform;
    level: number;
    profile: string;
  }>;
  dialogs(): Promise<DialogModule>;
  openDialog: FilePicker<"open">;
  saveDialog: FilePicker<"save">;
  submit(spec: JobSpec): Promise<number>;
  blocked(error: unknown): boolean;
  focusBlockingTask(): boolean;
  notice(message: string): void;
  extension(name: string): string | null;
  stem(name: string): string;
  extractDestination(path: string): string;
  mutationDisabledReason(): string;
  outputFilterName(format: "zip" | "7z" | "tar.zst" | "tar" | "sqz"): string;
  inspectionId(): string;
}
