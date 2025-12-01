import React, { useEffect, useRef, useState } from 'react';
import { MapContainer, TileLayer, Marker, Popup, useMap, useMapEvents, Polyline } from 'react-leaflet';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { Box, Typography, TextField, IconButton, Paper, List, ListItem, ListItemText, CircularProgress } from '@mui/material';
import SearchIcon from '@mui/icons-material/Search';
import MyLocationIcon from '@mui/icons-material/MyLocation';

// Fix for default marker icons in React-Leaflet
delete (L.Icon.Default.prototype as any)._getIconUrl;
L.Icon.Default.mergeOptions({
  iconRetinaUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.7.1/images/marker-icon-2x.png',
  iconUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.7.1/images/marker-icon.png',
  shadowUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.7.1/images/marker-shadow.png',
});

// Custom marker icons
const createCustomIcon = (color: string) => {
  return L.divIcon({
    className: 'custom-marker',
    html: `<div style="
      background-color: ${color};
      width: 24px;
      height: 24px;
      border-radius: 50% 50% 50% 0;
      transform: rotate(-45deg);
      border: 2px solid white;
      box-shadow: 0 2px 5px rgba(0,0,0,0.3);
    "></div>`,
    iconSize: [24, 24],
    iconAnchor: [12, 24],
    popupAnchor: [0, -24],
  });
};

const pickupIcon = createCustomIcon('#4caf50'); // Green for pickup
const dropIcon = createCustomIcon('#f44336'); // Red for drop
const driverIcon = createCustomIcon('#2196f3'); // Blue for driver

interface Location {
  lat: number;
  lng: number;
  address?: string;
  city?: string;
  state?: string;
}

interface LocationPickerProps {
  onLocationSelect: (location: Location) => void;
  initialLocation?: Location;
  placeholder?: string;
  label?: string;
}

interface SearchResult {
  place_id: number;
  display_name: string;
  lat: string;
  lon: string;
  address?: {
    road?: string;
    house_number?: string;
    neighbourhood?: string;
    suburb?: string;
    city?: string;
    town?: string;
    village?: string;
    state_district?: string;
    county?: string;
    state?: string;
    country?: string;
    postcode?: string;
  };
}

// Component to handle map clicks
const LocationSelector: React.FC<{
  onSelect: (lat: number, lng: number) => void;
}> = ({ onSelect }) => {
  useMapEvents({
    click: (e) => {
      onSelect(e.latlng.lat, e.latlng.lng);
    },
  });
  return null;
};

// Component to recenter map
const MapController: React.FC<{ center: [number, number]; zoom?: number }> = ({ center, zoom }) => {
  const map = useMap();
  
  useEffect(() => {
    if (center[0] !== 0 && center[1] !== 0) {
      map.setView(center, zoom || map.getZoom());
    }
  }, [center, zoom, map]);
  
  return null;
};

