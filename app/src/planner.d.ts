/**
 * What the screens can ask the computer to do. src/preload.cjs puts it on the window.
 * This file is only for the type check; nothing loads it when the app runs.
 */
interface PlannerRepo {
  repo: string;
  config: { prefix: string; columns: { id: string; name: string; counts_as: string }[]; people: { id: string; name: string }[]; settings: Record<string, string> };
  tickets: { data: Record<string, any>; body: string }[];
  epics: { data: Record<string, any>; body: string }[];
  problems: { file: string; message: string }[];
}

interface Window {
  planner: {
    version(): Promise<string>;
    pickRepo(): Promise<string | null>;
    readRepo(): Promise<PlannerRepo | null>;
    updateReady(): Promise<string | null>;
    onUpdateReady(callback: (version: string) => void): void;
    installUpdate(): Promise<boolean>;
  };
}
