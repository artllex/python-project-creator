"use strict";
var __createBinding = (this && this.__createBinding) || (Object.create ? (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    var desc = Object.getOwnPropertyDescriptor(m, k);
    if (!desc || ("get" in desc ? !m.__esModule : desc.writable || desc.configurable)) {
      desc = { enumerable: true, get: function() { return m[k]; } };
    }
    Object.defineProperty(o, k2, desc);
}) : (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    o[k2] = m[k];
}));
var __setModuleDefault = (this && this.__setModuleDefault) || (Object.create ? (function(o, v) {
    Object.defineProperty(o, "default", { enumerable: true, value: v });
}) : function(o, v) {
    o["default"] = v;
});
var __importStar = (this && this.__importStar) || (function () {
    var ownKeys = function(o) {
        ownKeys = Object.getOwnPropertyNames || function (o) {
            var ar = [];
            for (var k in o) if (Object.prototype.hasOwnProperty.call(o, k)) ar[ar.length] = k;
            return ar;
        };
        return ownKeys(o);
    };
    return function (mod) {
        if (mod && mod.__esModule) return mod;
        var result = {};
        if (mod != null) for (var k = ownKeys(mod), i = 0; i < k.length; i++) if (k[i] !== "default") __createBinding(result, mod, k[i]);
        __setModuleDefault(result, mod);
        return result;
    };
})();
Object.defineProperty(exports, "__esModule", { value: true });
exports.javaMajor = javaMajor;
exports.ensureSparkRuntime = ensureSparkRuntime;
const vscode = __importStar(require("vscode"));
const tooling_1 = require("./tooling");
const wslRunner_1 = require("./wslRunner");
function javaMajor(text) {
    const match = /version\s+"(?:1\.)?(\d+)/i.exec(text);
    return match ? Number(match[1]) : undefined;
}
async function ensureSparkRuntime(options, target, output, token) {
    const local = options.modules.some((m) => m.id === "pyspark-local"), connect = options.modules.some((m) => m.id === "spark-connect");
    if (!local && !connect)
        return undefined;
    if (local && connect)
        throw new Error("Choose only one Spark client variant.");
    if (Number(options.pythonVersion.split(".")[1]) < 11)
        throw new Error("This Spark adapter requires Python 3.11 or newer.");
    if (!local)
        return undefined;
    async function locate() {
        try {
            let homes;
            if (target.kind === "windows") {
                const script = String.raw `$ErrorActionPreference='Stop'; $candidates=@(); if($env:JAVA_HOME){$candidates+=Join-Path $env:JAVA_HOME 'bin/java.exe'}; $cmd=Get-Command java.exe -ErrorAction SilentlyContinue; if($cmd){$candidates+=$cmd.Source}; $base=Join-Path $env:ProgramFiles 'Microsoft'; if(Test-Path -LiteralPath $base){$candidates+=Get-ChildItem -LiteralPath $base -Filter 'jdk-*' -Directory | ForEach-Object {Join-Path $_.FullName 'bin/java.exe'}}; $candidates | Select-Object -Unique | ForEach-Object {if(Test-Path -LiteralPath $_){Write-Output (Split-Path (Split-Path $_ -Parent) -Parent)}}`;
                homes = (await (0, tooling_1.runTarget)(target, "powershell.exe", ["-NoProfile", "-NonInteractive", "-Command", script], output, token)).stdout
                    .trim()
                    .split(/\r?\n/);
            }
            else {
                homes = (await (0, wslRunner_1.runWslScript)(target, 'set -euo pipefail\nif [ -n "${JAVA_HOME:-}" ] && [ -x "$JAVA_HOME/bin/java" ]; then printf "%s\\n" "$JAVA_HOME"; fi\nif command -v java >/dev/null; then dirname "$(dirname "$(readlink -f "$(command -v java)")")"; fi', [], output, token)).stdout
                    .trim()
                    .split(/\r?\n/);
            }
            for (const home of new Set(homes.filter(Boolean))) {
                const result = await (0, tooling_1.runTarget)(target, home + (target.kind === "windows" ? "/bin/java.exe" : "/bin/java"), ["-version"], output, token, undefined, {}, 15000);
                const major = javaMajor(result.stdout + result.stderr);
                if (major && [17, 21].includes(major))
                    return home;
            }
            return undefined;
        }
        catch (error) {
            if (token.isCancellationRequested)
                throw error;
            output.appendLine(`Java detection: ${String(error)}`);
            return undefined;
        }
    }
    const home = await locate();
    if (home)
        return home;
    const choice = await vscode.window.showWarningMessage("PySpark Local requires Java 17 or 21 in the target environment. Install Java 17, create files only, or cancel?", { modal: true }, "Install Java", "Create files only", "Cancel");
    if (choice === "Create files only") {
        options.actions = { ...options.actions, installPackages: false };
        return undefined;
    }
    if (choice !== "Install Java")
        throw new Error("PySpark Local setup cancelled.");
    if (target.kind === "windows")
        await (0, tooling_1.runTarget)(target, "winget.exe", [
            "install",
            "--id",
            "Microsoft.OpenJDK.17",
            "--exact",
            "--silent",
            "--accept-package-agreements",
            "--accept-source-agreements",
        ], output, token);
    else
        await (0, wslRunner_1.runWslScriptAsRoot)(target, "set -euo pipefail\napt-get update\nDEBIAN_FRONTEND=noninteractive apt-get install -y openjdk-17-jdk-headless\n", [], output, token);
    const installed = await locate();
    if (!installed)
        throw new Error("Java installation could not be verified. Select a compatible JAVA_HOME and retry.");
    return installed;
}
//# sourceMappingURL=javaRuntime.js.map