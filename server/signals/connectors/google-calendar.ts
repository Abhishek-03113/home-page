import {
  fetchTodayGoogleCalendarCalls,
  fetchTodayGoogleCalendarFetched,
} from "../../lib/google-calendar-api.ts";
import type { Signal, SignalConnector } from "../types.ts";

export { fetchTodayGoogleCalendarCalls };

export const googleCalendarConnector: SignalConnector = {
  type: "google_calendar",

  async fetchSignals(_config, context) {
    return fetchTodayGoogleCalendarFetched(context.now);
  },
};

/** Re-export for engine typing clarity. */
export type GoogleCalendarSignal = Signal;
