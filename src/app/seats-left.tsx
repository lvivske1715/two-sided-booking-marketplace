export function SeatsLeft({ capacity, seatsBooked }: { capacity: number; seatsBooked: number }) {
  const left = capacity - seatsBooked;
  if (left === 0) return <span className="font-medium text-red-600">Sold out</span>;
  return (
    <span>
      {left} of {capacity} seats left
    </span>
  );
}
