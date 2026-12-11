import { ProcessExecutionError } from "./processRunner";
import * as vscode from "vscode";

export async function showCommandError(
  output: vscode.OutputChannel,
  prefix: string,
  error: unknown,
): Promise<void> {
  output.show(true);
  const message = describeCommandError(error);
  output.appendLine(`\nERROR: ${message}`);
  const selection = await vscode.window.showErrorMessage(
    `${prefix}: ${message}`,
    "Show output",
  );
  if (selection === "Show output") {
    output.show(true);
  }
}

export function describeCommandError(error: unknown): string {
  const fallback = error instanceof Error ? error.message : String(error);
  if (!(error instanceof ProcessExecutionError)) return fallback;
  const details = error.result.stderr + "\n" + error.result.stdout;
  // Classify known errors; never copy arbitrary output (URLs/credentials) into notifications.
  if (
    /network timeout|failed to download[\s\S]*timed out|operation timed out|UV_HTTP_TIMEOUT/i.test(
      details,
    )
  ) {
    const pkg =
      /Failed to download [`']([A-Za-z0-9._-]+)(?:==[^`']*)?[`']/.exec(
        details,
      )?.[1];
    return `Package download timed out${pkg ? ` (${pkg})` : ""}. Check your network or proxy and retry. For uv, increase UV_HTTP_TIMEOUT (for example to 120 seconds). See Output for full details.`;
  }
  if (/certificate|UnknownIssuer|CERTIFICATE_VERIFY_FAILED/i.test(details))
    return "Download failed because the server certificate could not be verified. Check certificate/proxy configuration. See Output for details.";
  if (
    /No solution found|dependencies are unsatisfiable|version solving failed/i.test(
      details,
    )
  )
    return "The selected package requirements conflict or do not support this Python version/platform. See Output for dependency details.";
  return fallback + ". See Output for full details.";
}
