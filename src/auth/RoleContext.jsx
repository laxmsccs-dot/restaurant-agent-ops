import { createContext, useContext, useEffect, useState } from 'react';
import {
  ROLES,
  ROLE_STORAGE_KEY,
  ROLE_LABELS,
  canEditMenu,
  canCreateOrders,
  canUpdateOrderStatus,
  canViewInsights,
  canUseChat,
  canAskInsightsAgent,
  canManagePayments,
  canViewBilling,
  canManageStock,
  canViewStock,
} from './roles.js';

const RoleContext = createContext(null);

export function RoleProvider({ children }) {
  const [role, setRoleState] = useState(() => {
    const saved = localStorage.getItem(ROLE_STORAGE_KEY);
    return Object.values(ROLES).includes(saved) ? saved : ROLES.OWNER;
  });

  useEffect(() => {
    localStorage.setItem(ROLE_STORAGE_KEY, role);
  }, [role]);

  function setRole(next) {
    if (Object.values(ROLES).includes(next)) setRoleState(next);
  }

  const value = {
    role,
    setRole,
    label: ROLE_LABELS[role],
    canEditMenu: canEditMenu(role),
    canCreateOrders: canCreateOrders(role),
    canUpdateOrderStatus: canUpdateOrderStatus(role),
    canViewInsights: canViewInsights(role),
    canUseChat: canUseChat(role),
    canAskInsightsAgent: canAskInsightsAgent(role),
    canManagePayments: canManagePayments(role),
    canViewBilling: canViewBilling(role),
    canManageStock: canManageStock(role),
    canViewStock: canViewStock(role),
  };

  return <RoleContext.Provider value={value}>{children}</RoleContext.Provider>;
}

export function useRole() {
  const ctx = useContext(RoleContext);
  if (!ctx) throw new Error('useRole must be used inside RoleProvider');
  return ctx;
}
