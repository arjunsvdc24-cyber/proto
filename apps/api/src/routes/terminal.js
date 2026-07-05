import fastify from 'fastify';
import { executeCommandStream } from '../services/terminalService.js';
import { EventEmitter } from 'events';

const router = fastify.decorator((instance) => {
    // This registers handlers for the /terminal endpoint group
    return instance;
});

/**
 * Handles HTTP GET request to serve a basic terminal welcome page.
 */
router.get('/', async (request, reply) => {
    // In a real app, this would render an HTML stub or redirect to a client-side route.
    reply.send({ status: 'success', message: "Terminal API endpoint reached." });
});

/**
 * Handles WebSocket connection for streaming terminal output.
 */
router.withWebSocket((socket) => {
    console.log('Client connected via WebSocket for Terminal.');

    // Send welcome message immediately upon connection
    const initialWelcome = 'Connected to the DreamClerk Sandbox Terminal. Use the /help command.\n';
    socket.send(initialWelcome);
    
    let currentProcess: ReturnType<typeof spawn> | null = null;
    let streamEmitter: EventEmitter | null = null;

    // Handle incoming messages from the client (user typing)
    socket.on('message', async (message: string, payload: any) => {
        if (!message || typeof message !== 'string') return;

        console.log(`Received command via WebSocket: ${message}`);
        
        try {
            // 1. Execute Command & Get Stream Emitter
            const { stream: emitter, kill } = executeCommandStream(message);
            streamEmitter = emitter;
            currentProcess = null; // Reset process reference

            // 2. Real-time Output Handling (Streaming back to client)
            emitter.on('output', (msg) => {
                const dataMessage = JSON.stringify({ type: 'output', content: msg });
                socket.send(dataMessage);
            });
            emitter.on('error', (msg) => {
                const dataMessage = JSON.stringify({ type: 'error', content: msg });
                socket.send(dataMessage);
            });
            emitter.on('exit', (code) => {
                const exitMessage = `\n[SYSTEM]: Command executed successfully. Exit code: ${code}`;
                socket.send(JSON.stringify({ type: 'output', content: exitMessage }));
                // Clean up references after successful run
                streamEmitter?.removeAllListeners(); 
            });
            emitter.on('system_error', (msg) => {
                 const dataMessage = JSON.stringify({ type: 'error', content: `[SYSTEM]: ${msg}` });
                 socket.send(dataMessage);
            });

        } catch (e) {
             // Handle failures to spawn process
             socket.send(JSON.stringify({ type: 'error', content: 'Failed to execute command due to internal API error.' }));
        }
    });

    // Cleanup on WebSocket disconnect
    socket.on('close', () => {
        if (currentProcess) {
            console.log("WebSocket disconnected, killing process.");
            (currentProcess as any).kill(); 
        }
    });
});

export default router;