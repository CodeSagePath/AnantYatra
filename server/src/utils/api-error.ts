import { Response } from 'express';

/** Safe, user-facing text. The client may show it; it must never contain internals. */
const MESSAGES: Record<string, string> = {
  invalid_route_input: 'Please add at least 2 valid stops.',
  outside_coverage: 'A stop is outside the area we have road maps for. The shaded boxes on the map show what is covered.',
  point_not_on_road: 'One of the stops is not near a road we have map data for.',
  no_route: 'No road route was found between these stops.',
  route_too_long: 'This route is too long for the selected travel mode.',
  routing_timeout: 'Route calculation took too long. Try fewer stops.',
  routing_unavailable: 'Routing is temporarily unavailable. Please try again soon.',
  rate_limited: 'Too many requests. Please wait a minute and try again.',
  invalid_credentials: 'Email or password is incorrect.',
  invalid_email: 'Please enter a valid email address.',
  weak_password: 'Password must be 8 to 128 characters.',
  email_taken: 'This email is already registered.',
  invalid_coordinates: 'Please provide valid map coordinates.',
  invalid_ai_plan_input: 'Please add at least 2 valid stops before planning.',
  ai_planner_busy: 'The trip planner is busy with another request. Please try again in a moment.',
  share_link_not_found: 'Shared link is invalid or has been removed.',
  invalid_place: 'Please pick a place with a name and a valid location.',
  too_many_places: 'You can save up to 100 places. Remove one first.',
  place_not_found: 'That saved place was not found.',
  invalid_duration: 'Please enter the time like 3h 20m or 200.',
  route_not_found: 'Trip not found.',
  route_has_no_duration: 'This trip has no travel time to compare.',
  auth_required: 'Please sign in to continue.',
  not_found: 'Item not found.',
  nothing_to_update: 'Please choose at least one setting to update.',
  internal_error: 'Something went wrong. Please try again.',
};

export const sendError = (res: Response, status: number, errorCode: string) =>
  res.status(status).json({ errorCode, error: MESSAGES[errorCode] ?? MESSAGES.internal_error });

