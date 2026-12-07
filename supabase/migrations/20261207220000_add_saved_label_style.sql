begin;

alter table public.saved_labels
  add column color text check (color in ('slate', 'teal', 'green', 'blue', 'violet', 'rose', 'amber', 'orange')),
  add column icon text check (icon in ('tag', 'subscriptions', 'shopping', 'gift', 'health', 'cafe', 'household', 'pets', 'home', 'care', 'phone', 'clothes', 'salary', 'sport', 'transport', 'insurance', 'food', 'leisure', 'energy', 'travel', 'study', 'savings'));

commit;
