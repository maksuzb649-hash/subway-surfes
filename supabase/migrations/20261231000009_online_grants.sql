-- TOSHKENT RUNNER — online tizim, 9-qism (oxirgi): funksiyalar ruxsati va haqoratli so'zlar ro'yxati. Hamma funksiyalar yaratilgandan keyin ishlaydi.

-- RLS siyosatlari ichidagi yordamchi funksiyalar "authenticated" nomidan bajariladi: faqat shularga ruxsat.
-- (private sxemasi API orqali ochilmagan: bu funksiyalarni to'g'ridan-to'g'ri chaqirib bo'lmaydi.)
grant usage on schema private to authenticated;
revoke execute on all functions in schema private from public;
grant execute on function private.can_read_conv(uuid), private.can_see_members(uuid), private.topic_member(text),
  private.can_read_media(text), private.can_upload_media(text) to authenticated;

-- API funksiyalari: kirmaganlar (anon) faqat xato yozishi va qurilma kaliti bilan bildirishnoma tekshirishi mumkin
revoke execute on all functions in schema public from public, anon;
grant execute on all functions in schema public to authenticated;
grant execute on function public.push_poll(uuid, text), public.log_error(text, text, text, text) to anon;

-- haqoratli so'zlar (o'zak + so'z oxiri ixtiyoriy). Kirill harflari ikkala registrda, lotin harflari 'i' bayrog'i bilan.
insert into private.bad_words (pattern) values
  ('[хХxX][уУyY][йЙиИяЯеЕёЁюЮ]'), ('[пПpP][иИiI][зЗzZ3][дДdD]'), ('[еЕёЁ][бБ][аАуУлЛ]'), ('[бБ][лЛ][яЯ]'), ('[сС][уУ][кК][аАиИ]'),
  ('[мМ][уУ][дД][аАоО][кК]'), ('[пП][иИ][дД][оОаА][рР]'), ('[гГ][аАоО][нН][дД][оОаА][нН]'), ('[шШ][лЛ][юЮ][хХ]'), ('[зЗ][аА][лЛ][уУ][пП]'),
  ('[дД][оОаА][лЛ][бБ][оОаА][её][бБ]'), ('[дД][аА][лЛ][бБ][аА][её][бБ]'), ('[жЖ][аА][лЛ][аА][бБ]'), ('[қҚкК][аА][нН][жЖ][иИ][қҚкК]'),
  ('[қҚкК][ўЎоО][тТ][аА][қҚкК]'), ('[сС][иИ][кК][аАиИдДтТ]'), ('[ҳҲхХ][аА][рР][оО][мМ][иИйЙ]'),
  ('fu+ck'), ('fck'), ('sh[i1]t'), ('b[i1]tch'), ('cunt'), ('wh[o0]re'), ('slut'), ('dick'), ('pussy'), ('n[i1]gg'), ('fagg?[o0]t'),
  ('retard'), ('assh[o0]le'), ('motherf'), ('blya'), ('blyat'), ('pizd'), ('nahu[iy]'), ('ebat'), ('yeba'), ('suka'), ('mudak'), ('pidor'),
  ('pidar'), ('gandon'), ('zalup'), ('shlyuh'), ('dolboy'), ('dalbay'), ('jalab'), ('qanjiq'), ('qo[''‘’ʻ`]?taq'), ('sik[aidt]'), ('[hx]arom[iy]')
on conflict (pattern) do nothing;
