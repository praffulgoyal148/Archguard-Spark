import { createContext, useContext } from "react";

type DesignerNavigationContextValue = {
  open: boolean;
  toggle: () => void;
};

export const DesignerNavigationContext = createContext<DesignerNavigationContextValue | null>(null);

export function useDesignerNavigation() {
  return useContext(DesignerNavigationContext);
}
