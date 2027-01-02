/** Fout van SleepStore Core (of "network": de winkel is niet bereikbaar). message mag zo naar de klant. */
export class CoreError extends Error {
  constructor(public code: string, message: string, public status: number, public data: Record<string, unknown> = {}) {
    super(message);
  }
}
