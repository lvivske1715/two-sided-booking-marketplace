begin;

truncate stripe_events, bookings, offers, users;

insert into users (id, email, name, role) values
  ('00000000-0000-4000-8000-000000000001', 'admin@example.com', 'Admin', 'admin'),
  ('00000000-0000-4000-8000-000000000002', 'anna@example.com', 'Anna Kovalenko', 'seller'),
  ('00000000-0000-4000-8000-000000000003', 'mark@example.com', 'Mark Shevchuk', 'seller'),
  ('00000000-0000-4000-8000-000000000004', 'olena@example.com', 'Olena Bondar', 'buyer'),
  ('00000000-0000-4000-8000-000000000005', 'taras@example.com', 'Taras Melnyk', 'buyer');

insert into offers (id, seller_id, title, description, starts_at, price_cents, capacity, seats_booked) values
  ('00000000-0000-4000-9000-000000000001', '00000000-0000-4000-8000-000000000002',
   'Pottery workshop', 'Make your own mug in a two-hour class.',
   date_trunc('day', now()) + interval '7 days 18 hours', 4500, 8, 3),
  ('00000000-0000-4000-9000-000000000002', '00000000-0000-4000-8000-000000000002',
   'Watercolor basics', 'All materials included.',
   date_trunc('day', now()) + interval '10 days 11 hours', 3000, 12, 0),
  ('00000000-0000-4000-9000-000000000003', '00000000-0000-4000-8000-000000000003',
   'City walking tour', 'Old town history in 90 minutes.',
   date_trunc('day', now()) + interval '3 days 10 hours', 1500, 20, 1),
  ('00000000-0000-4000-9000-000000000004', '00000000-0000-4000-8000-000000000003',
   'Wine tasting for two', 'One seat left.',
   date_trunc('day', now()) + interval '5 days 19 hours', 6000, 2, 1);

insert into bookings (offer_id, buyer_id, seats, status, amount_cents, fee_cents) values
  ('00000000-0000-4000-9000-000000000001', '00000000-0000-4000-8000-000000000004', 2, 'paid', 9000, 900),
  ('00000000-0000-4000-9000-000000000001', '00000000-0000-4000-8000-000000000005', 1, 'paid', 4500, 450),
  ('00000000-0000-4000-9000-000000000003', '00000000-0000-4000-8000-000000000004', 1, 'pending', 1500, 150),
  ('00000000-0000-4000-9000-000000000004', '00000000-0000-4000-8000-000000000005', 1, 'paid', 6000, 600);

commit;
