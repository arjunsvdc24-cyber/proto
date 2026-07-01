import { Routes, Route, Navigate } from 'react-router-dom';
import { DashboardLayout } from './app/DashboardLayout';
import { PublicLayout } from './app/PublicLayout';
import { LocaleRouter } from './app/LocaleRouter';
import LandingPage from './pages/LandingPage';
import { RegisterPage } from './pages/RegisterPage';
import LoginPage from './pages/LoginPage';
import AuthCallbackPage from './pages/AuthCallbackPage';
import ProfilePage from './pages/ProfilePage';
import { BrowsePage } from './pages/BrowsePage';
import { RoleDetailPage } from './pages/RoleDetailPage';
import { InterviewPage } from './pages/InterviewPage';
import { OnboardPage } from './pages/OnboardPage';
import { SprintPage } from './pages/SprintPage';
import { ShadowWeekPage } from './pages/ShadowWeekPage';
import { TranslationLabPage } from './pages/TranslationLabPage';
import { PortfolioPage } from './pages/PortfolioPage';
import { CapstonePage } from './pages/CapstonePage';
import { CertsPage } from './pages/CertsPage';
import { PromotionPage } from './pages/PromotionPage';
import { CrisisPage } from './pages/CrisisPage';
import { NotFoundPage } from './pages/NotFoundPage';
import InboxPage from './pages/InboxPage';
import ResignationPage from './pages/ResignationPage';
import NotebookPage from './pages/NotebookPage';
import EmbedWorkspacePage from './pages/EmbedWorkspacePage';
import ChannelsPage from './pages/ChannelsPage';
import DMPage from './pages/DMPage';
import MailPage from './pages/MailPage';
import CalendarPage from './pages/CalendarPage';
import { TeamPage } from './pages/TeamPage';
import { AgentPage } from './pages/AgentPage';
import { AgentGuidePage } from './pages/AgentGuidePage';
import { TerminalPage } from './pages/TerminalPage';

// Admin (10.5 Slice A) — gated by AdminGuard's realm-role check, plus
// the server-side /admin/* preHandler.
import { AdminLayout } from './admin/AdminLayout';
import { AdminUsersPage } from './admin/AdminUsersPage';
import { AdminCompaniesPage } from './admin/AdminCompaniesPage';

// Public recruiter marketplace (10.5 Slice A) — no auth required.
import { RecruiterLayout } from './recruiter/RecruiterLayout';
import { RecruiterSearchPage } from './recruiter/RecruiterSearchPage';
import { RecruiterCandidatePage } from './recruiter/RecruiterCandidatePage';

