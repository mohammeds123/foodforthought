import HamperDetailPage from '../staff/HamperDetailPage.jsx';
import HampersPage from '../staff/HampersPage.jsx';
import ShiftsPage from './ShiftsPage.jsx';
import DeliveriesPage from './DeliveriesPage.jsx';

// Volunteer portal pages, shown under /volunteer.
// Each entry is { path, label, element }. Entries with a label appear in the navigation bar
// (ARCHITECTURE.md 3.5). Append new pages at the end.
const routes = [
  { path: 'hampers', label: 'Hampers', element: <HampersPage /> },
  { path: 'hampers/:id', element: <HamperDetailPage /> },
  { path: 'shifts', label: 'Shifts', element: <ShiftsPage /> },
  { path: 'deliveries', label: 'My deliveries', element: <DeliveriesPage /> },
];

export default routes;
