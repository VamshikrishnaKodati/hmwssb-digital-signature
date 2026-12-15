function parseSiteLocation(value) {
  if (value === undefined || value === null) return { value };
  if (typeof value !== 'object' || Array.isArray(value)) {
    return { error: 'Site location must be an object.' };
  }

  const { latitude, longitude, landmark = '' } = value;
  if (typeof landmark !== 'string' || landmark.length > 500) {
    return { error: 'Landmark note must be at most 500 characters.' };
  }

  const note = landmark.trim();
  if (latitude == null && longitude == null) {
    return { value: note ? { landmark: note } : null };
  }

  if (!Number.isFinite(latitude) || !Number.isFinite(longitude)
      || Math.abs(latitude) > 90 || Math.abs(longitude) > 180) {
    return { error: 'Provide both latitude (−90 to 90) and longitude (−180 to 180) for the site pin.' };
  }

  return { value: { latitude, longitude, landmark: note } };
}

module.exports = { parseSiteLocation };
