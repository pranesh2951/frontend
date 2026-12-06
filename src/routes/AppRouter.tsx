import React from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AppShell } from '@/layouts/AppShell';
import { AuditCentrePage } from '@/pages/AuditCentrePage';
import { DependencyMapPage } from '@/pages/DependencyMapPage';
import { IncidentDetailPage } from '@/pages/IncidentDetailPage';
import { IncidentHistoryPage } from '@/pages/IncidentHistoryPage';
import { IncidentsPage } from '@/pages/IncidentsPage';
import { InfrastructurePage } from '@/pages/InfrastructurePage';
import { InvestigationPage } from '@/pages/InvestigationPage';
import { OverviewPage } from '@/pages/OverviewPage';
import { ReasoningExplorerPage } from '@/pages/ReasoningExplorerPage';
import { RecoveryConsolePage } from '@/pages/RecoveryConsolePage';
import { RepairCentrePage } from '@/pages/RepairCentrePage';
import { ScenarioSimulatorPage } from '@/pages/ScenarioSimulatorPage';
import { ServiceDetailPage } from '@/pages/ServiceDetailPage';
import { ServicesPage } from '@/pages/ServicesPage';
import { SettingsPage } from '@/pages/SettingsPage';

export const AppRouter: React.FC = () => (
  <BrowserRouter basename={import.meta.env.BASE_URL}>
    <Routes>
      <Route element={<AppShell />}>
        <Route path="/" element={<OverviewPage />} />
        <Route path="/infrastructure" element={<InfrastructurePage />} />
        <Route path="/services" element={<ServicesPage />} />
        <Route path="/services/:serviceId" element={<ServiceDetailPage />} />
        <Route path="/incidents" element={<IncidentsPage />} />
        <Route path="/incidents/:incidentId" element={<IncidentDetailPage />} />
        <Route path="/intelligence" element={<ReasoningExplorerPage />} />
        <Route path="/investigation" element={<InvestigationPage />} />
        <Route path="/dependencies" element={<DependencyMapPage />} />
        <Route path="/repair-centre" element={<RepairCentrePage />} />
        <Route path="/recovery" element={<RecoveryConsolePage />} />
        <Route path="/simulator" element={<ScenarioSimulatorPage />} />
        <Route path="/audit" element={<AuditCentrePage />} />
        <Route path="/history" element={<IncidentHistoryPage />} />
        <Route path="/settings" element={<SettingsPage />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Route>
    </Routes>
  </BrowserRouter>
);
