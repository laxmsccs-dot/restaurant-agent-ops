/** Day 5 — simple role model (learning stand-in for Firebase Auth). */

export const ROLES = {
  OWNER: 'owner',
  STAFF: 'staff',
  KITCHEN: 'kitchen',
};

export const ROLE_LABELS = {
  [ROLES.OWNER]: 'Owner',
  [ROLES.STAFF]: 'Staff / Waiter',
  [ROLES.KITCHEN]: 'Kitchen',
};

export const ROLE_STORAGE_KEY = 'rao_role';

export function canEditMenu(role) {
  return role === ROLES.OWNER;
}

export function canCreateOrders(role) {
  return role === ROLES.OWNER || role === ROLES.STAFF;
}

export function canUpdateOrderStatus(role) {
  return role === ROLES.OWNER || role === ROLES.STAFF || role === ROLES.KITCHEN;
}

export function canViewInsights(role) {
  return role === ROLES.OWNER;
}

export function canUseChat(role) {
  return role === ROLES.OWNER || role === ROLES.STAFF;
}

export function canAskInsightsAgent(role) {
  return role === ROLES.OWNER;
}