// Location Picker Component
export const LocationPicker: React.FC<LocationPickerProps> = ({
  onLocationSelect,
  initialLocation,
  placeholder = 'Search for a location...',
  label = 'Select Location',
}) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [searchResults, setSearchResults] = useState<SearchResult[]>([]);
  const [isSearching, setIsSearching] = useState(false);
  const [selectedLocation, setSelectedLocation] = useState<Location | null>(initialLocation || null);
  const [mapCenter, setMapCenter] = useState<[number, number]>(
    initialLocation ? [initialLocation.lat, initialLocation.lng] : [20.5937, 78.9629] // Default to India center
  );
  const searchTimeoutRef = useRef<NodeJS.Timeout | null>(null);

  // Search using Nominatim (OpenStreetMap's free geocoding service)
  const searchLocation = async (query: string) => {
    if (!query.trim()) {
      setSearchResults([]);
      return;
    }

    setIsSearching(true);
    try {
      // Use more detailed search with viewbox for India but allow all result types
      const response = await fetch(
        `https://nominatim.openstreetmap.org/search?format=json&q=${encodeURIComponent(query)}&countrycodes=in&addressdetails=1&limit=8&dedupe=1`,
        {
          headers: {
            'Accept-Language': 'en',
            'User-Agent': 'RideFleet Car Booking App',
          },
        }
      );
      const data = await response.json();
      
      // If no results with country code, try without it
      if (data.length === 0) {
        const fallbackResponse = await fetch(
          `https://nominatim.openstreetmap.org/search?format=json&q=${encodeURIComponent(query + ', India')}&addressdetails=1&limit=8&dedupe=1`,
          {
            headers: {
              'Accept-Language': 'en',
              'User-Agent': 'RideFleet Car Booking App',
            },
          }
        );
        const fallbackData = await fallbackResponse.json();
        setSearchResults(fallbackData);
      } else {
        setSearchResults(data);
      }
    } catch (error) {
      console.error('Search error:', error);
      setSearchResults([]);
    } finally {
      setIsSearching(false);
    }
  };

  // Debounced search
  const handleSearchChange = (value: string) => {
    setSearchQuery(value);
    
    if (searchTimeoutRef.current) {
      clearTimeout(searchTimeoutRef.current);
    }

    searchTimeoutRef.current = setTimeout(() => {
      searchLocation(value);
    }, 500);
  };

  // Reverse geocode to get address from coordinates
  const reverseGeocode = async (lat: number, lng: number): Promise<Location> => {
    try {
      const response = await fetch(
        `https://nominatim.openstreetmap.org/reverse?format=json&lat=${lat}&lon=${lng}&addressdetails=1&zoom=18`,
        {
          headers: {
            'Accept-Language': 'en',
            'User-Agent': 'RideFleet Car Booking App',
          },
        }
      );
      const data = await response.json();
      
      // Build a more detailed address from components
      const addressParts = [];
      if (data.address?.road) addressParts.push(data.address.road);
      if (data.address?.neighbourhood) addressParts.push(data.address.neighbourhood);
      if (data.address?.suburb) addressParts.push(data.address.suburb);
      if (data.address?.city || data.address?.town || data.address?.village) {
        addressParts.push(data.address.city || data.address.town || data.address.village);
      }
      if (data.address?.state) addressParts.push(data.address.state);
      
      const formattedAddress = addressParts.length > 0 
        ? addressParts.join(', ')
        : data.display_name || `${lat.toFixed(6)}, ${lng.toFixed(6)}`;
      
      return {
        lat,
        lng,
        address: formattedAddress,
        city: data.address?.city || data.address?.town || data.address?.village || '',
        state: data.address?.state || '',
      };
    } catch (error) {
      console.error('Reverse geocode error:', error);
      return {
        lat,
        lng,
        address: `${lat.toFixed(6)}, ${lng.toFixed(6)}`,
      };
    }
  };

  // Handle search result selection
  const handleResultSelect = async (result: SearchResult) => {
    const lat = parseFloat(result.lat);
    const lng = parseFloat(result.lon);
    const addr = result.address || {};
    
    // Build a formatted address from components
    const addressParts = [];
    if (addr.road) {
      if (addr.house_number) {
        addressParts.push(`${addr.house_number} ${addr.road}`);
      } else {
        addressParts.push(addr.road);
      }
    }
    if (addr.neighbourhood) addressParts.push(addr.neighbourhood);
    if (addr.suburb) addressParts.push(addr.suburb);
    
    const cityValue = addr.city || addr.town || addr.village || '';
    if (cityValue) addressParts.push(cityValue);
    if (addr.state) addressParts.push(addr.state);
    
    const formattedAddress = addressParts.length > 0 
      ? addressParts.join(', ')
      : result.display_name;
    
    const location: Location = {
      lat,
      lng,
      address: formattedAddress,
      city: cityValue,
      state: addr.state || '',
    };

    setSelectedLocation(location);
    setMapCenter([lat, lng]);
    setSearchQuery(formattedAddress);
    setSearchResults([]);
    onLocationSelect(location);
  };

  // Handle map click
  const handleMapClick = async (lat: number, lng: number) => {
    const location = await reverseGeocode(lat, lng);
    setSelectedLocation(location);
    setSearchQuery(location.address || '');
    onLocationSelect(location);
  };

  // Get current location
  const handleGetCurrentLocation = () => {
    if (navigator.geolocation) {
      navigator.geolocation.getCurrentPosition(
        async (position) => {
          const { latitude, longitude } = position.coords;
          const location = await reverseGeocode(latitude, longitude);
          setSelectedLocation(location);
          setMapCenter([latitude, longitude]);
          setSearchQuery(location.address || '');
          onLocationSelect(location);
        },
        (error) => {
          console.error('Geolocation error:', error);
          alert('Unable to get your location. Please enable location services.');
        }
      );
    }
  };

  return (
    <Box sx={{ width: '100%', overflow: 'hidden' }}>
      <Typography variant="subtitle2" color="text.secondary" gutterBottom sx={{ px: 1, pt: 1 }}>
        {label}
      </Typography>
      
      {/* Search Box */}
      <Box sx={{ display: 'flex', gap: 1, mb: 1, px: 1 }}>
        <TextField
          fullWidth
          size="small"
          placeholder={placeholder}
          value={searchQuery}
          onChange={(e) => handleSearchChange(e.target.value)}
          InputProps={{
            endAdornment: isSearching ? <CircularProgress size={20} /> : <SearchIcon color="action" />,
          }}
        />
        <IconButton onClick={handleGetCurrentLocation} title="Use my current location">
          <MyLocationIcon />
        </IconButton>
      </Box>

      {/* Search Results */}
      {searchResults.length > 0 && (
        <Paper sx={{ maxHeight: 250, overflow: 'auto', mb: 1, mx: 1 }}>
          <List dense>
            {searchResults.map((result) => {
              // Build a better primary text from address components
              const addr = result.address || {};
              const primaryParts = [];
              if (addr.road) primaryParts.push(addr.road);
              if (addr.neighbourhood) primaryParts.push(addr.neighbourhood);
              if (addr.suburb) primaryParts.push(addr.suburb);
              
              const primaryText = primaryParts.length > 0 
                ? primaryParts.join(', ')
                : result.display_name.split(',')[0];
              
              const secondaryParts = [];
              if (addr.city || addr.town || addr.village) {
                secondaryParts.push(addr.city || addr.town || addr.village);
              }
              if (addr.state_district || addr.county) {
                secondaryParts.push(addr.state_district || addr.county);
              }
              if (addr.state) secondaryParts.push(addr.state);
              
              const secondaryText = secondaryParts.length > 0
                ? secondaryParts.join(', ')
                : result.display_name;

              return (
                <ListItem
                  key={result.place_id}
                  component="button"
                  onClick={() => handleResultSelect(result)}
                  sx={{ 
                    cursor: 'pointer',
                    '&:hover': { bgcolor: 'action.hover' },
                    border: 'none',
                    width: '100%',
                    textAlign: 'left',
                  }}
                >
                  <ListItemText
                    primary={primaryText}
                    secondary={secondaryText}
                    primaryTypographyProps={{ 
                      sx: { 
                        fontWeight: 500,
                        overflow: 'hidden', 
                        textOverflow: 'ellipsis',
                        whiteSpace: 'nowrap',
                      } 
                    }}
                    secondaryTypographyProps={{ 
                      sx: { 
                        overflow: 'hidden', 
                        textOverflow: 'ellipsis',
                        whiteSpace: 'nowrap',
                        fontSize: '0.75rem',
                      } 
                    }}
                  />
                </ListItem>
              );
            })}
          </List>
        </Paper>
      )}

      {/* Map */}
      <Box sx={{ height: 350, borderRadius: 1, overflow: 'hidden', border: '1px solid', borderColor: 'divider' }}>
        <MapContainer
          center={mapCenter}
          zoom={15}
          style={{ height: '100%', width: '100%' }}
        >
          <TileLayer
            attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
            url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
          />
          <MapController center={mapCenter} />
          <LocationSelector onSelect={handleMapClick} />
          {selectedLocation && (
            <Marker position={[selectedLocation.lat, selectedLocation.lng]} icon={pickupIcon}>
              <Popup>{selectedLocation.address}</Popup>
            </Marker>
          )}
        </MapContainer>
      </Box>

      <Typography variant="caption" color="text.secondary" sx={{ mt: 1, display: 'block', textAlign: 'center' }}>
        💡 Click anywhere on the map to select a precise location
      </Typography>

      {selectedLocation && (
        <Typography variant="body2" color="primary" sx={{ mt: 0.5, display: 'block', fontWeight: 500 }}>
          📍 {selectedLocation.address || `${selectedLocation.lat.toFixed(4)}, ${selectedLocation.lng.toFixed(4)}`}
        </Typography>
      )}
    </Box>
  );
};

