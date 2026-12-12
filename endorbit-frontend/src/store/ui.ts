import { create } from "zustand";

interface UiState {
  mobileMenuOpen: boolean;
  filtersOpen: boolean;
  setMobileMenu: (open: boolean) => void;
  setFiltersOpen: (open: boolean) => void;
}

export const useUiStore = create<UiState>((set) => ({
  mobileMenuOpen: false,
  filtersOpen: false,
  setMobileMenu: (open) => set({ mobileMenuOpen: open }),
  setFiltersOpen: (open) => set({ filtersOpen: open }),
}));