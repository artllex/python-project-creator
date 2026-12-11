"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.integrationRequirements = integrationRequirements;
function integrationRequirements(ids) {
    const selected = new Set(ids);
    const result = [];
    if (selected.has("ai-langchain") || selected.has("ai-langgraph")) {
        if (selected.has("ai-openai") || selected.has("ai-azure-openai"))
            result.push("langchain-openai");
        if (selected.has("ai-gemini"))
            result.push("langchain-google-genai");
        if (selected.has("ai-anthropic"))
            result.push("langchain-anthropic");
    }
    if (selected.has("ai-llamaindex")) {
        if (selected.has("ai-openai"))
            result.push("llama-index-llms-openai");
        if (selected.has("ai-azure-openai"))
            result.push("llama-index-llms-azure-openai");
        if (selected.has("ai-gemini"))
            result.push("llama-index-llms-google-genai");
        if (selected.has("ai-anthropic"))
            result.push("llama-index-llms-anthropic");
    }
    return result;
}
//# sourceMappingURL=integrationRequirements.js.map