// Live Tracking Map Component
interface LiveTrackingMapProps {
  pickupLocation: { lat: number; lng: number; address?: string };
  dropLocation: { lat: number; lng: number; address?: string };
  driverLocation?: { lat: number; lng: number };
  routeHistory?: Array<{ lat: number; lng: number }>;
  driverStatus?: string;
}

export const LiveTrackingMap: React.FC<LiveTrackingMapProps> = ({
  pickupLocation,
  dropLocation,
  driverLocation,
  routeHistory = [],
  driverStatus,
}) => {
  const [mapCenter, setMapCenter] = useState<[number, number]>([
    driverLocation?.lat || pickupLocation.lat,
    driverLocation?.lng || pickupLocation.lng,
  ]);

  useEffect(() => {
    if (driverLocation) {
      setMapCenter([driverLocation.lat, driverLocation.lng]);
    }
  }, [driverLocation]);

  // Convert route history to polyline format
  const routePath: [number, number][] = routeHistory.map((point) => [point.lat, point.lng]);

  // Add current driver location to path if exists
  if (driverLocation && routePath.length > 0) {
    routePath.push([driverLocation.lat, driverLocation.lng]);
  }

  return (
    <Box sx={{ height: 400, borderRadius: 2, overflow: 'hidden', border: '1px solid', borderColor: 'divider' }}>
      <MapContainer
        center={mapCenter}
        zoom={14}
        style={{ height: '100%', width: '100%' }}
      >
        <TileLayer
          attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
          url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
        />
        <MapController center={mapCenter} zoom={14} />

        {/* Pickup Marker */}
        <Marker position={[pickupLocation.lat, pickupLocation.lng]} icon={pickupIcon}>
          <Popup>
            <strong>Pickup Location</strong>
            <br />
            {pickupLocation.address}
          </Popup>
        </Marker>

        {/* Drop Marker */}
        <Marker position={[dropLocation.lat, dropLocation.lng]} icon={dropIcon}>
          <Popup>
            <strong>Drop Location</strong>
            <br />
            {dropLocation.address}
          </Popup>
        </Marker>

        {/* Driver Marker */}
        {driverLocation && (
          <Marker position={[driverLocation.lat, driverLocation.lng]} icon={driverIcon}>
            <Popup>
              <strong>Driver Location</strong>
              <br />
              Status: {driverStatus || 'On route'}
            </Popup>
          </Marker>
        )}

        {/* Route Path */}
        {routePath.length > 1 && (
          <Polyline
            positions={routePath}
            color="#2196f3"
            weight={4}
            opacity={0.7}
          />
        )}

        {/* Straight line from pickup to drop */}
        <Polyline
          positions={[
            [pickupLocation.lat, pickupLocation.lng],
            [dropLocation.lat, dropLocation.lng],
          ]}
          color="#9e9e9e"
          weight={2}
          dashArray="5, 10"
          opacity={0.5}
        />
      </MapContainer>
    </Box>
  );
};

