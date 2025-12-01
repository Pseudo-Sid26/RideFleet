import api from './api';
import { Car } from '../types';

interface FavoritesResponse {
  success: boolean;
  data: Car[];
}

interface FavoriteCheckResponse {
  success: boolean;
  data: {
    isFavorite: boolean;
  };
}

interface FavoriteActionResponse {
  success: boolean;
  message: string;
}

// Get all favorite cars
export const getFavorites = async (): Promise<Car[]> => {
  const response = await api.get<FavoritesResponse>('/users/favorites');
  return response.data.data;
};

// Add car to favorites
export const addToFavorites = async (carId: string): Promise<string> => {
  const response = await api.post<FavoriteActionResponse>(`/users/favorites/${carId}`);
  return response.data.message;
};

// Remove car from favorites
export const removeFromFavorites = async (carId: string): Promise<string> => {
  const response = await api.delete<FavoriteActionResponse>(`/users/favorites/${carId}`);
  return response.data.message;
};

// Check if car is in favorites
export const checkFavorite = async (carId: string): Promise<boolean> => {
  const response = await api.get<FavoriteCheckResponse>(`/users/favorites/${carId}/check`);
  return response.data.data.isFavorite;
};

// Toggle favorite status
export const toggleFavorite = async (carId: string, currentlyFavorite: boolean): Promise<boolean> => {
  if (currentlyFavorite) {
    await removeFromFavorites(carId);
    return false;
  } else {
    await addToFavorites(carId);
    return true;
  }
};
