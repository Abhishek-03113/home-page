import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { apiGet, apiPost, apiUrl, hasApi } from "@/lib/api";
import { signalsQueryKey } from "@/queries/signals";

export type CalendarStatus = {
  connected: boolean;
};

export const calendarStatusQueryKey = ["calendar-status"] as const;

export function useCalendarStatus() {
  return useQuery({
    queryKey: calendarStatusQueryKey,
    queryFn: async () => {
      const data = await apiGet<CalendarStatus>("/api/calendar/status");
      return data ?? { connected: false };
    },
    staleTime: 30_000,
  });
}

/** Full-page navigate to Google OAuth (server redirects). */
export function connectGoogleCalendar() {
  if (!hasApi) {
    toast.error("API is not configured");
    return;
  }
  window.location.assign(apiUrl("/api/calendar/google/connect"));
}

export function useCalendarMutations() {
  const queryClient = useQueryClient();

  const invalidate = async () => {
    await queryClient.invalidateQueries({ queryKey: calendarStatusQueryKey });
    await queryClient.invalidateQueries({ queryKey: signalsQueryKey });
  };

  const disconnect = useMutation({
    mutationFn: () => apiPost<CalendarStatus>("/api/calendar/google/disconnect", {}),
    onSuccess: async () => {
      await invalidate();
      toast.success("Google Calendar disconnected");
    },
    onError: () => toast.error("Could not disconnect Google Calendar"),
  });

  return { disconnect, invalidate };
}
