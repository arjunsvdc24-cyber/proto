// apps/api/src/services/judge0.ts
// ============================================================
// Judge0 client — extracted from submissions.ts so the /codegen/run
// route can reuse the same execution pipeline (terminal in the
// workspace-editor calls this; the full-submission path also calls
// this through executeSubmissionFiles).
// ============================================================

export const JUDGE0_URL = process.env.JUDGE0_URL; // e.g. http://judge0:2358

export interface Judge0Result {
  stdout: string | null;
  stderr: string | null;
  status: { id: number; description: string } | null;
  time: string | null;
  memory: number | null;
}

export interface CodeExecutionResult {
  output: string;
  stderr: string;
  exitCode: number;
  hadError: boolean;
}

export async function runOnJudge0(
  source: string,
  languageId: number,
  stdin: string = '',
): Promise<CodeExecutionResult> {
  const params = new URLSearchParams({
    base64_encoded: 'false',
    wait: 'true', // sync — wait for result
    stdin,
  });
  const url = `${JUDGE0_URL}/submissions?${params.toString()}`;
  const res = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      source_code: source,
      language_id: languageId,
    }),
  });
  if (!res.ok) {
    const text = await res.text().catch(() => '');
    throw new Error(`judge0 ${res.status}: ${text.slice(0, 500)}`);
  }
  const result = (await res.json()) as Judge0Result;
  return {
    output: result.stdout ?? '',
    stderr:
      (result.stderr ?? '') +
      (result.status?.description ? `\n[status] ${result.status.description}` : ''),
    // judge0 status id 3 = Accepted; anything else is treated as a non-zero exit
    exitCode: result.status?.id === 3 ? 0 : result.status?.id ? result.status.id : 0,
    hadError: !result.stdout && !!result.stderr,
  };
}