import { ProcessExecutionError, ProcessCancelledError } from "./processRunner";
import type * as vscode from "vscode";
export const uvDownloadDefaults = {
  UV_HTTP_TIMEOUT: "120",
  UV_HTTP_CONNECT_TIMEOUT: "30",
  UV_HTTP_RETRIES: "3",
};
export const uvDownloadShellDefaults =
  'export UV_HTTP_TIMEOUT="${UV_HTTP_TIMEOUT:-${UV_REQUEST_TIMEOUT:-${HTTP_TIMEOUT:-120}}}"\nexport UV_HTTP_CONNECT_TIMEOUT="${UV_HTTP_CONNECT_TIMEOUT:-30}"\nexport UV_HTTP_RETRIES="${UV_HTTP_RETRIES:-3}"\n';
export function uvDownloadEnvironment(
  env: NodeJS.ProcessEnv,
): NodeJS.ProcessEnv {
  return {
    ...uvDownloadDefaults,
    ...env,
    UV_HTTP_TIMEOUT:
      env.UV_HTTP_TIMEOUT ??
      env.UV_REQUEST_TIMEOUT ??
      env.HTTP_TIMEOUT ??
      "120",
  };
}
export function isTransientDownloadFailure(error: unknown): boolean {
  if (!(error instanceof ProcessExecutionError) || error.reason === "missing")
    return false;
  const text = error.result.stderr + "\n" + error.result.stdout;
  if (
    /certificate|UnknownIssuer|CERTIFICATE_VERIFY_FAILED|401|403|No solution found|unsatisfiable/i.test(
      text,
    )
  )
    return false;
  return /network timeout|operation timed out|timed out|connection reset|connection refused|temporarily unavailable|HTTP[^\n]*\b(?:429|502|503|504)\b/i.test(
    text,
  );
}
export async function recoverDownload<T>(
  run: () => Promise<T>,
  output: Pick<vscode.OutputChannel, "appendLine">,
  token: vscode.CancellationToken,
  retry?: () => Promise<boolean>,
): Promise<T> {
  let attempt = 0;
  while (true) {
    if (token.isCancellationRequested) throw new ProcessCancelledError();
    try {
      return await run();
    } catch (error) {
      if (token.isCancellationRequested) throw new ProcessCancelledError();
      if (!isTransientDownloadFailure(error)) throw error;
      if (++attempt < 2) {
        output.appendLine(
          "Download interrupted; retrying automatically (2/2). Existing files and downloaded packages are reused.",
        );
        continue;
      }
      if (!retry || !(await retry())) throw error;
      attempt = 0;
    }
  }
}
