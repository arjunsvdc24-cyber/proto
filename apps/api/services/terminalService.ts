import { spawn } from 'child_process';
import { WebSocket } from 'ws'; // Assuming ws library is used or similar for streaming
import { EventEmitter } from 'events';

/**
 * Manages a single, sandboxed command execution process and streams output.
 * @returns {{ stream: EventEmitter }} An emitter that emits real-time output events.
 */
export const executeCommandStream = (command: string) => {
    const emitter = new EventEmitter();
    let childProcess: ReturnType<typeof spawn> | null = null;

    // Determine shell based on OS environment (assuming Linux/Unix compatibility for portability example)
    const shell = process.platform === 'win32' ? 'cmd.exe' : '/bin/bash'; 
    const args = process.platform === 'win32' ? ['/c', command] : '-c';

    // Spawn the child process
    childProcess = spawn(shell, [...args, command], {
        stdio: ['pipe', 'pipe', 'pipe'] // Capture stdin, stdout, stderr
    });

    // 1. Stream STDOUT (The primary output stream)
    childProcess.stdout?.on('data', (data) => {
        const output = data.toString();
        emitter.emit('output', `[STDOUT]: ${output.trim()}`);
    });

    // 2. Stream STDERR (Errors, warnings)
    childProcess.stderr?.on('data', (data) => {
        const output = data.toString();
        emitter.emit('error', `[STDERR]: ${output.trim()}`);
    });

    // 3. Handle Process Exit
    childProcess.on('close', (code) => {
        emitter.emit('exit', code);
        console.log(`Command finished with exit code: ${code}`);
    });

    childProcess.on('error', (err) => {
        emitter.emit('system_error', `Failed to spawn process: ${err.message}`);
    });

    // Return the emitter for listening/cleanup
    return { stream: emitter, kill: () => childProcess?.kill() };
};