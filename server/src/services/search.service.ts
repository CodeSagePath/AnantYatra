import { nominatimGet, roundCoordinate } from './geocoder.client.js';

interface NominatimAddress {
  village?: string;
  suburb?: string;
  neighbourhood?: string;
  hamlet?: string;
  town?: string;
  city_district?: string;
  road?: string;
  city?: string;
  county?: string;
  state_district?: string;
  state?: string;
}

interface NominatimPlace {
  name?: string;
  display_name: string;
  lat: string;
  lon: string;
  address?: NominatimAddress;
}

export const searchPlaces = async (query: string) => {
  const data = await nominatimGet<NominatimPlace[]>('/search', {
    format: 'json',
    q: query.trim(),
    addressdetails: '1',
    limit: '5',
    countrycodes: 'in', // feat-002 makes this configurable
  });
  return data.map((place) => ({
    name: place.name || place.display_name.split(',')[0],
    display_name: place.display_name,
    lat: parseFloat(place.lat),
    lon: parseFloat(place.lon),
  }));
};

const pickPlaceLabel = (place: NominatimPlace): string => {
  const address = place.address;
  if (!address) return place.display_name || '';
  const placeName =
    address.village ||
    address.suburb ||
    address.neighbourhood ||
    address.hamlet ||
    address.town ||
    address.city_district ||
    address.road ||
    address.city;
  if (!placeName) return place.display_name || '';
  const region = address.county || address.state_district || address.state;
  return region && placeName !== region ? `${placeName}, ${region}` : placeName;
};

export const reverseGeocode = async (lat: number, lon: number): Promise<string> => {
  try {
    const data = await nominatimGet<NominatimPlace>('/reverse', {
      format: 'json',
      lat: roundCoordinate(lat),
      lon: roundCoordinate(lon),
      zoom: '14',
      addressdetails: '1',
    });
    return data ? pickPlaceLabel(data) : '';
  } catch (error) {
    console.error('Reverse geocode error:', error);
    return '';
  }
};

export const batchGetStates = async (coordinates: { lat: number; lon: number }[]): Promise<Record<number, string>> => {
  const result: Record<number, string> = {};

  for (let i = 0; i < coordinates.length; i++) {
    try {
      const { lat, lon } = coordinates[i];
      const data = await nominatimGet<NominatimPlace>('/reverse', {
        format: 'json',
        lat: roundCoordinate(lat),
        lon: roundCoordinate(lon),
        zoom: '14',
        addressdetails: '1',
      });
      if (data?.address?.state) {
        result[i] = data.address.state;
      }
    } catch (err) {
      console.error(`Error reverse geocoding point ${i}:`, err);
    }
  }

  return result;
};
