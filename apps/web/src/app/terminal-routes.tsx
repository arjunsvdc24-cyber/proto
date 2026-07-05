import { Routes, Route } from 'react-router-dom';
import { TerminalPage } from './TerminalPage';

export default function TerminalRoutes() {
  return (
    <Routes>
      <Route path="/terminal" element={<TerminalPage />} />
    </Routes>
  );
}