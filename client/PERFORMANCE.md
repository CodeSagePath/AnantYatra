# Performance profiling

Use a production build on the representative phone for comparisons. Keep browser version, network, and cache state consistent between runs. Use a 5-stop trip for typical use, a 25-stop trip for stress, and a 100-check-in trail for map stress. Capture at least five runs per scenario and compare medians.

## Local capture

1. Build and serve the client with `npm run build` and `npm run preview -- --host 0.0.0.0`.
2. Open the preview on the phone with `?perf=1`. This enables local console measurements; it does not send data to a service.
3. Record startup DOM-ready/load timings and JavaScript transfer bytes from `[performance] startup`.
4. Calculate a route and record `[performance] route preview`. If server logs are available, set `PERFORMANCE_LOGS=true` on the API to capture routing-engine and response-preparation time separately.
5. Pan or zoom the map and record `[performance] map input to next frame`; note any main-thread long-task entries.
6. Capture the generated JavaScript bundle sizes from the build output. Use the browser network panel for actual transferred bytes, especially when compression or cache affects `transferSize`.

Record cold-cache and warm-cache results separately. Set numeric targets only after capturing this baseline on the agreed device profile.
