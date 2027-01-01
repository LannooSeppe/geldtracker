// Steps of the amount slider in cents. Small amounts get small steps and so the most room.
const bands = [[2000, 100], [10000, 500], [25000, 1000], [100000, 5000], [500000, 25000]];

export function amountStops(highest: number) {
  const stops = [0];
  let value = 0;
  for (const [until, step] of bands) {
    while (value < until && value < highest) stops.push((value += step));
  }
  let step = 100000;
  while (value < highest) {
    if (value >= step * 10) step *= 10;
    stops.push((value += step));
  }
  return stops.length > 1 ? stops : [0, 100];
}

export function nearestStop(stops: number[], cents: number) {
  let best = 0;
  stops.forEach((stop, i) => {
    if (Math.abs(stop - cents) < Math.abs(stops[best] - cents)) best = i;
  });
  return best;
}
