import { DietaryType } from './food';

export interface CustomizationOption {
  id: string;
  groupId: string;
  name: string;
  additionalPrice: number;
  dietaryType?: DietaryType;
  isAvailable: boolean;
  isDefault?: boolean;
  isDemoData: true;
}

export interface CustomizationGroup {
  id: string;
  name: string;
  description?: string;
  required: boolean;
  selectionType: 'single' | 'multiple';
  minSelections: number;
  maxSelections: number;
  options: CustomizationOption[];
}

export interface CustomizationProfile {
  id: string;
  name: string;
  categoryKeys: string[];
  groups: CustomizationGroup[];
  isDemoData: true;
}

export interface CustomizationSelection {
  groupId: string;
  groupName: string;
  optionIds: string[];
  optionNames: string[];
  adjustmentTotal: number;
}

export type SelectedCustomization = CustomizationSelection;
