"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.mapConcurrent = mapConcurrent;
// Bound read-only subprocess lookups, preserve input order, and drain work on error.
async function mapConcurrent(values, concurrency, run) {
    if (!Number.isInteger(concurrency) || concurrency < 1)
        throw new Error("Invalid concurrency limit.");
    const results = new Array(values.length);
    let next = 0;
    let failed = false;
    let failure;
    await Promise.all(Array.from({ length: Math.min(concurrency, values.length) }, async () => {
        while (!failed) {
            const index = next++;
            if (index >= values.length)
                return;
            try {
                results[index] = await run(values[index]);
            }
            catch (error) {
                if (!failed) {
                    failed = true;
                    failure = error;
                }
            }
        }
    }));
    if (failed)
        throw failure;
    return results;
}
//# sourceMappingURL=asyncPool.js.map