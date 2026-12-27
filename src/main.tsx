import { StrictMode, lazy, Suspense } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter, Route, Routes } from 'react-router-dom';
import { LanguageProvider } from './components/Language';
import { Layout } from './components/Layout';
import { HomePage } from './pages/HomePage';
import { StatisticsPage } from './pages/StatisticsPage';
import { VerifyPage } from './pages/VerifyPage';
import { ResendPage } from './pages/ResendPage';
import { LegalPage } from './pages/LegalPage';
import './styles.css';

const SurveyPage = lazy(() => import('./features/survey/SurveyPage').then((module) => ({ default: module.SurveyPage })));
const AdminPage = lazy(() => import('./features/admin/AdminPage').then((module) => ({ default: module.AdminPage })));

createRoot(document.getElementById('root')!).render(
  <StrictMode><LanguageProvider><BrowserRouter><Suspense fallback={<div className="container page-space">Loading…</div>}><Routes>
    <Route element={<Layout/>}>
      <Route index element={<HomePage/>}/>
      <Route path="survey" element={<SurveyPage/>}/>
      <Route path="statistics" element={<StatisticsPage/>}/>
      <Route path="verify" element={<VerifyPage/>}/>
      <Route path="resend" element={<ResendPage/>}/>
      <Route path="privacy" element={<LegalPage kind="privacy"/>}/>
      <Route path="rules" element={<LegalPage kind="rules"/>}/>
      <Route path="admin/*" element={<AdminPage/>}/>
      <Route path="*" element={<HomePage/>}/>
    </Route>
  </Routes></Suspense></BrowserRouter></LanguageProvider></StrictMode>,
);