// Simple map display component
interface SimpleMapProps {
  center: { lat: number; lng: number };
  markers?: Array<{
    position: { lat: number; lng: number };
    label?: string;
    type?: 'pickup' | 'drop' | 'driver';
  }>;
  height?: number;
}

export const SimpleMap: React.FC<SimpleMapProps> = ({
  center,
  markers = [],
  height = 300,
}) => {
  const getIcon = (type?: 'pickup' | 'drop' | 'driver') => {
    switch (type) {
      case 'pickup':
        return pickupIcon;
      case 'drop':
        return dropIcon;
      case 'driver':
        return driverIcon;
      default:
        return pickupIcon;
    }
  };

  return (
    <Box sx={{ height, borderRadius: 2, overflow: 'hidden', border: '1px solid', borderColor: 'divider' }}>
      <MapContainer
        center={[center.lat, center.lng]}
        zoom={13}
        style={{ height: '100%', width: '100%' }}
      >
        <TileLayer
          attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
          url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
        />
        {markers.map((marker, index) => (
          <Marker
            key={index}
            position={[marker.position.lat, marker.position.lng]}
            icon={getIcon(marker.type)}
          >
            {marker.label && <Popup>{marker.label}</Popup>}
          </Marker>
        ))}
      </MapContainer>
    </Box>
  );
};

export default LocationPicker;
