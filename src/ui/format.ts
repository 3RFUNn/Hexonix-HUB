const score = new Intl.NumberFormat('en-US');

export const formatScore = (value: number): string => score.format(Math.max(0, Math.round(value)));

/** Rounds up, so 0:00 appears only when the time is really gone. */
export const formatTime = (msLeft: number): string => {
  const seconds = Math.ceil(Math.max(0, msLeft) / 1000);
  return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`;
};
