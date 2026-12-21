import { spawn } from 'child_process';
import fs from 'fs';
import os from 'os';
import path from 'path';

const binaryName = process.platform === 'win32' ? 'minios_engine.exe' : 'minios_engine';
const engineBinaryPath = path.resolve(process.cwd(), 'cpp-engine', 'bin', binaryName);

function resolveExecutableBinary(): string {
  if (!fs.existsSync(engineBinaryPath)) {
    throw new Error(
      `Compiled C++ engine binary not found at ${engineBinaryPath}. Run "make -C cpp-engine" (Linux/macOS) or "cpp-engine\\build.bat" (Windows).`
    );
  }

  if (process.platform !== 'win32') {
    try {
      fs.chmodSync(engineBinaryPath, 0o755);
      fs.accessSync(engineBinaryPath, fs.constants.X_OK);
      return engineBinaryPath;
    } catch {
      // Fallback to OS temp directory if workspace filesystem forbids execute permissions
      const tmpBinary = path.join(os.tmpdir(), binaryName);
      fs.copyFileSync(engineBinaryPath, tmpBinary);
      fs.chmodSync(tmpBinary, 0o755);
      return tmpBinary;
    }
  }

  return engineBinaryPath;
}

export function getCppEngineStatus(): { available: boolean; path: string } {
  return {
    available: fs.existsSync(engineBinaryPath),
    path: engineBinaryPath,
  };
}

export function runCppEngine<T = unknown>(action: string, payload: unknown): Promise<T> {
  return new Promise((resolve, reject) => {
    let execPath: string;
    try {
      execPath = resolveExecutableBinary();
    } catch (err) {
      reject(err instanceof Error ? err : new Error('C++ engine binary unavailable'));
      return;
    }

    const child = spawn(execPath, [], {
      shell: false,
      stdio: ['pipe', 'pipe', 'pipe'],
    });

    let stdout = '';
    let stderr = '';
    let settled = false;

    const timer = setTimeout(() => {
      if (!settled) {
        settled = true;
        child.kill('SIGTERM');
        reject(new Error(`C++ engine execution timed out for action "${action}".`));
      }
    }, 10000);

    child.stdout.on('data', (chunk: Buffer) => {
      stdout += chunk.toString('utf8');
    });

    child.stderr.on('data', (chunk: Buffer) => {
      stderr += chunk.toString('utf8');
    });

    child.on('error', (err: Error) => {
      if (!settled) {
        settled = true;
        clearTimeout(timer);
        reject(new Error(`Failed to spawn C++ engine: ${err.message}`));
      }
    });

    child.on('close', (code: number | null) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);

      const trimmed = stdout.trim();
      if (!trimmed) {
        reject(new Error(stderr.trim() || `C++ engine exited with code ${code ?? -1} and produced no output.`));
        return;
      }

      try {
        const parsed = JSON.parse(trimmed) as { ok: boolean; data?: T; error?: string };
        if (!parsed.ok) {
          reject(new Error(parsed.error || 'C++ engine reported an error.'));
          return;
        }
        resolve(parsed.data as T);
      } catch {
        reject(new Error(`Invalid JSON returned by C++ engine: ${trimmed.slice(0, 200)}`));
      }
    });

    const inputJson = JSON.stringify({ action, payload });
    child.stdin.write(inputJson);
    child.stdin.end();
  });
}
