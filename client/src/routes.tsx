import { lazy, ReactNode, Suspense } from 'react';
import { createBrowserRouter } from 'react-router-dom';
import { Loading, RequireAuth } from './components/bits';
import Layout from './components/Layout';
import { ForgotPassword, ResetPassword, VerifyEmail } from './pages/AccountLink';
import Auth from './pages/Auth';
import CourseDetail from './pages/CourseDetail';
import Compare from './pages/Compare';
import Courses from './pages/Courses';
import Faculty from './pages/Faculty';
import Forum from './pages/Forum';
import Home from './pages/Home';
import NotFound from './pages/NotFound';
import Planner from './pages/Planner';
import Profile from './pages/Profile';
import Thread from './pages/Thread';

const Study = lazy(() => import('./pages/Study'));
const Watch = lazy(() => import('./pages/Watch'));
const Admin = lazy(() => import('./pages/Admin'));
const Cgpa = lazy(() => import('./pages/Cgpa'));

const later = (page: ReactNode) => (
  <Suspense fallback={<div className="page"><Loading /></div>}>{page}</Suspense>
);

const router = createBrowserRouter([
  { path: '/login', element: <Auth /> },
  { path: '/verify', element: <VerifyEmail /> },
  { path: '/forgot', element: <ForgotPassword /> },
  { path: '/reset', element: <ResetPassword /> },
  {
    element: <Layout />,
    children: [
      { path: '/', element: <Home /> },
      { path: '/courses', element: <Courses /> },
      { path: '/courses/:code', element: <CourseDetail /> },
      { path: '/compare', element: <Compare /> },
      { path: '/faculty/:initials', element: <Faculty /> },
      { path: '/watch', element: later(<Watch />) },
      { path: '/forum', element: <Forum /> },
      { path: '/forum/:id', element: <Thread /> },
      { path: '/study', element: <RequireAuth>{later(<Study />)}</RequireAuth> },
      { path: '/cgpa', element: later(<Cgpa />) },
      { path: '/planner', element: <RequireAuth><Planner /></RequireAuth> },
      { path: '/profile', element: <RequireAuth><Profile /></RequireAuth> },
      { path: '/admin', element: <RequireAuth admin>{later(<Admin />)}</RequireAuth> },
      { path: '*', element: <NotFound /> },
    ],
  },
]);

export default router;
