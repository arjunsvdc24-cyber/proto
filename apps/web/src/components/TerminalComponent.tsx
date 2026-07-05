import * as React from 'react';
import { Terminal } from 'xterm';
import { TerminalComponentProps } from '../types/terminal-component';

// Using a standard component pattern (e.g., Panel) to ensure UI consistency.
export const TerminalComponent: React.FC<TerminalComponentProps> = ({ initialCommand, onExecute }) => {
  const [terminalInstance, setTerminalInstance] = React.useState<any>(null);
  const terminalRef = React.useRef<HTMLDivElement>(null);

  React.useEffect(() => {
    if (terminalRef.current) {
      // 1. Initialize xterm.js instance
      const term = new Terminal();
      term.write('Initializing Terminal...');
      setTerminalInstance(term);
    }
    return () => {
      // Cleanup logic for the terminal instance on unmount
      if (terminalInstance) {
        terminalInstance.dispose();
      }
    };
  }, []);

  const handleExecuteCommand = React.useCallback(() => {
    // 2. On execute, call parent callback to communicate with backend API
    if (onExecute && initialCommand) {
        console.log(`Attempting to execute: ${initialCommand}`);
        onExecute(initialCommand); // Placeholder for actual API call logic
    }
  }, [onExecute, initialCommand]);

  return (
    <div 
      ref={terminalRef} 
      className="flex-grow overflow-hidden bg-black text-green-400 font-mono p-1"
      style={{ height: 'calc(100vh - 150px)' }} // Adjust height as needed for layout
    >
      {/* xterm.js renders its output inside this div */}
    </div>
  );
};