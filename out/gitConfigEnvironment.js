"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.gitConfigEnvironment = gitConfigEnvironment;
// Windows launchers can lose empty environment values. Git then rejects its
// indexed config before even running init. Encode the same settings in Git's
// quoted parameter format, which can carry empty values in a non-empty variable.
function gitConfigEnvironment(env) {
    const countText = env.GIT_CONFIG_COUNT;
    if (!countText || !/^\d+$/.test(countText))
        return env;
    const count = Number(countText);
    if (!Number.isSafeInteger(count) || count > 10000)
        return env;
    const quote = (value) => "'" + value.replaceAll("'", "'\\''") + "'";
    const parameters = [];
    for (let index = 0; index < count; index++) {
        const key = env[`GIT_CONFIG_KEY_${index}`];
        let value = env[`GIT_CONFIG_VALUE_${index}`];
        if (!key)
            return env;
        // An empty credential helper resets earlier helpers. Restore only this known
        // empty-value case; never guess missing values for arbitrary Git settings.
        if (value === undefined && /^credential(?:\..*)?\.helper$/i.test(key))
            value = "";
        if (value === undefined)
            return env;
        parameters.push(quote(key + "=" + value));
    }
    const result = { ...env };
    delete result.GIT_CONFIG_COUNT;
    for (let index = 0; index < count; index++) {
        delete result[`GIT_CONFIG_KEY_${index}`];
        delete result[`GIT_CONFIG_VALUE_${index}`];
    }
    result.GIT_CONFIG_PARAMETERS = [env.GIT_CONFIG_PARAMETERS, ...parameters]
        .filter(Boolean)
        .join(" ");
    return result;
}
//# sourceMappingURL=gitConfigEnvironment.js.map