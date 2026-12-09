/**
 * Guards file selection against out-of-order async reads. One token owns the
 * filename, parsed payload, preview and confirmation target; a completion from
 * an older token is ignored instead of overwriting the newer selection.
 */
export class SelectionGate {
  private token = 0;

  begin(): number {
    this.token += 1;
    return this.token;
  }

  isCurrent(token: number): boolean {
    return token === this.token;
  }

  invalidate(): void {
    this.token += 1;
  }
}
