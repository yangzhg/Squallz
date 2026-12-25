import { ipc, type ExtractPlanPreflightDto } from "./ipc";

export type ExtractPlanInput = Readonly<{
  archiveId: number;
  path: string;
  displayPath: string;
  dest: string;
  selection: string[] | null;
  smart: boolean;
  encoding: string | null;
}>;

type ExtractPlanPhase = "idle" | "loading" | "ready" | "blocked" | "empty" | "error";
type PlanRequest = {
  input: ExtractPlanInput;
  requestId: string;
  promise: Promise<void>;
  resolve: () => void;
};
type PreviewPlan = (input: ExtractPlanInput) => ExtractPlanPreflightDto | null;
const debounceMs = 140;

function inputKey(input: ExtractPlanInput): string {
  return JSON.stringify([
    input.archiveId, input.path, input.displayPath, input.dest,
    input.selection, input.smart, input.encoding,
  ]);
}

/** Keeps one extraction read active until settlement and retains only the latest queued input. */
export class ExtractPlanSession {
  #plan = $state<ExtractPlanPreflightDto | null>(null);
  #phase = $state<ExtractPlanPhase>("idle");
  #key = "";
  #timer: ReturnType<typeof setTimeout> | null = null;
  // The latest request owns the result. An older native read can still be settling.
  #current: PlanRequest | null = null;
  #active: PlanRequest | null = null;
  #disposed = false;

  constructor(
    private readonly nextRequestId: () => string,
    private readonly preview: PreviewPlan = () => null,
  ) {}

  get plan(): Readonly<ExtractPlanPreflightDto> | null { return this.#plan; }
  get phase() { return this.#phase; }
  get errorKey() {
    if (this.#phase === "empty") return "gui.extract.plan_empty";
    return this.#phase === "error" ? "gui.extract.plan_unavailable_body" : "";
  }

  matches(input: ExtractPlanInput | null): boolean {
    return input !== null && this.#key === inputKey(input);
  }

  request(input: ExtractPlanInput, { debounce = false, force = false } = {}): Promise<void> {
    if (this.#disposed) return Promise.resolve();
    const key = inputKey(input);
    if (!force && key === this.#key) {
      if (this.#plan || this.#phase === "empty") return Promise.resolve();
      const current = this.#current;
      if (current) {
        if (!debounce) this.flush();
        return current.promise;
      }
    }

    this.discardCurrent();
    this.#key = key;
    this.#plan = null;
    this.#phase = "loading";
    let resolve!: () => void;
    const promise = new Promise<void>((done) => { resolve = done; });
    this.#current = {
      input: { ...input, selection: input.selection && [...input.selection] },
      requestId: this.nextRequestId(), promise, resolve,
    };
    if (debounce) this.#timer = setTimeout(() => this.flush(), debounceMs);
    else void this.startCurrent();
    return promise;
  }

  reset(): void {
    this.discardCurrent();
    this.#key = "";
    this.#plan = null;
    this.#phase = "idle";
  }

  dispose(): void {
    this.#disposed = true;
    this.reset();
  }

  private flush(): void {
    if (this.#timer === null) return;
    clearTimeout(this.#timer);
    this.#timer = null;
    void this.startCurrent();
  }

  private discardCurrent(): void {
    const current = this.#current;
    if (!current) return;
    this.#current = null;
    if (this.#timer !== null) clearTimeout(this.#timer);
    this.#timer = null;
    if (current === this.#active) {
      // The read-only plan may already have completed.
      void ipc.cancelExtractPlan(current.requestId).catch(() => {});
    } else current.resolve();
  }

  private async startCurrent(): Promise<void> {
    const request = this.#current;
    if (!request || this.#active || this.#timer !== null) return;
    this.#active = request;
    try {
      const { input } = request;
      const plan = this.preview(input) ?? await ipc.planExtract(
        input.path, input.displayPath, input.dest, input.selection, input.smart, input.encoding, request.requestId,
      );
      if (request !== this.#current) return;
      if (plan.entries === 0) this.#phase = "empty";
      else {
        this.#plan = plan;
        this.#phase = plan.space_ok ? "ready" : "blocked";
      }
    } catch {
      if (request === this.#current) this.#phase = "error";
    } finally {
      this.#active = null;
      request.resolve();
      if (this.#current === request) this.#current = null;
      else void this.startCurrent();
    }
  }
}
