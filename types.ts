export interface Destination {
  id: string;
  name: string;
  lat: number;
  lng: number;
  type: string;
  keywords?: string[];
  description?: string;
  images?: string[];
}

export interface RouteInfo {
  distance: number; // in meters
  duration: number; // in seconds
  geometry: [number, number][];
}

export interface ChatMessage {
  role: 'user' | 'model' | 'system';
  content: string;
}

export type LatLngExpression = [number, number];

export interface Path {
  id: string;
  name: string;
  coordinates: LatLngExpression[];
}