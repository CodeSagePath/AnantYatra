import { nominatimGet, roundCoordinate } from './geocoder.client.js';
import { photonSearch, PhotonFeature } from './photon.client.js';
import { isValidCoordinate } from '../utils/route-input.js';
import {
  INDIA_AREA,
  SearchBias,
  centreOf,
  readCountryCodes,
  toViewboxParam,
} from '../utils/search-input.js';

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
  country?: string;
  country_code?: string;
}

interface NominatimPlace {
  name?: string;
  display_name: string;
  lat: string;
  lon: string;
  type?: string;
  addresstype?: string;
  address?: NominatimAddress;
}

/** Same 4 fields as before; the 3 extra ones are optional, so old clients are unaffected. */
export interface PlaceResult {
  name: string;
  display_name: string;
  lat: number;
  lon: number;
  country?: string;
  countryCode?: string;
  type?: string;
}

export interface SearchRequest {
  query: string;
  bias: SearchBias;
  language: string;
}

const RESULT_LIMIT = 5;
const PHOTON_FETCH_LIMIT = '10'; // fetch extra, because the country filter runs after the fetch

const allowedCountries = (): string[] => readCountryCodes(process.env.SEARCH_COUNTRY_CODES ?? 'in');

const isAllowedCountry = (place: PlaceResult, countries: string[]): boolean =>
  countries.length === 0 || (place.countryCode !== undefined && countries.includes(place.countryCode));

const uniqueParts = (parts: Array<string | undefined>): string[] =>
  parts
    .map((part) => part?.trim())
    .filter((part): part is string => Boolean(part))
    .filter((part, index, all) => all.indexOf(part) === index);

const optionalPlaceFields = (country?: string, countryCode?: string, type?: string) => ({
  ...(country ? { country } : {}),
  ...(countryCode ? { countryCode: countryCode.toLowerCase() } : {}),
  ...(type ? { type } : {}),
});

/** Photon GeoJSON feature → 0 or 1 PlaceResult (use with flatMap). */
export const photonToPlaces = (feature: PhotonFeature): PlaceResult[] => {
  const [lon, lat] = feature?.geometry?.coordinates ?? [Number.NaN, Number.NaN];
  if (!isValidCoordinate(lat, lon)) return [];
  const p = feature.properties ?? {};
  const streetLine = uniqueParts([p.housenumber, p.street]).join(' ');
  const name = p.name?.trim() || streetLine || p.city || p.state || p.country || `${lat.toFixed(4)}, ${lon.toFixed(4)}`;
  const display_name = uniqueParts([name, streetLine, p.locality, p.district, p.city, p.county, p.state, p.country]).join(', ');
  return [{ name, display_name, lat, lon, ...optionalPlaceFields(p.country, p.countrycode, p.osm_value ?? p.type) }];
};

const nominatimToPlace = (place: NominatimPlace): PlaceResult => ({
  name: place.name || place.display_name.split(',')[0],
  display_name: place.display_name,
  lat: parseFloat(place.lat),
  lon: parseFloat(place.lon),
  ...optionalPlaceFields(place.address?.country, place.address?.country_code, place.addresstype ?? place.type),
});

const photonParams = ({ query, bias, language }: SearchRequest): Record<string, string> => {
  const focus = centreOf(bias.area ?? INDIA_AREA);
  return {
    q: query,
    limit: PHOTON_FETCH_LIMIT,
    lang: ['en', 'de', 'fr'].includes(language) ? language : 'en',
    lat: focus.lat.toFixed(4),
    lon: focus.lon.toFixed(4),
    zoom: String(bias.zoom ?? (bias.area ? 10 : 5)),
    location_bias_scale: '0.3', // 0 = only nearness counts, 1 = only importance; 0.3 favours the view
  };
};

const searchWithNominatim = async (request: SearchRequest, countries: string[]): Promise<PlaceResult[]> => {
  const data = await nominatimGet<NominatimPlace[]>('/search', {
    format: 'json',
    q: request.query,
    addressdetails: '1',
    limit: String(RESULT_LIMIT),
    'accept-language': request.language,
    viewbox: toViewboxParam(request.bias.area ?? INDIA_AREA),
    bounded: '0', // prefer the view, but still return places outside it
    ...(countries.length ? { countrycodes: countries.join(',') } : {}),
  });
  return Array.isArray(data) ? data.map(nominatimToPlace) : [];
};

const searchWithPhoton = async (request: SearchRequest, countries: string[]): Promise<PlaceResult[]> => {
  const features = await photonSearch(photonParams(request));
  return features.flatMap(photonToPlaces).filter((place) => isAllowedCountry(place, countries)).slice(0, RESULT_LIMIT);
};

const usePhoton = (): boolean => (process.env.GEOCODER ?? 'nominatim').trim().toLowerCase() === 'photon';

export const searchPlaces = async (request: SearchRequest): Promise<PlaceResult[]> => {
  const countries = allowedCountries();
  if (!usePhoton()) return searchWithNominatim(request, countries);
  try {
    return await searchWithPhoton(request, countries);
  } catch (error) {
    console.warn('Photon search failed, falling back to Nominatim', error);
    return searchWithNominatim(request, countries);
  }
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
