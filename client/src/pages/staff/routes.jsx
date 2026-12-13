import DonationDetailPage from './DonationDetailPage.jsx';
import DonationsPage from './DonationsPage.jsx';
import FulfillmentsPage from './FulfillmentsPage.jsx';
import HamperDetailPage from './HamperDetailPage.jsx';
import HampersPage from './HampersPage.jsx';
import VolunteersPage from './VolunteersPage.jsx';
import ShiftsPage from './ShiftsPage.jsx';
import HouseholdDetailPage from './HouseholdDetailPage.jsx';
import HouseholdsPage from './HouseholdsPage.jsx';
import InventoryPage from './InventoryPage.jsx';
import ReportsPage from './ReportsPage.jsx';

// Staff portal pages, shown under /staff.
// Each entry is { path, label, element }. Entries with a label appear in the navigation bar
// (ARCHITECTURE.md 3.5). Append new pages at the end.
const routes = [
  { path: 'hampers', label: 'Hampers', element: <HampersPage /> },
  { path: 'hampers/:id', element: <HamperDetailPage /> },
  { path: 'volunteers', label: 'Volunteers', element: <VolunteersPage /> },
  { path: 'shifts', label: 'Shifts', element: <ShiftsPage /> },
  { path: 'fulfillments', label: 'Fulfillments', element: <FulfillmentsPage /> },
  { path: 'households', label: 'Households', element: <HouseholdsPage /> },
  { path: 'households/:id', element: <HouseholdDetailPage /> },
  { path: 'donations', label: 'Donations', element: <DonationsPage /> },
  { path: 'donations/:id', element: <DonationDetailPage /> },
  { path: 'inventory', label: 'Inventory', element: <InventoryPage /> },
  { path: 'reports', label: 'Reports', element: <ReportsPage /> },
];

export default routes;