export default function App() {
  return (
    // LocaleRouter re-derives the active locale from the URL prefix
    // (/hi/...) on every navigation, and remounts the children on
    // locale change so screens re-fetch in the new language. The
    // /hi mirror routes below are shareable, deep-linkable, and
    // independent of the user's stored preference.
    <LocaleRouter>
      <Routes>
        {/* Public — unauthenticated. Marketing shell, no sidebar. */}
        <Route element={<PublicLayout />}>
          <Route index element={<LandingPage />} />
          <Route path="register" element={<RegisterPage />} />
          {/* /auth/login is the canonical OIDC-style URL (it's what our API
              endpoint is called, and what the user types when they reason
              about the auth flow). Redirect to the real /login so the
              user's mental model matches the route. */}
          <Route path="auth/login" element={<Navigate to="/login" replace />} />
        </Route>

        {/* Public recruiter marketplace. No auth. */}
        <Route path="recruiter" element={<RecruiterLayout />}>
          <Route index element={<RecruiterSearchPage />} />
          <Route path="search" element={<RecruiterSearchPage />} />
          <Route path="candidate/:userId" element={<RecruiterCandidatePage />} />
        </Route>

        {/* Admin — authed + admin role. Sits under /admin, gated server-side too. */}
        <Route path="admin" element={<AdminLayout />}>
          <Route index element={<AdminUsersPage />} />
          <Route path="users" element={<AdminUsersPage />} />
          <Route path="companies" element={<AdminCompaniesPage />} />
        </Route>

        {/* App — authed. Dashboard shell with sidebar nav. */}
        <Route path="/" element={<DashboardLayout />}>
          <Route path="login" element={<LoginPage />} />
          <Route path="auth/callback" element={<AuthCallbackPage />} />
          <Route path="profile" element={<ProfilePage />} />
          <Route path="browse" element={<BrowsePage />} />
          <Route path="role/:slug" element={<RoleDetailPage />} />
          <Route path="interview/:applicationId" element={<InterviewPage />} />
          <Route path="onboard/:assignmentId" element={<OnboardPage />} />
          <Route path="sprint/:sprintId" element={<SprintPage />} />
          <Route path="sprint" element={<SprintPage />} />
          <Route path="shadow-week" element={<ShadowWeekPage />} />
          <Route path="translation-lab" element={<TranslationLabPage />} />
          <Route path="portfolio" element={<PortfolioPage />} />
          <Route path="capstone" element={<CapstonePage />} />
          <Route path="certs" element={<CertsPage />} />
          <Route path="promotion" element={<PromotionPage />} />
          <Route path="crisis" element={<CrisisPage />} />
          <Route path="inbox" element={<InboxPage />} />
          <Route path="resign" element={<ResignationPage />} />
          <Route path="notebook" element={<NotebookPage />} />
          <Route path="embeds" element={<EmbedWorkspacePage />} />
          <Route path="channels" element={<ChannelsPage />} />
          <Route path="dm" element={<DMPage />} />
          <Route path="mail" element={<MailPage />} />
          <Route path="calendar" element={<CalendarPage />} />
          <Route path="team" element={<TeamPage />} />
          <Route path="agent" element={<AgentPage />} />
          <Route path="agent/guide" element={<AgentGuidePage />} />
          <Route path="terminal" element={<TerminalPage />} />
          {/* /route is the canonical "give me a way forward" URL — the user
              typed it as a discovery probe. Send them to /browse where the
              actual paths to a real job live. */}
          <Route path="route" element={<Navigate to="/browse" replace />} />
          <Route path="*" element={<NotFoundPage />} />
        </Route>

        {/* Hindi mirror (10.5.8) — same children, same gating, /hi prefix.
            Doubling the manifest is intentional: deep-linked /hi URLs
            are shareable, indexable, and survive copy-paste, which a
            strip-on-mount approach would silently break. When a new
            screen is added, mirror it here. Layouts mirror the English
            config 1:1 (PublicLayout for marketing / auth, DashboardLayout
            for the app shell, RecruiterLayout for the marketplace). */}
        <Route path="/hi" element={<PublicLayout />}>
          <Route index element={<LandingPage />} />
          <Route path="register" element={<RegisterPage />} />
          <Route path="auth/login" element={<Navigate to="/hi/login" replace />} />
        </Route>
        <Route path="/hi" element={<DashboardLayout />}>
          <Route path="login" element={<LoginPage />} />
          <Route path="auth/callback" element={<AuthCallbackPage />} />
          <Route path="profile" element={<ProfilePage />} />
          <Route path="browse" element={<BrowsePage />} />
          <Route path="role/:slug" element={<RoleDetailPage />} />
          <Route path="interview/:applicationId" element={<InterviewPage />} />
          <Route path="onboard/:assignmentId" element={<OnboardPage />} />
          <Route path="sprint/:sprintId" element={<SprintPage />} />
          <Route path="sprint" element={<SprintPage />} />
          <Route path="shadow-week" element={<ShadowWeekPage />} />
          <Route path="translation-lab" element={<TranslationLabPage />} />
          <Route path="portfolio" element={<PortfolioPage />} />
          <Route path="capstone" element={<CapstonePage />} />
          <Route path="certs" element={<CertsPage />} />
          <Route path="promotion" element={<PromotionPage />} />
          <Route path="crisis" element={<CrisisPage />} />
          <Route path="inbox" element={<InboxPage />} />
          <Route path="resign" element={<ResignationPage />} />
          <Route path="notebook" element={<NotebookPage />} />
          <Route path="embeds" element={<EmbedWorkspacePage />} />
          <Route path="channels" element={<ChannelsPage />} />
          <Route path="dm" element={<DMPage />} />
          <Route path="mail" element={<MailPage />} />
          <Route path="calendar" element={<CalendarPage />} />
          <Route path="team" element={<TeamPage />} />
          <Route path="agent" element={<AgentPage />} />
          <Route path="route" element={<Navigate to="/hi/browse" replace />} />
          <Route path="terminal" element={<TerminalPage />} />
          <Route path="*" element={<NotFoundPage />} />
        </Route>
        <Route path="/hi/recruiter" element={<RecruiterLayout />}>
          <Route index element={<RecruiterSearchPage />} />
          <Route path="search" element={<RecruiterSearchPage />} />
          <Route path="candidate/:userId" element={<RecruiterCandidatePage />} />
        </Route>
        <Route path="/hi/admin" element={<AdminLayout />}>
          <Route index element={<AdminUsersPage />} />
          <Route path="users" element={<AdminUsersPage />} />
          <Route path="companies" element={<AdminCompaniesPage />} />
        </Route>
      </Routes>
    </LocaleRouter>
  );
}
