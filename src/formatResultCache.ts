import { createHash } from "node:crypto";

/** Bounded, short-lived, in-memory cache. Never stores failed formatter calls. */
export class FormatResultCache {
  private readonly entries = new Map<
    string,
    { value: string; expires: number }
  >();
  constructor(
    private readonly lifetimeMs = 30_000,
    private readonly now = Date.now,
  ) {}
  private key(context: string, language: string, code: string): string {
    return createHash("sha256")
      .update(context)
      .update("\0" + language + "\0" + code)
      .digest("hex");
  }
  async format(
    context: string,
    language: string,
    code: string,
    run: () => Promise<string | undefined>,
  ): Promise<string | undefined> {
    const key = this.key(context, language, code);
    const cached = this.entries.get(key);
    if (cached && cached.expires > this.now()) return cached.value;
    this.entries.delete(key);
    const value = await run();
    if (value === undefined || value.length > 32_000) return value;
    const expires = this.now() + this.lifetimeMs;
    this.entries.set(key, { value, expires });
    // Formatters are idempotent: the already formatted block needs no process.
    this.entries.set(this.key(context, language, value), { value, expires });
    while (this.entries.size > 128)
      this.entries.delete(this.entries.keys().next().value!);
    return value;
  }
}
