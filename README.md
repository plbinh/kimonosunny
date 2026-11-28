# Sunny Kimono

Trang demo cho tiệm thuê kimono: trang giới thiệu, luồng đặt chỗ 4 bước, đặt cọc qua Stripe hoặc PayPal (tự chuyển sang chế độ demo khi chưa có key). Next.js 16, chạy trên Cloudflare Workers qua [OpenNext](https://opennext.js.org/cloudflare).

Đang chạy ở https://kimonosunny.phlybi.io.vn (Worker `kimonosunny`).

## Chạy trên máy

```bash
npm install
npm run db:migrate:local   # lần đầu, và mỗi khi có migration mới
npm run dev          # Next dev server, http://localhost:3000
npm test             # vitest
npm run lint
```

Thử đúng bản sẽ chạy trên Cloudflare (Workers runtime giả lập, http://localhost:8787):

```bash
npm run preview
```

## Cập nhật trang trên mạng

Sửa code, kiểm tra bằng `npm test`, `npm run lint`, `npm run preview`, rồi:

```bash
npm run deploy
```

Lệnh này build bằng OpenNext, đưa trang dựng sẵn vào static assets và chạy `wrangler deploy`. Cần đăng nhập wrangler (`npx wrangler login`) vào tài khoản Cloudflare chứa tên miền `phlybi.io.vn`. Tên miền phụ khai báo ở `routes` trong `wrangler.jsonc`.

Xem log khi trang chạy: `npx wrangler tail kimonosunny`.

## Key thanh toán

Không có key thì Stripe và PayPal chạy chế độ demo, không trừ tiền. Muốn dùng key test:

- Trên máy: chép `.env.example` thành `.env.local` (cho `npm run dev`) hoặc `.dev.vars` (cho `npm run preview`) rồi điền key.
- Trên Cloudflare: `npx wrangler secret put STRIPE_SECRET_KEY` (tương tự cho `STRIPE_PUBLISHABLE_KEY`, `PAYPAL_CLIENT_ID`, `PAYPAL_CLIENT_SECRET`); `PAYPAL_ENVIRONMENT` đặt ở `vars` trong `wrangler.jsonc`.

## Cơ sở dữ liệu

Đặt chỗ lưu trong Cloudflare D1 (database `kimonosunny`, binding `DB` trong `wrangler.jsonc`), dùng chung cho mọi bản Worker. Bảng nằm trong `migrations/`:

```bash
npm run db:migrate:local    # tạo/cập nhật bảng cho D1 trên máy (.wrangler/), dùng cho npm run dev và preview
npm run db:migrate:remote   # áp dụng lên D1 thật; npm run deploy tự chạy bước này trước
```

Thêm bảng hay cột: tạo file mới bằng `npx wrangler d1 migrations create kimonosunny <tên>`, không sửa file migration cũ. Không có binding (ví dụ `next start` ngoài Cloudflare) thì đặt chỗ tạm lưu trong bộ nhớ và log cảnh báo.

Xem dữ liệu: `npx wrangler d1 execute kimonosunny --remote --command "SELECT reference, status, date, time FROM bookings ORDER BY created_at DESC LIMIT 20"`.

## Ngôn ngữ

Trang có 5 ngôn ngữ: tiếng Anh (`/en`), Nhật (`/ja`), Hàn (`/ko`), Trung giản thể (`/zh-hans`) và Trung phồn thể (`/zh-hant`, dùng cho Đài Loan và Hồng Kông). Vào `/` hoặc `/book` sẽ được chuyển sang ngôn ngữ khách đã chọn trước đó (cookie `NEXT_LOCALE`), nếu chưa chọn thì theo ngôn ngữ trình duyệt, mặc định là tiếng Anh. Phần chuyển hướng nằm trong `redirects()` của `next.config.ts`, nên các trang vẫn được dựng sẵn và không cần proxy trên Cloudflare.

Tiếng Nhật dùng font Noto tải từ Google Fonts (tự host qua `next/font`); tiếng Hàn và Trung dùng font có sẵn trên máy khách (PingFang, Songti, Apple SD Gothic Neo, Microsoft YaHei/JhengHei, Malgun Gothic, Noto CJK trên Android) để không phải tải thêm CSS font cho mọi trang.

Toàn bộ chữ nằm trong `src/i18n/dictionaries/` (`en.ts` là bản gốc). Thêm một ngôn ngữ:

1. Tạo `src/i18n/dictionaries/<mã>.ts`, khai báo kiểu `Dictionary`; TypeScript sẽ báo chỗ còn thiếu.
2. Thêm mã vào `locales`, `localeSettings` (`src/i18n/config.ts`) và `dictionaries/load.ts`.
3. Chạy `npm test`: test sẽ báo nếu bản dịch thiếu chữ hoặc làm mất chỗ chèn như `{count}`.

## Giới hạn hiện tại

- Mức "đã có khách" của từng khung giờ vẫn cộng thêm số liệu giả lập (`mockBookedGuests` trong `src/lib/booking/availability.ts`) để lịch trông giống thật; khi có trang admin quản lý sức chứa thật thì bỏ phần này.
- `cacheComponents` của Next.js đang tắt trong `next.config.ts` vì chưa chạy được trên Cloudflare Workers (request bị treo).
- Ảnh `next/image` được phục vụ nguyên bản, không resize (chưa gắn binding Cloudflare Images).
