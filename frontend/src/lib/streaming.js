// Source markers ([S1], [S1, S2], or one still being written at the end) are
// hidden in provisional streamed text: its citations are not verified yet.
export const stripSourceMarkers = (text) => text.replace(/\[\s*S\d+[^\]]*\]?/g, '').replace(/ {2,}/g, ' ')
