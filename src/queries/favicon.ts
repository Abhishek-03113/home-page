import { useQuery } from "@tanstack/react-query";
import { apiGet, apiUrl } from "@/lib/api";

type FaviconResponse = {
  id: string;
  domain: string;
  url: string;
  contentType: string;
};

export function faviconUrlForPage(pageUrl: string): string {
  return apiUrl(`/api/favicon?url=${encodeURIComponent(pageUrl)}`);
}

export function useFavicon(pageUrl: string) {
  const apiBase = apiUrl("");
  return useQuery({
    queryKey: ["favicon", apiBase, pageUrl],
    queryFn: async () => {
      const data = await apiGet<FaviconResponse>(`/api/favicon?url=${encodeURIComponent(pageUrl)}`);
      if (!data?.url) return null;
      return apiUrl(data.url);
    },
    staleTime: Infinity,
    retry: 1,
  });
}
