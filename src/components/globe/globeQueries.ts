import { queryOptions } from "@tanstack/react-query";
import {
  getCountryCollaborations,
  getInstitutionCollaborators,
  getInstitutionsByCountry,
  getInstitutionsMap,
} from "../../api/works";
import { STATS_STALE_TIME } from "../../lib/queryPersist";
import { fetchCityBorder } from "./cityBorder";

// Shared by MapGlobe and the idle prefetch, so both use the same cache entries.
// Enough pairs to filter by one country; the globe shows the top ARC_LIMIT of them.
export const COLLABORATION_PAIRS = 200;
export const countryCollaborationsQuery = queryOptions({
  queryKey: ["globe", "collaborations", COLLABORATION_PAIRS],
  queryFn: () => getCountryCollaborations(COLLABORATION_PAIRS),
  staleTime: STATS_STALE_TIME,
});

export const countryCountsQuery = queryOptions({
  queryKey: ["globe", "country-counts"],
  queryFn: getInstitutionsByCountry,
  staleTime: STATS_STALE_TIME,
});

export const institutionCollaboratorsQuery = (id: string) =>
  queryOptions({
    queryKey: ["globe", "collaborators", id],
    queryFn: () => getInstitutionCollaborators(id),
    staleTime: STATS_STALE_TIME,
  });

export const institutionsMapQuery = queryOptions({
  queryKey: ["globe", "institutions"],
  queryFn: getInstitutionsMap,
  staleTime: STATS_STALE_TIME,
});

// City borders never change; keyed by the rounded point so co-located institutions share one lookup.
export const cityBorderQuery = (coords: [number, number] | undefined) =>
  queryOptions({
    queryKey: ["globe", "city-border", coords?.map((c) => c.toFixed(3)).join(",")],
    queryFn: () => fetchCityBorder(coords!),
    enabled: !!coords,
    staleTime: Infinity,
    retry: false,
  });
