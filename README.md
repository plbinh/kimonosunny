# Sunny Kimono

Trang demo cho tiệm thuê kimono: trang giới thiệu, luồng đặt chỗ 4 bước, đặt cọc qua Stripe hoặc PayPal (tự chuyển sang chế độ demo khi chưa có key). Next.js 16, chạy trên Cloudflare Workers qua [OpenNext](https://opennext.js.org/cloudflare).

Đang chạy ở https://kimonosunny.phlybi.io.vn (Worker `kimonosunny`).

## Chạy trên máy

```bash
npm install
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

## Ngôn ngữ

Trang có 5 ngôn ngữ: tiếng Anh (`/en`), Nhật (`/ja`), Hàn (`/ko`), Trung giản thể (`/zh-hans`) và Trung phồn thể (`/zh-hant`, dùng cho Đài Loan và Hồng Kông). Vào `/` hoặc `/book` sẽ được chuyển sang ngôn ngữ khách đã chọn trước đó (cookie `NEXT_LOCALE`), nếu chưa chọn thì theo ngôn ngữ trình duyệt, mặc định là tiếng Anh. Phần chuyển hướng nằm trong `redirects()` của `next.config.ts`, nên các trang vẫn được dựng sẵn và không cần proxy trên Cloudflare.

Tiếng Nhật dùng font Noto tải từ Google Fonts (tự host qua `next/font`); tiếng Hàn và Trung dùng font có sẵn trên máy khách (PingFang, Songti, Apple SD Gothic Neo, Microsoft YaHei/JhengHei, Malgun Gothic, Noto CJK trên Android) để không phải tải thêm CSS font cho mọi trang.

Toàn bộ chữ nằm trong `src/i18n/dictionaries/` (`en.ts` là bản gốc). Thêm một ngôn ngữ:

1. Tạo `src/i18n/dictionaries/<mã>.ts`, khai báo kiểu `Dictionary`; TypeScript sẽ báo chỗ còn thiếu.
2. Thêm mã vào `locales`, `localeSettings` (`src/i18n/config.ts`) và `dictionaries/load.ts`.
3. Chạy `npm test`: test sẽ báo nếu bản dịch thiếu chữ hoặc làm mất chỗ chèn như `{count}`.

## Giới hạn hiện tại

- Đặt chỗ lưu trong bộ nhớ của Worker (`src/lib/booking/store.ts`), không có cơ sở dữ liệu: dữ liệu mất khi Worker khởi động lại, và các bản Worker ở những nơi khác nhau không thấy đặt chỗ của nhau. Chỉ dùng làm demo; muốn dùng thật thì chuyển store sang D1 hoặc KV.
- `cacheComponents` của Next.js đang tắt trong `next.config.ts` vì chưa chạy được trên Cloudflare Workers (request bị treo).
- Ảnh `next/image` được phục vụ nguyên bản, không resize (chưa gắn binding Cloudflare Images).
