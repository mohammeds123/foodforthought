import ContactPage from './ContactPage.jsx';
import DonationDetailPage from './DonationDetailPage.jsx';
import DonationsPage from './DonationsPage.jsx';

// Donor portal pages, shown under /donor.
// Each entry is { path, label, element }. Entries with a label appear in the navigation bar
// (ARCHITECTURE.md 3.5). Append new pages at the end.
const routes = [
  { path: 'donations', label: 'My donations', element: <DonationsPage /> },
  { path: 'donations/:id', element: <DonationDetailPage /> },
  { path: 'contact', label: 'Contact info', element: <ContactPage /> },
];

export default routes;
