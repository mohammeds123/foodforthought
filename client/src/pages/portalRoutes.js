import donorRoutes from './donor/routes.jsx';
import householdRoutes from './household/routes.jsx';
import staffRoutes from './staff/routes.jsx';
import volunteerRoutes from './volunteer/routes.jsx';

// Each role's pages. App.jsx builds the routes from this and Layout builds the navigation.
export const portalRoutes = {
  staff: staffRoutes,
  volunteer: volunteerRoutes,
  household: householdRoutes,
  donor: donorRoutes,
};
