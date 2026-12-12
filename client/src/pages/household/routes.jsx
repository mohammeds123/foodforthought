import ContactPage from './ContactPage.jsx';
import HampersPage from './HampersPage.jsx';

// Household portal pages, shown under /household.
// Each entry is { path, label, element }. Entries with a label appear in the navigation bar
// (ARCHITECTURE.md 3.5). Append new pages at the end.
const routes = [
  { path: 'hampers', label: 'My hampers', element: <HampersPage /> },
  { path: 'contact', label: 'Contact info', element: <ContactPage /> },
];

export default routes;
