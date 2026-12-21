-- CreateTable
CREATE TABLE "TripFeedback" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "userId" TEXT NOT NULL,
    "routeId" TEXT NOT NULL,
    "costing" TEXT NOT NULL,
    "distanceKm" REAL NOT NULL,
    "predictedMinutes" REAL NOT NULL,
    "actualMinutes" REAL NOT NULL,
    "startLat" REAL NOT NULL,
    "startLon" REAL NOT NULL,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "TripFeedback_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "TripFeedback_routeId_fkey" FOREIGN KEY ("routeId") REFERENCES "Route" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateIndex
CREATE INDEX "TripFeedback_costing_idx" ON "TripFeedback"("costing");

