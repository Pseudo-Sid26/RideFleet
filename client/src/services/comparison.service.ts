// Car comparison utility service
const COMPARISON_KEY = 'car_comparison_list';
const MAX_COMPARE_ITEMS = 4;

export interface ComparisonCar {
  _id: string;
  details: {
    make: string;
    model: string;
    year: number;
    registrationNumber: string;
    color: string;
  };
  category: {
    type: string;
    seatingCapacity: number;
    fuelType: string;
    transmission: string;
  };
  features: {
    ac: boolean;
    gps: boolean;
    bluetooth: boolean;
    usbCharger: boolean;
    musicSystem: boolean;
    sunroof: boolean;
    airbags: number;
    luggageCapacity: number;
  };
  pricing: {
    basePrice: number;
    pricePerKm: number;
    driverCharges: number;
    nightCharges: number;
  };
  ratings: {
    average: number;
    count: number;
  };
  images: string[];
  owner?: {
    profile: {
      firstName: string;
      lastName: string;
    };
    ratings?: {
      average: number;
    };
  };
}

class ComparisonService {
  // Get all cars in comparison list
  getComparisonList(): ComparisonCar[] {
    try {
      const stored = localStorage.getItem(COMPARISON_KEY);
      return stored ? JSON.parse(stored) : [];
    } catch {
      return [];
    }
  }

  // Add a car to comparison list
  addToComparison(car: ComparisonCar): { success: boolean; message: string } {
    const list = this.getComparisonList();
    
    // Check if already in list
    if (list.some((c) => c._id === car._id)) {
      return { success: false, message: 'Car already in comparison list' };
    }
    
    // Check max limit
    if (list.length >= MAX_COMPARE_ITEMS) {
      return { success: false, message: `Maximum ${MAX_COMPARE_ITEMS} cars can be compared at once` };
    }
    
    list.push(car);
    localStorage.setItem(COMPARISON_KEY, JSON.stringify(list));
    
    // Dispatch custom event for components to listen
    window.dispatchEvent(new CustomEvent('comparisonListUpdated', { detail: list }));
    
    return { success: true, message: 'Car added to comparison' };
  }

  // Remove a car from comparison list
  removeFromComparison(carId: string): void {
    const list = this.getComparisonList();
    const newList = list.filter((c) => c._id !== carId);
    localStorage.setItem(COMPARISON_KEY, JSON.stringify(newList));
    
    // Dispatch custom event
    window.dispatchEvent(new CustomEvent('comparisonListUpdated', { detail: newList }));
  }

  // Clear entire comparison list
  clearComparison(): void {
    localStorage.removeItem(COMPARISON_KEY);
    window.dispatchEvent(new CustomEvent('comparisonListUpdated', { detail: [] }));
  }

  // Check if a car is in comparison list
  isInComparison(carId: string): boolean {
    const list = this.getComparisonList();
    return list.some((c) => c._id === carId);
  }

  // Get count of cars in comparison
  getComparisonCount(): number {
    return this.getComparisonList().length;
  }

  // Subscribe to comparison list changes
  subscribe(callback: (list: ComparisonCar[]) => void): () => void {
    const handler = (event: Event) => {
      callback((event as CustomEvent).detail);
    };
    window.addEventListener('comparisonListUpdated', handler);
    return () => window.removeEventListener('comparisonListUpdated', handler);
  }
}

export const comparisonService = new ComparisonService();
