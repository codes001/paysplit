/** Opens the nav's notifications drawer from elsewhere on the page (the hero's "View" link). */
export const OPEN_NOTIFICATIONS = "ps:open-notifications";
export const openNotifications = () => window.dispatchEvent(new Event(OPEN_NOTIFICATIONS));

/** Opens the profile & account-details panel ("View Account Details"). */
export const OPEN_PROFILE = "ps:open-profile";
export const openProfile = () => window.dispatchEvent(new Event(OPEN_PROFILE));
