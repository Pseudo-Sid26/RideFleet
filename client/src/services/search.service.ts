// Search service for managing recent searches and popular destinations
const RECENT_SEARCHES_KEY = 'ridefleet_recent_searches';
const MAX_RECENT_SEARCHES = 10;

export interface SearchEntry {
  id: string;
  type: 'location' | 'car' | 'trip';
  query: string;
  details?: {
    city?: string;
    state?: string;
    coordinates?: [number, number];
    make?: string;
    model?: string;
    tripType?: string;
    pickupCity?: string;
    dropCity?: string;
  };
  timestamp: number;
}

export interface PopularDestination {
  id: string;
  name: string;
  city: string;
  state: string;
  searchCount: number;
  imageUrl?: string;
  coordinates?: [number, number];
}

// Default popular destinations in India
const DEFAULT_POPULAR_DESTINATIONS: PopularDestination[] = [
  {
    id: 'delhi',
    name: 'New Delhi',
    city: 'New Delhi',
    state: 'Delhi',
    searchCount: 15000,
    imageUrl: '/images/destinations/delhi.jpg',
    coordinates: [28.6139, 77.2090],
  },
  {
    id: 'mumbai',
    name: 'Mumbai',
    city: 'Mumbai',
    state: 'Maharashtra',
    searchCount: 14500,
    imageUrl: '/images/destinations/mumbai.jpg',
    coordinates: [19.0760, 72.8777],
  },
  {
    id: 'bangalore',
    name: 'Bangalore',
    city: 'Bangalore',
    state: 'Karnataka',
    searchCount: 12000,
    imageUrl: '/images/destinations/bangalore.jpg',
    coordinates: [12.9716, 77.5946],
  },
  {
    id: 'hyderabad',
    name: 'Hyderabad',
    city: 'Hyderabad',
    state: 'Telangana',
    searchCount: 10000,
    imageUrl: '/images/destinations/hyderabad.jpg',
    coordinates: [17.3850, 78.4867],
  },
  {
    id: 'chennai',
    name: 'Chennai',
    city: 'Chennai',
    state: 'Tamil Nadu',
    searchCount: 9500,
    imageUrl: '/images/destinations/chennai.jpg',
    coordinates: [13.0827, 80.2707],
  },
  {
    id: 'pune',
    name: 'Pune',
    city: 'Pune',
    state: 'Maharashtra',
    searchCount: 8000,
    imageUrl: '/images/destinations/pune.jpg',
    coordinates: [18.5204, 73.8567],
  },
  {
    id: 'jaipur',
    name: 'Jaipur',
    city: 'Jaipur',
    state: 'Rajasthan',
    searchCount: 7500,
    imageUrl: '/images/destinations/jaipur.jpg',
    coordinates: [26.9124, 75.7873],
  },
  {
    id: 'goa',
    name: 'Goa',
    city: 'Panaji',
    state: 'Goa',
    searchCount: 11000,
    imageUrl: '/images/destinations/goa.jpg',
    coordinates: [15.4909, 73.8278],
  },
  {
    id: 'kolkata',
    name: 'Kolkata',
    city: 'Kolkata',
    state: 'West Bengal',
    searchCount: 7000,
    imageUrl: '/images/destinations/kolkata.jpg',
    coordinates: [22.5726, 88.3639],
  },
  {
    id: 'ahmedabad',
    name: 'Ahmedabad',
    city: 'Ahmedabad',
    state: 'Gujarat',
    searchCount: 6500,
    imageUrl: '/images/destinations/ahmedabad.jpg',
    coordinates: [23.0225, 72.5714],
  },
];

const searchService = {
  // Get recent searches from localStorage
  getRecentSearches: (): SearchEntry[] => {
    try {
      const stored = localStorage.getItem(RECENT_SEARCHES_KEY);
      if (!stored) return [];
      const searches: SearchEntry[] = JSON.parse(stored);
      // Sort by timestamp (most recent first)
      return searches.sort((a, b) => b.timestamp - a.timestamp);
    } catch (error) {
      console.error('Error reading recent searches:', error);
      return [];
    }
  },

  // Add a search entry
  addRecentSearch: (entry: Omit<SearchEntry, 'id' | 'timestamp'>): void => {
    try {
      const searches = searchService.getRecentSearches();
      
      // Remove duplicate entries with same query and type
      const filtered = searches.filter(
        (s) => !(s.type === entry.type && s.query.toLowerCase() === entry.query.toLowerCase())
      );

      // Add new entry at the beginning
      const newEntry: SearchEntry = {
        ...entry,
        id: `${Date.now()}-${Math.random().toString(36).substr(2, 9)}`,
        timestamp: Date.now(),
      };

      filtered.unshift(newEntry);

      // Keep only the most recent searches
      const trimmed = filtered.slice(0, MAX_RECENT_SEARCHES);

      localStorage.setItem(RECENT_SEARCHES_KEY, JSON.stringify(trimmed));
    } catch (error) {
      console.error('Error saving recent search:', error);
    }
  },

  // Remove a specific search entry
  removeRecentSearch: (id: string): void => {
    try {
      const searches = searchService.getRecentSearches();
      const filtered = searches.filter((s) => s.id !== id);
      localStorage.setItem(RECENT_SEARCHES_KEY, JSON.stringify(filtered));
    } catch (error) {
      console.error('Error removing recent search:', error);
    }
  },

  // Clear all recent searches
  clearRecentSearches: (): void => {
    try {
      localStorage.removeItem(RECENT_SEARCHES_KEY);
    } catch (error) {
      console.error('Error clearing recent searches:', error);
    }
  },

  // Get popular destinations
  getPopularDestinations: (limit: number = 6): PopularDestination[] => {
    // In a real app, this would fetch from an API based on actual search data
    // For now, return default popular destinations
    return DEFAULT_POPULAR_DESTINATIONS
      .sort((a, b) => b.searchCount - a.searchCount)
      .slice(0, limit);
  },

  // Search for locations (mock implementation - would integrate with geocoding API)
  searchLocations: async (query: string): Promise<PopularDestination[]> => {
    // Filter from popular destinations that match the query
    const normalizedQuery = query.toLowerCase();
    return DEFAULT_POPULAR_DESTINATIONS.filter(
      (dest) =>
        dest.name.toLowerCase().includes(normalizedQuery) ||
        dest.city.toLowerCase().includes(normalizedQuery) ||
        dest.state.toLowerCase().includes(normalizedQuery)
    );
  },

  // Get search suggestions combining recent and popular
  getSearchSuggestions: (query: string = ''): { recent: SearchEntry[]; popular: PopularDestination[] } => {
    const recent = searchService.getRecentSearches();
    const popular = searchService.getPopularDestinations(4);

    if (!query) {
      return { recent: recent.slice(0, 5), popular };
    }

    const normalizedQuery = query.toLowerCase();
    
    const filteredRecent = recent.filter((s) =>
      s.query.toLowerCase().includes(normalizedQuery) ||
      s.details?.city?.toLowerCase().includes(normalizedQuery)
    );

    const filteredPopular = DEFAULT_POPULAR_DESTINATIONS.filter(
      (dest) =>
        dest.name.toLowerCase().includes(normalizedQuery) ||
        dest.city.toLowerCase().includes(normalizedQuery)
    ).slice(0, 4);

    return { recent: filteredRecent.slice(0, 5), popular: filteredPopular };
  },
};

export default searchService;
