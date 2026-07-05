export type TerminalComponentProps = {
  /** Initial command to run when the terminal loads (e.g., 'help') */
  initialCommand?: string;
  /** Callback function passed down from the parent wrapper to execute commands on the backend API. */
  onExecute: (command: string) => Promise<void>;
};