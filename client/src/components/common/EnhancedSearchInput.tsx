import React, { useState, useEffect, useRef } from 'react';
import {
  Box,
  TextField,
  Paper,
  Typography,
  List,
  ListItem,
  ListItemIcon,
  ListItemText,
  ListItemSecondaryAction,
  IconButton,
  Chip,
  Divider,
  InputAdornment,
  ClickAwayListener,
  Fade,
} from '@mui/material';
import {
  Search,
  History,
  TrendingUp,
  LocationOn,
  Clear,
  Close,
} from '@mui/icons-material';
import searchService, { SearchEntry, PopularDestination } from '../../services/search.service';

interface EnhancedSearchInputProps {
  value: string;
  onChange: (value: string) => void;
  onSelect?: (destination: { city: string; state: string; coordinates?: [number, number] }) => void;
  placeholder?: string;
  label?: string;
  fullWidth?: boolean;
  searchType?: 'location' | 'car' | 'trip';
  disabled?: boolean;
}

const EnhancedSearchInput: React.FC<EnhancedSearchInputProps> = ({
  value,
  onChange,
  onSelect,
  placeholder = 'Search for a city...',
  label = 'Search',
  fullWidth = true,
  searchType = 'location',
  disabled = false,
}) => {
  const [isFocused, setIsFocused] = useState(false);
  const [recentSearches, setRecentSearches] = useState<SearchEntry[]>([]);
  const [popularDestinations, setPopularDestinations] = useState<PopularDestination[]>([]);
  const [filteredSuggestions, setFilteredSuggestions] = useState<{
    recent: SearchEntry[];
    popular: PopularDestination[];
  }>({ recent: [], popular: [] });
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    setRecentSearches(searchService.getRecentSearches().filter((s) => s.type === searchType));
    setPopularDestinations(searchService.getPopularDestinations(6));
  }, [searchType]);

  useEffect(() => {
    const suggestions = searchService.getSearchSuggestions(value);
    setFilteredSuggestions({
      recent: suggestions.recent.filter((s) => s.type === searchType),
      popular: suggestions.popular,
    });
  }, [value, searchType]);

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    onChange(e.target.value);
  };

  const handleSelectDestination = (destination: PopularDestination) => {
    onChange(destination.city);
    searchService.addRecentSearch({
      type: searchType,
      query: destination.city,
      details: {
        city: destination.city,
        state: destination.state,
        coordinates: destination.coordinates,
      },
    });
    setIsFocused(false);
    if (onSelect) {
      onSelect({
        city: destination.city,
        state: destination.state,
        coordinates: destination.coordinates,
      });
    }
  };

  const handleSelectRecent = (entry: SearchEntry) => {
    onChange(entry.query);
    setIsFocused(false);
    if (onSelect && entry.details) {
      onSelect({
        city: entry.details.city || entry.query,
        state: entry.details.state || '',
        coordinates: entry.details.coordinates,
      });
    }
  };

  const handleRemoveRecent = (id: string, e: React.MouseEvent) => {
    e.stopPropagation();
    searchService.removeRecentSearch(id);
    setRecentSearches(searchService.getRecentSearches().filter((s) => s.type === searchType));
  };

  const handleClearInput = () => {
    onChange('');
    inputRef.current?.focus();
  };

  const handleClearAllRecent = () => {
    searchService.clearRecentSearches();
    setRecentSearches([]);
  };

  const showDropdown = isFocused && (
    filteredSuggestions.recent.length > 0 || 
    filteredSuggestions.popular.length > 0 ||
    (!value && (recentSearches.length > 0 || popularDestinations.length > 0))
  );

  const displayRecent = value ? filteredSuggestions.recent : recentSearches.slice(0, 5);
  const displayPopular = value ? filteredSuggestions.popular : popularDestinations;

  return (
    <ClickAwayListener onClickAway={() => setIsFocused(false)}>
      <Box sx={{ position: 'relative', width: fullWidth ? '100%' : 'auto' }}>
        <TextField
          inputRef={inputRef}
          value={value}
          onChange={handleInputChange}
          onFocus={() => setIsFocused(true)}
          placeholder={placeholder}
          label={label}
          fullWidth={fullWidth}
          disabled={disabled}
          InputProps={{
            startAdornment: (
              <InputAdornment position="start">
                <Search color="action" />
              </InputAdornment>
            ),
            endAdornment: value && (
              <InputAdornment position="end">
                <IconButton size="small" onClick={handleClearInput}>
                  <Clear fontSize="small" />
                </IconButton>
              </InputAdornment>
            ),
          }}
        />

        <Fade in={showDropdown}>
          <Paper
            elevation={8}
            sx={{
              position: 'absolute',
              top: '100%',
              left: 0,
              right: 0,
              mt: 0.5,
              maxHeight: 400,
              overflow: 'auto',
              zIndex: 1300,
              display: showDropdown ? 'block' : 'none',
            }}
          >
            {/* Recent Searches */}
            {displayRecent.length > 0 && (
              <>
                <Box sx={{ p: 1.5, display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                  <Typography variant="caption" color="text.secondary" sx={{ display: 'flex', alignItems: 'center', gap: 0.5 }}>
                    <History fontSize="small" />
                    Recent Searches
                  </Typography>
                  {!value && recentSearches.length > 0 && (
                    <Typography
                      variant="caption"
                      color="primary"
                      sx={{ cursor: 'pointer', '&:hover': { textDecoration: 'underline' } }}
                      onClick={handleClearAllRecent}
                    >
                      Clear All
                    </Typography>
                  )}
                </Box>
                <List dense sx={{ py: 0 }}>
                  {displayRecent.map((entry) => (
                    <ListItem
                      key={entry.id}
                      onClick={() => handleSelectRecent(entry)}
                      sx={{
                        cursor: 'pointer',
                        '&:hover': { bgcolor: 'action.hover' },
                      }}
                    >
                      <ListItemIcon sx={{ minWidth: 36 }}>
                        <History fontSize="small" color="action" />
                      </ListItemIcon>
                      <ListItemText
                        primary={entry.query}
                        secondary={entry.details?.state}
                        primaryTypographyProps={{ variant: 'body2' }}
                        secondaryTypographyProps={{ variant: 'caption' }}
                      />
                      <ListItemSecondaryAction>
                        <IconButton
                          edge="end"
                          size="small"
                          onClick={(e) => handleRemoveRecent(entry.id, e)}
                        >
                          <Close fontSize="small" />
                        </IconButton>
                      </ListItemSecondaryAction>
                    </ListItem>
                  ))}
                </List>
                <Divider />
              </>
            )}

            {/* Popular Destinations */}
            {displayPopular.length > 0 && (
              <>
                <Box sx={{ p: 1.5 }}>
                  <Typography variant="caption" color="text.secondary" sx={{ display: 'flex', alignItems: 'center', gap: 0.5 }}>
                    <TrendingUp fontSize="small" />
                    {value ? 'Suggested Destinations' : 'Popular Destinations'}
                  </Typography>
                </Box>
                <List dense sx={{ py: 0 }}>
                  {displayPopular.map((dest) => (
                    <ListItem
                      key={dest.id}
                      onClick={() => handleSelectDestination(dest)}
                      sx={{
                        cursor: 'pointer',
                        '&:hover': { bgcolor: 'action.hover' },
                      }}
                    >
                      <ListItemIcon sx={{ minWidth: 36 }}>
                        <LocationOn fontSize="small" color="primary" />
                      </ListItemIcon>
                      <ListItemText
                        primary={dest.name}
                        secondary={dest.state}
                        primaryTypographyProps={{ variant: 'body2', fontWeight: 500 }}
                        secondaryTypographyProps={{ variant: 'caption' }}
                      />
                      {!value && (
                        <Chip
                          size="small"
                          label="Popular"
                          color="primary"
                          variant="outlined"
                          sx={{ fontSize: '0.65rem', height: 20 }}
                        />
                      )}
                    </ListItem>
                  ))}
                </List>
              </>
            )}

            {/* No results */}
            {value && displayRecent.length === 0 && displayPopular.length === 0 && (
              <Box sx={{ p: 3, textAlign: 'center' }}>
                <LocationOn color="disabled" sx={{ fontSize: 40, mb: 1 }} />
                <Typography variant="body2" color="text.secondary">
                  No destinations found for "{value}"
                </Typography>
                <Typography variant="caption" color="text.secondary">
                  Try searching for a different city
                </Typography>
              </Box>
            )}
          </Paper>
        </Fade>
      </Box>
    </ClickAwayListener>
  );
};

export default EnhancedSearchInput;
