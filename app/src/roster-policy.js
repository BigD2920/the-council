export const BLOCS = ["Europa", "Azië", "Amerika's", "Andere regio's"];

export function validateSeatLayout(seats) {
  if (!Array.isArray(seats) || seats.length !== 20) return false;
  return BLOCS.every((bloc) => seats.filter((seat) => seat?.bloc === bloc).length === 5);
}

export function findOpenSeat(seats, bloc) {
  if (!BLOCS.includes(bloc) || !validateSeatLayout(seats)) return null;
  return seats.find((seat) => seat.bloc === bloc && !seat.candidateId && !seat.pinned) ?? null;
}

export function canAssignCandidate(seats, seat, candidate) {
  return Boolean(
    validateSeatLayout(seats) &&
    seat && candidate &&
    BLOCS.includes(candidate.bloc) &&
    seat.bloc === candidate.bloc &&
    !seat.candidateId &&
    !seat.pinned &&
    !seats.some((other) => other.candidateId === candidate.id)
  );
}