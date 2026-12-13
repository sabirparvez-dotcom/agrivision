import { lazy, Suspense } from 'react';
import { Navigate, Route, Routes, useLocation } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { AppEffects, MissionRunner, TopBar } from '@/components/Shell';
import { Empty, OfflineBanner, PageSkeleton, Toasts, Button } from '@/components/ui';
import { GuidedDirector } from '@/features/demo/GuidedDirector';
import { FarmerLayout } from '@/features/farmer/FarmerLayout';
import { Link } from 'react-router-dom';

const Landing = lazy(() => import('@/features/landing/Landing'));
const DemoPage = lazy(() => import('@/features/demo/DemoPage'));
const Home = lazy(() => import('@/features/farmer/Home'));
const Farms = lazy(() => import('@/features/farmer/Farms'));
const AddFarm = lazy(() => import('@/features/farmer/Farms').then((m) => ({ default: m.AddFarm })));
const Book = lazy(() => import('@/features/farmer/Book'));
const Voice = lazy(() => import('@/features/farmer/Voice'));
const Track = lazy(() => import('@/features/farmer/Track'));
const HealthMap = lazy(() => import('@/features/farmer/HealthMap'));
const Detections = lazy(() => import('@/features/farmer/Detections'));
const Treatment = lazy(() => import('@/features/farmer/Treatment'));
const Safety = lazy(() => import('@/features/farmer/Safety'));
const History = lazy(() => import('@/features/farmer/History'));
const Profile = lazy(() => import('@/features/farmer/Profile'));
const op = () => import('@/features/operator/Operator');
const OperatorLayout = lazy(() => op().then((m) => ({ default: m.OperatorLayout })));
const Jobs = lazy(() => op().then((m) => ({ default: m.Jobs })));
const Mission = lazy(() => op().then((m) => ({ default: m.Mission })));
const Spray = lazy(() => op().then((m) => ({ default: m.Spray })));
const UploadAnalyse = lazy(() => op().then((m) => ({ default: m.UploadAnalyse })));
const Fleet = lazy(() => op().then((m) => ({ default: m.Fleet })));
const ad = () => import('@/features/admin/Admin');
const AdminLayout = lazy(() => ad().then((m) => ({ default: m.AdminLayout })));
const AdminDashboard = lazy(() => ad().then((m) => ({ default: m.AdminDashboard })));
const BulkBooking = lazy(() => ad().then((m) => ({ default: m.BulkBooking })));
const AdminSettings = lazy(() => ad().then((m) => ({ default: m.AdminSettings })));

function NotFound() {
  const { t } = useTranslation();
  return <div className="p-6"><Empty title={t('common.notFound')} action={<Link to="/"><Button>{t('common.backHome')}</Button></Link>} /></div>;
}

export function App() {
  const loc = useLocation();
  const isLanding = loc.pathname === '/';
  return (
    <>
      <a href="#main" className="sr-only focus:not-sr-only focus:fixed focus:left-2 focus:top-2 focus:z-[2000] focus:rounded-lg focus:bg-primary focus:px-3 focus:py-2 focus:text-on-primary">Skip to content</a>
      <AppEffects />
      <MissionRunner />
      <OfflineBanner />
      {!isLanding && <TopBar />}
      <div id="main">
        <Suspense fallback={<PageSkeleton />}>
          <Routes>
            <Route path="/" element={<Landing />} />
            <Route path="/demo" element={<DemoPage />} />
            <Route path="/farmer" element={<FarmerLayout />}>
              <Route index element={<Home />} />
              <Route path="farms" element={<Farms />} />
              <Route path="farms/new" element={<AddFarm />} />
              <Route path="book" element={<Book />} />
              <Route path="voice" element={<Voice />} />
              <Route path="track/:id" element={<Track />} />
              <Route path="map/:farmId" element={<HealthMap />} />
              <Route path="detections/:scanId" element={<Detections />} />
              <Route path="treatment/:scanId" element={<Treatment />} />
              <Route path="safety" element={<Safety />} />
              <Route path="history" element={<History />} />
              <Route path="profile" element={<Profile />} />
            </Route>
            <Route path="/operator" element={<OperatorLayout />}>
              <Route index element={<Jobs />} />
              <Route path="mission/:id" element={<Mission />} />
              <Route path="spray/:id" element={<Spray />} />
              <Route path="upload" element={<UploadAnalyse />} />
              <Route path="fleet" element={<Fleet />} />
            </Route>
            <Route path="/admin" element={<AdminLayout />}>
              <Route index element={<AdminDashboard />} />
              <Route path="bulk" element={<BulkBooking />} />
              <Route path="settings" element={<AdminSettings />} />
            </Route>
            <Route path="/home" element={<Navigate to="/" replace />} />
            <Route path="*" element={<NotFound />} />
          </Routes>
        </Suspense>
      </div>
      <GuidedDirector />
      <Toasts />
    </>
  );
}
