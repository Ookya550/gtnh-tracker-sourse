/** Local, version-scoped quest completion state for GTNH Tracker. */
class QuestProgress {
  version = $state('');
  completedIds = $state<string[]>([]);

  load(version: string): void {
    if (!version || version === this.version) return;
    this.version = version;
    try {
      const raw = localStorage.getItem(this.storageKey(version));
      const parsed: unknown = raw ? JSON.parse(raw) : [];
      this.completedIds = Array.isArray(parsed)
        ? [...new Set(parsed.filter((id): id is string => typeof id === 'string'))]
        : [];
    } catch {
      this.completedIds = [];
    }
  }

  isCompleted(id: string): boolean {
    return this.completedIds.includes(id);
  }

  toggle(id: string): void {
    this.completedIds = this.isCompleted(id)
      ? this.completedIds.filter((current) => current !== id)
      : [...this.completedIds, id];
    this.persist();
  }

  completedCount(ids: readonly string[]): number {
    return ids.reduce((count, id) => count + Number(this.isCompleted(id)), 0);
  }

  private storageKey(version: string): string {
    return `gtnh-tracker-progress-v1:${version}`;
  }

  private persist(): void {
    if (!this.version) return;
    try {
      localStorage.setItem(this.storageKey(this.version), JSON.stringify(this.completedIds));
    } catch {
      // Progress remains available for the current session when storage is blocked.
    }
  }
}

export const questProgress = new QuestProgress();
