export const BLOCS = ["Europa", "Azië", "Amerika's", "Andere regio's"];

export function validateSeatLayout(seats) {
  if (!Array.isArray(seats) || seats.length !== 20) return false;
  const ids = new Set();
  const candidates = new Set();
  for (const seat of seats) {
    if (!seat || !Number.isInteger(seat.id) || seat.id < 1 || seat.id > 20) return false;
    if (ids.has(seat.id) || !BLOCS.includes(seat.bloc) || typeof seat.pinned !== "boolean") return false;
    ids.add(seat.id);
    if (seat.candidateId != null) {
      if (typeof seat.candidateId !== "string" || candidates.has(seat.candidateId)) return false;
      candidates.add(seat.candidateId);
    }
  }
  if (ids.size !== 20) return false;
  return BLOCS.every((bloc) => seats.filter((seat) => seat.bloc === bloc).length === 5);
}

export function findOpenSeat(seats, bloc) {
  if (!BLOCS.includes(bloc) || !validateSeatLayout(seats)) return null;
  return seats.find((seat) => seat.bloc === bloc && !seat.candidateId && !seat.pinned) ?? null;
}

export function canAssignCandidate(seats, seat, candidate) {
  return Boolean(
    validateSeatLayout(seats) &&
    seat && seats.some((item) => item.id === seat.id) &&
    candidate && typeof candidate.id === "string" && candidate.id.length > 0 &&
    BLOCS.includes(candidate.bloc) &&
    seat.bloc === candidate.bloc &&
    !seat.candidateId &&
    !seat.pinned &&
    !seats.some((other) => other.candidateId === candidate.id)
  );
}
