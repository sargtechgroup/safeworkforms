import React, { useState, useEffect, lazy, Suspense } from 'react';
import { Routes, Route, Navigate, useLocation } from 'react-router-dom';
import { useAuth } from './context/useAuth';
import TopHeader from './components/TopHeader';
import Sidebar from './components/Sidebar';
import Login from './pages/Login';
import OfflineSyncBanner from './components/OfflineSyncBanner';
import ProfileSetupModal from './components/ProfileSetupModal';
import IdleSessionGuard from './components/IdleSessionGuard';
import SafetyAndrew from './components/SafetyAndrew';
import { Loader2 } from 'lucide-react';

// Code-split route pages for fast mobile / field LTE loading
const Dashboard = lazy(() => import('./pages/Dashboard'));
const Divisions = lazy(() => import('./pages/Divisions'));
const FormsList = lazy(() => import('./pages/FormsList'));
const FormFill = lazy(() => import('./pages/FormFill'));
const FormBuilder = lazy(() => import('./pages/FormBuilder'));
const JobsList = lazy(() => import('./pages/JobsList'));
const JobDetail = lazy(() => import('./pages/JobDetail'));
const Resources = lazy(() => import('./pages/Resources'));
const ResourceDetail = lazy(() => import('./pages/ResourceDetail'));
const Audits = lazy(() => import('./pages/Audits'));
const Metrics = lazy(() => import('./pages/Metrics'));
const History = lazy(() => import('./pages/History'));
const Settings = lazy(() => import('./pages/Settings'));
const RemoteSign = lazy(() => import('./pages/RemoteSign'));
const CorrectiveActions = lazy(() => import('./pages/CorrectiveActions'));
const Certifications = lazy(() => import('./pages/Certifications'));
const Equipment = lazy(() => import('./pages/Equipment'));
const Schedules = lazy(() => import('./pages/Schedules'));
const EnterpriseHub = lazy(() => import('./pages/EnterpriseHub'));
const WorkerProfile = lazy(() => import('./pages/WorkerProfile'));
const PublicPassport = lazy(() => import('./pages/PublicPassport'));
const Incidents = lazy(() => import('./pages/Incidents'));
const Permits = lazy(() => import('./pages/Permits'));
const SiteMuster = lazy(() => import('./pages/SiteMuster'));
const SdsBinder = lazy(() => import('./pages/SdsBinder'));
const Vendors = lazy(() => import('./pages/Vendors'));
const VendorPortal = lazy(() => import('./pages/VendorPortal'));
const Training = lazy(() => import('./pages/Training'));
const HelpDocs = lazy(() => import('./pages/HelpDocs'));
const JhscDrills = lazy(() => import('./pages/JhscDrills'));
const WorkerCompliance = lazy(() => import('./pages/WorkerCompliance'));
const JourneyManagement = lazy(() => import('./pages/JourneyManagement'));
const LegalPolicies = lazy(() => import('./pages/LegalPolicies'));

function ProtectedRoute({ children, adminOnly = false, safetyOrAdminOnly = false }) {
  const { user, loading, isAdmin, canViewAudits } = useAuth();
  const location = useLocation();

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-white text-slate-500">
        <Loader2 className="w-8 h-8 animate-spin text-amber-500" />
      </div>
    );
  }

  if (!user) {
    return <Navigate to="/login" state={{ from: location }} replace />;
  }

  if (adminOnly && !isAdmin) {
    return <Navigate to="/" replace />;
  }

  if (safetyOrAdminOnly && !canViewAudits) {
    return <Navigate to="/" replace />;
  }

  return children;
}

