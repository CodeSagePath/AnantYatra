import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { normaliseUnit, type DistanceUnit } from '../utils/units';

interface UnitsState {
  unit: DistanceUnit;
  setUnit: (unit: DistanceUnit) => void;
}

export const useUnitsStore = create<UnitsState>()(
  persist(
    (set) => ({ unit: 'km', setUnit: (unit) => set({ unit: normaliseUnit(unit) }) }),
    { name: 'anantyatra-units' },
  ),
);

