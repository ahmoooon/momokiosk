/** Google response shapes (only the fields our field masks ask for). */
export type RawPlace = {
  id: string;
  displayName?: { text: string };
  formattedAddress?: string;
  location?: { latitude: number; longitude: number };
  primaryType?: string;
  primaryTypeDisplayName?: { text: string };
  currentOpeningHours?: { openNow?: boolean; weekdayDescriptions?: string[] };
  rating?: number;
  userRatingCount?: number;
  photos?: { name: string; authorAttributions?: { displayName?: string }[] }[];
  googleMapsUri?: string;
  /** Requested only by mall searches (M6): the places this one sits inside. */
  containingPlaces?: { id: string; name?: string }[];
  /** Requested only for the mall page. */
  websiteUri?: string;
};

export type RawStep = {
  distanceMeters?: number;
  staticDuration?: string;
  travelMode?: string;
  navigationInstruction?: { instructions?: string };
  transitDetails?: {
    stopDetails?: { departureStop?: { name?: string }; arrivalStop?: { name?: string } };
    localizedValues?: { departureTime?: { time?: { text?: string } }; arrivalTime?: { time?: { text?: string } } };
    headsign?: string;
    stopCount?: number;
    transitLine?: { name?: string; nameShort?: string; color?: string; vehicle?: { type?: string; name?: { text?: string } } };
  };
};

export type RawRoute = {
  distanceMeters?: number;
  duration?: string;
  polyline?: { encodedPolyline?: string };
  travelAdvisory?: { transitFare?: { currencyCode?: string; units?: string; nanos?: number } };
  localizedValues?: { transitFare?: { text?: string } };
  legs?: { steps?: RawStep[] }[];
};

/** Quota, 5xx or network: the screen says "Maps are unavailable right now". */
export class MapsUnavailable extends Error {}