export default function App() {
  const { user, token } = useAuth();
  const location = useLocation();
  const isRemoteSignPage =
    location.pathname.startsWith('/sign-remote') ||
    location.pathname.startsWith('/passport') ||
    location.pathname.startsWith('/vendor-portal') ||
    location.pathname.startsWith('/sds-binder');

  const [divisions, setDivisions] = useState([]);
  const [activeDivision, setActiveDivision] = useState(null);

  useEffect(() => {
    if (token) {
      fetch('/api/divisions', { headers: { Authorization: `Bearer ${token}` } })
        .then((res) => (res.ok ? res.json() : []))
        .then((data) => {
          setDivisions(data);
          if (user?.divisions && user.divisions.length > 0 && !activeDivision) {
            const first = data.find(d => user.divisions.some(ud => ud.id === d.id));
            if (first) setActiveDivision(first);
          }
        })
        .catch(() => { });
    }
  }, [token, user]);

  // Keep company UUID in the browser address bar whenever logged in
  useEffect(() => {
    if (user && !isRemoteSignPage) {
      const companyUuid = user.companyUuid || 'e6365603-dd97-49d5-afbe-7df91db57573';
      const searchParams = new URLSearchParams(window.location.search);
      if (searchParams.get('company') !== companyUuid) {
        searchParams.set('company', companyUuid);
        const newUrl = `${window.location.pathname}?${searchParams.toString()}${window.location.hash}`;
        window.history.replaceState(null, '', newUrl);
      }
    }
  }, [user, location.pathname, location.search, isRemoteSignPage]);

  return (
    <div className="min-h-screen bg-white flex flex-col font-sans text-slate-900 select-none">
      {user && !isRemoteSignPage && (
        <TopHeader
          activeDivision={activeDivision}
          setActiveDivision={setActiveDivision}
          divisions={divisions}
          user={user}
        />
      )}
      {user && !isRemoteSignPage && <OfflineSyncBanner />}
      {user && !isRemoteSignPage && <ProfileSetupModal />}
      {user && !isRemoteSignPage && <IdleSessionGuard />}
      {user && !isRemoteSignPage && <SafetyAndrew />}

      <div className="flex-1 flex overflow-hidden">
        {user && !isRemoteSignPage && <Sidebar />}

        <main className="flex-1 min-w-0 bg-white overflow-y-auto overflow-x-hidden pb-16 md:pb-0">
          <div className="h-full">
            <Suspense
              fallback={
                <div className="h-full min-h-[50vh] flex items-center justify-center text-slate-500">
                  <Loader2 className="w-7 h-7 animate-spin text-amber-500" />
                </div>
              }
            >
            <Routes>
              {/* Public Remote Signing, Worker QR Passport, Vendor Portal, Public SDS Binder & Legal/Privacy Policies */}
              <Route path="/sign-remote/:token" element={<RemoteSign />} />
              <Route path="/passport/:token" element={<PublicPassport />} />
              <Route path="/vendor-portal/:token" element={<VendorPortal />} />
              <Route path="/sds-binder/:companyId" element={<SdsBinder publicMode />} />
              <Route path="/legal" element={<LegalPolicies />} />
              <Route path="/privacy" element={<LegalPolicies defaultPolicyId="privacy-policy" />} />
              <Route path="/terms" element={<LegalPolicies defaultPolicyId="terms-esignature" />} />
              <Route path="/security-policy" element={<LegalPolicies defaultPolicyId="information-security" />} />

              <Route path="/login" element={!user ? <Login /> : <Navigate to="/" replace />} />
              <Route
                path="/"
                element={
                  <ProtectedRoute>
                    <Dashboard activeDivision={activeDivision} />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/forms"
                element={
                  <ProtectedRoute>
                    <FormsList activeDivision={activeDivision} />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/forms/:id/sign"
                element={
                  <ProtectedRoute>
                    <FormFill activeDivision={activeDivision} />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/resources"
                element={
                  <ProtectedRoute>
                    <Resources activeDivision={activeDivision} />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/resources/:id"
                element={
                  <ProtectedRoute>
                    <ResourceDetail activeDivision={activeDivision} />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/jobs"
                element={
                  <ProtectedRoute>
                    <JobsList activeDivision={activeDivision} />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/jobs/:id"
                element={
                  <ProtectedRoute>
                    <JobDetail activeDivision={activeDivision} />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/audits"
                element={
                  <ProtectedRoute safetyOrAdminOnly>
                    <Audits activeDivision={activeDivision} />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/metrics"
                element={
                  <ProtectedRoute safetyOrAdminOnly>
                    <Metrics activeDivision={activeDivision} />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/actions"
                element={
                  <ProtectedRoute>
                    <CorrectiveActions activeDivision={activeDivision} />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/certifications"
                element={
                  <ProtectedRoute>
                    <Certifications activeDivision={activeDivision} />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/equipment"
                element={
                  <ProtectedRoute>
                    <Equipment activeDivision={activeDivision} />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/schedules"
                element={
                  <ProtectedRoute safetyOrAdminOnly>
                    <Schedules activeDivision={activeDivision} />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/enterprise"
                element={
                  <ProtectedRoute safetyOrAdminOnly>
                    <EnterpriseHub activeDivision={activeDivision} />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/profile"
                element={
                  <ProtectedRoute>
                    <WorkerProfile />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/workers/:userId"
                element={
                  <ProtectedRoute>
                    <WorkerProfile />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/incidents"
                element={
                  <ProtectedRoute>
                    <Incidents activeDivision={activeDivision} />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/permits"
                element={
                  <ProtectedRoute>
                    <Permits activeDivision={activeDivision} />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/site-muster"
                element={
                  <ProtectedRoute>
                    <SiteMuster activeDivision={activeDivision} />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/sds"
                element={
                  <ProtectedRoute>
                    <SdsBinder activeDivision={activeDivision} />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/vendors"
                element={
                  <ProtectedRoute safetyOrAdminOnly>
                    <Vendors />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/training"
                element={
                  <ProtectedRoute>
                    <Training activeDivision={activeDivision} />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/help"
                element={
                  <ProtectedRoute>
                    <HelpDocs />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/jhsc"
                element={
                  <ProtectedRoute>
                    <JhscDrills activeDivision={activeDivision} />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/worker-compliance"
                element={
                  <ProtectedRoute>
                    <WorkerCompliance activeDivision={activeDivision} />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/journey"
                element={
                  <ProtectedRoute>
                    <JourneyManagement activeDivision={activeDivision} />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/history"
                element={
                  <ProtectedRoute>
                    <History activeDivision={activeDivision} />
                  </ProtectedRoute>
                }
              />

              {/* Admin Only Routes */}
              <Route
                path="/divisions"
                element={
                  <ProtectedRoute>
                    <Divisions />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/form-builder"
                element={
                  <ProtectedRoute safetyOrAdminOnly>
                    <FormBuilder />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/form-builder/:id"
                element={
                  <ProtectedRoute safetyOrAdminOnly>
                    <FormBuilder />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/settings"
                element={
                  <ProtectedRoute>
                    <Settings />
                  </ProtectedRoute>
                }
              />

              <Route path="*" element={<Navigate to="/" replace />} />
            </Routes>
            </Suspense>
          </div>
        </main>
      </div>
    </div>
  );
}
