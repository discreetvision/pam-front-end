export function getCurrentLocation() {
  if (!window.isSecureContext || !navigator.geolocation) {
    return Promise.reject(new Error("Location is unavailable. Open PAM over HTTPS and use a browser that supports geolocation."));
  }

  return new Promise((resolve, reject) => {
    navigator.geolocation.getCurrentPosition(
      ({ coords, timestamp }) => {
        const position = { latitude: coords.latitude, longitude: coords.longitude, accuracyMeters: coords.accuracy, timestamp };
        if (!Object.values(position).every(Number.isFinite) || position.accuracyMeters > 100000) {
          reject(new Error("The browser could not get a usable location. Try again with location services enabled."));
          return;
        }
        resolve(position);
      },
      error => {
        const messages = {
          1: "Location permission was denied. Allow location access for PAM and try again.",
          2: "Your current location is unavailable. Check your device’s location settings and try again.",
          3: "The location request timed out. Try again where your device can get a location.",
        };
        reject(new Error(messages[error.code] || "Could not get your current location. Try again."));
      },
      { enableHighAccuracy: true, maximumAge: 0, timeout: 12000 },
    );
  });
}

export async function connectionLocation(resource) {
  return resource?.smart?.locationRequired ? { location: await getCurrentLocation() } : {};
}

export async function sessionLocation(resource) {
  if (resource?.smart?.locationRequired) return connectionLocation(resource);

  let timer;
  try {
    const location = await Promise.race([
      getCurrentLocation(),
      new Promise(resolve => { timer = setTimeout(resolve, 5000); }),
    ]);
    return location ? { location } : {};
  } catch {
    return {};
  } finally {
    clearTimeout(timer);
  }
}

export function formatSessionLocation(location) {
  if (!location) return "Not shared";
  return `${location.latitude.toFixed(5)}, ${location.longitude.toFixed(5)} · ±${Math.round(location.accuracyMeters)} m`;
}
