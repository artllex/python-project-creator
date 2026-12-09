"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.FormatResultCache = void 0;
const node_crypto_1 = require("node:crypto");
/** Bounded, short-lived, in-memory cache. Never stores failed formatter calls. */
class FormatResultCache {
    lifetimeMs;
    now;
    entries = new Map();
    constructor(lifetimeMs = 30_000, now = Date.now) {
        this.lifetimeMs = lifetimeMs;
        this.now = now;
    }
    key(context, language, code) {
        return (0, node_crypto_1.createHash)("sha256")
            .update(context)
            .update("\0" + language + "\0" + code)
            .digest("hex");
    }
    async format(context, language, code, run) {
        const key = this.key(context, language, code);
        const cached = this.entries.get(key);
        if (cached && cached.expires > this.now())
            return cached.value;
        this.entries.delete(key);
        const value = await run();
        if (value === undefined || value.length > 32_000)
            return value;
        const expires = this.now() + this.lifetimeMs;
        this.entries.set(key, { value, expires });
        // Formatters are idempotent: the already formatted block needs no process.
        this.entries.set(this.key(context, language, value), { value, expires });
        while (this.entries.size > 128)
            this.entries.delete(this.entries.keys().next().value);
        return value;
    }
}
exports.FormatResultCache = FormatResultCache;
//# sourceMappingURL=formatResultCache.js.map