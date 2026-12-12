import FulfillmentsPage from './FulfillmentsPage.jsx';
import HamperDetailPage from './HamperDetailPage.jsx';
import HampersPage from './HampersPage.jsx';

// Staff portal pages, shown under /staff.
// Each entry is { path, label, element }. Entries with a label appear in the navigation bar
// (ARCHITECTURE.md 3.5). Append new pages at the end.
const routes = [
  { path: 'hampers', label: 'Hampers', element: <HampersPage /> },
  { path: 'hampers/:id', element: <HamperDetailPage /> },
  { path: 'fulfillments', label: 'Fulfillments', element: <FulfillmentsPage /> },
];

export default routes;
