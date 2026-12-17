begin;

\set demo_hash '4f351cc6226d2ecd0a7f61d88956679e:bd7a64c66d2e7a298cab86875b47ad3681b6f10670b6c94c23d602591a6d989c853c793d27547edb1dac83fed0ff84e9a96bcce8cc8c61c498fffb0f30109f01'

truncate stripe_events, bookings, offers, sessions, users;

insert into users (id, email, name, role, password_hash) values
  ('00000000-0000-4000-8000-000000000001', 'admin@example.com', 'Admin', 'admin', :'demo_hash'),
  ('00000000-0000-4000-8000-000000000002', 'anna@example.com', 'Anna Kovalenko', 'seller', :'demo_hash'),
  ('00000000-0000-4000-8000-000000000003', 'mark@example.com', 'Mark Shevchuk', 'seller', :'demo_hash'),
  ('00000000-0000-4000-8000-000000000004', 'olena@example.com', 'Olena Bondar', 'buyer', :'demo_hash'),
  ('00000000-0000-4000-8000-000000000005', 'taras@example.com', 'Taras Melnyk', 'buyer', :'demo_hash');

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
