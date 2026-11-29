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

### Webhook

Webhook để Stripe và PayPal báo thẳng về server khi khách trả cọc, khi có hoàn tiền hay khiếu nại. Nhờ vậy lịch hẹn vẫn được xác nhận khi khách trả xong nhưng đóng trình duyệt trước khi quay lại trang. Những khoản cần người xử lý (trả cọc 2 lần, trả cọc khi khung giờ đã hết chỗ hoặc lịch đã huỷ, số tiền không khớp, khiếu nại) hiện ở trang **Thanh toán** của admin và được gửi email tới `SHOP_EMAIL`.

- **Stripe** (Dashboard → Developers → Webhooks → Add endpoint): địa chỉ `https://kimonosunny.phlybi.io.vn/api/payments/stripe/webhook`, sự kiện `payment_intent.succeeded`, `charge.refunded`, `charge.dispute.created`. Chép *Signing secret* (`whsec_…`) rồi `npx wrangler secret put STRIPE_WEBHOOK_SECRET`.
- **PayPal** (developer.paypal.com → app của bạn → Webhooks → Add webhook): địa chỉ `https://kimonosunny.phlybi.io.vn/api/payments/paypal/webhook`, sự kiện `PAYMENT.CAPTURE.COMPLETED`, `PAYMENT.CAPTURE.REFUNDED`, `PAYMENT.CAPTURE.REVERSED`, `CUSTOMER.DISPUTE.CREATED`. Chép *Webhook ID* rồi `npx wrangler secret put PAYPAL_WEBHOOK_ID`.

Chưa khai báo secret thì hai địa chỉ trên trả lỗi 503 và web vẫn xác nhận lịch hẹn qua trình duyệt của khách như trước.

## Cơ sở dữ liệu

Đặt chỗ lưu trong Cloudflare D1 (database `kimonosunny`, binding `DB` trong `wrangler.jsonc`), dùng chung cho mọi bản Worker. Bảng nằm trong `migrations/`:

```bash
npm run db:migrate:local    # tạo/cập nhật bảng cho D1 trên máy (.wrangler/), dùng cho npm run dev và preview
npm run db:migrate:remote   # áp dụng lên D1 thật; npm run deploy tự chạy bước này trước
```

Thêm bảng hay cột: tạo file mới bằng `npx wrangler d1 migrations create kimonosunny <tên>`, không sửa file migration cũ. Không có binding (ví dụ `next start` ngoài Cloudflare) thì đặt chỗ tạm lưu trong bộ nhớ và log cảnh báo.

Xem dữ liệu: `npx wrangler d1 execute kimonosunny --remote --command "SELECT reference, status, date, time FROM bookings ORDER BY created_at DESC LIMIT 20"`.

## Trang quản trị (/admin)

Giao diện tiếng Việt cho tiệm: lịch trong ngày theo khung giờ, tìm lịch hẹn, ghi nhận khách đến / hoàn tất (thu phần còn lại) / không đến, đổi giờ, huỷ và hoàn cọc theo chính sách 3 ngày, ghi chú nội bộ, nhật ký thao tác, lịch tháng, chỉnh sức chứa từng ngày/khung giờ, tạo lịch hẹn cho khách gọi điện hoặc đến thẳng. Chỉ chủ tiệm mới được huỷ/hoàn cọc, chỉnh sức chứa, xem **Báo cáo** (tiền cọc, đã thu, còn phải thu, tỉ lệ không đến, theo gói, ngôn ngữ, quốc gia; tải CSV) và trang **Thanh toán** (thông báo từ webhook).

### Kho kimono

Trang **Kimono** (`/admin/kimonos`, cả chủ tiệm và nhân viên) quản lý từng bộ: mã (ví dụ `F-012`), gói, size, màu/hoa văn, ghi chú, ảnh và trạng thái *sẵn sàng*, *đang cho thuê*, *đang giặt*, *cần sửa*, *ngừng dùng* (chỉ chủ tiệm cho ngừng dùng).

- Trong trang lịch hẹn, nhân viên gán từng bộ cho khách (gói khách đã đặt hiện trước), nhận lại khi khách trả (đem giặt, sẵn sàng hoặc cần sửa), hoặc bỏ gán nếu gán nhầm. Bấm **Hoàn tất** lịch hẹn thì các bộ khách còn giữ tự chuyển sang *đang giặt*; trang Kimono có nút đưa tất cả bộ đang giặt về *sẵn sàng*.
- Mỗi bộ có lịch sử khách đã mặc và nhật ký thao tác.
- Kho không chặn khách đặt online. Trang Hôm nay và lịch tháng báo **thiếu kimono** khi một gói có nhiều khách trong ngày hơn số bộ dùng được (sẵn sàng, đang cho thuê, đang giặt; không tính bộ cần sửa). Gói chưa nhập bộ nào thì chỉ ghi "chưa nhập kho".
- Ảnh chụp từ điện thoại được thu nhỏ còn tối đa 1600 px ngay trên máy rồi lưu vào Cloudflare R2 (bucket `kimonosunny-photos`, binding `KIMONO_PHOTOS`). Ảnh chỉ xem được khi đã đăng nhập admin.

**Hiện chưa bật lưu ảnh:** tài khoản Cloudflare chưa bật R2 nên khối `r2_buckets` trong `wrangler.jsonc` đang được comment. Kho kimono vẫn chạy đủ; chỉ riêng nút tải ảnh báo "Chưa bật nơi lưu ảnh", kể cả khi chạy trên máy. Để bật (một lần):

1. Cloudflare dashboard → **R2 Object Storage** → bật R2 (gói miễn phí 10 GB, cần thêm phương thức thanh toán).
2. Tạo bucket:

   ```bash
   npx wrangler r2 bucket create kimonosunny-photos
   ```

3. Bỏ comment khối `r2_buckets` trong `wrangler.jsonc`, rồi `npm run deploy`.

Khi đã có binding mà bucket chưa tồn tại thì `npm run deploy` báo lỗi. Trên máy (`npm run dev`, `npm run preview`) R2 chạy giả lập trong `.wrangler/`, không cần bật.

### Khách tự đổi hoặc huỷ lịch

Email xác nhận, nhắc lịch và đổi lịch có nút mở trang `/<ngôn ngữ>/book/manage?token=…`. Mỗi email có một link bí mật riêng; database chỉ lưu mã băm của link. Theo đúng chính sách trên web:

- Từ 3 ngày trước ngày đến trở lên: khách tự đổi sang khung giờ còn chỗ, hoặc tự huỷ và được hoàn toàn bộ cọc qua Stripe/PayPal. Cọc thu tại tiệm thì tiệm tự hoàn (trang lịch hẹn ghi "cần hoàn thủ công").
- Trong vòng 3 ngày: chỉ tự huỷ được, không hoàn cọc; muốn đổi giờ thì liên hệ tiệm.

Mỗi lần khách đổi hoặc huỷ, khách nhận email xác nhận và tiệm nhận email báo (`SHOP_EMAIL`); nhật ký lịch hẹn ghi người làm là "khách".

Trên máy (`npm run dev`, `npm run preview`) mở `http://localhost:3000/admin` (hoặc cổng bạn chạy) là vào thẳng với quyền chủ tiệm khi chưa cấu hình Access. Trên tên miền thật, chưa cấu hình Access thì không ai vào được.

### Bật đăng nhập bằng Cloudflare Access

1. Cloudflare dashboard → **Zero Trust** (gói Free) → chọn tên team, ví dụ `sunny` → team domain là `https://sunny.cloudflareaccess.com`.
2. **Access → Applications → Add an application → Self-hosted**: domain `kimonosunny.phlybi.io.vn`, path `admin`. Phần đăng nhập để mặc định **One-time PIN** (mã gửi qua email).
3. Tạo policy **Allow**, Include → *Emails*: email của chủ tiệm và nhân viên.
4. Mở application vừa tạo, chép **Application Audience (AUD) Tag**.
5. Khai báo cho Worker:

```bash
npx wrangler secret put ACCESS_TEAM_DOMAIN   # https://sunny.cloudflareaccess.com
npx wrangler secret put ACCESS_AUD           # AUD tag ở bước 4
npx wrangler secret put ADMIN_OWNER_EMAILS   # email chủ tiệm, cách nhau bằng dấu phẩy; người còn lại là nhân viên
```

Worker vẫn tự kiểm tra token của Access trên mọi trang và thao tác, nên gọi thẳng vào Worker (ví dụ địa chỉ workers.dev) cũng không vào được.

### Email

Email xác nhận (khi khách trả cọc hoặc khi tạo lịch tại tiệm) và email nhắc lịch (9:00 sáng giờ Nhật, cho khách ngày mai) gửi bằng đúng ngôn ngữ khách đã đặt; tiệm nhận email báo lịch mới bằng tiếng Việt. Chưa có key thì chạy demo: chỉ ghi log, không gửi.

```bash
npx wrangler secret put RESEND_API_KEY   # resend.com, sau khi xác thực tên miền gửi
npx wrangler secret put EMAIL_FROM       # ví dụ: Sunny Kimono <booking@kimono-rentals.com>
npx wrangler secret put SHOP_EMAIL       # hộp thư nhận báo lịch mới
npx wrangler secret put CRON_SECRET      # chuỗi ngẫu nhiên bất kỳ, để Cron Trigger gọi /api/cron/reminders
```

Cron Trigger khai báo ở `triggers.crons` trong `wrangler.jsonc`; Worker chạy qua `custom-worker.ts` để có hàm `scheduled`. Trong trang admin cũng có nút gửi nhắc lịch ngay.

### Dữ liệu giả lập

Lịch online chỉ tính đặt chỗ thật và sức chứa trong admin. Muốn lịch trông kín để demo, đặt `DEMO_BUSY_SLOTS=1` (biến `vars` trong `wrangler.jsonc` hoặc `.env.local`).

## Ngôn ngữ

Trang có 5 ngôn ngữ: tiếng Anh (`/en`), Nhật (`/ja`), Hàn (`/ko`), Trung giản thể (`/zh-hans`) và Trung phồn thể (`/zh-hant`, dùng cho Đài Loan và Hồng Kông). Vào `/` hoặc `/book` sẽ được chuyển sang ngôn ngữ khách đã chọn trước đó (cookie `NEXT_LOCALE`), nếu chưa chọn thì theo ngôn ngữ trình duyệt, mặc định là tiếng Anh. Phần chuyển hướng nằm trong `redirects()` của `next.config.ts`, nên các trang vẫn được dựng sẵn và không cần proxy trên Cloudflare.

Tiếng Nhật dùng font Noto tải từ Google Fonts (tự host qua `next/font`); tiếng Hàn và Trung dùng font có sẵn trên máy khách (PingFang, Songti, Apple SD Gothic Neo, Microsoft YaHei/JhengHei, Malgun Gothic, Noto CJK trên Android) để không phải tải thêm CSS font cho mọi trang.

Toàn bộ chữ nằm trong `src/i18n/dictionaries/` (`en.ts` là bản gốc). Thêm một ngôn ngữ:

1. Tạo `src/i18n/dictionaries/<mã>.ts`, khai báo kiểu `Dictionary`; TypeScript sẽ báo chỗ còn thiếu.
2. Thêm mã vào `locales`, `localeSettings` (`src/i18n/config.ts`) và `dictionaries/load.ts`.
3. Chạy `npm test`: test sẽ báo nếu bản dịch thiếu chữ hoặc làm mất chỗ chèn như `{count}`.

## Giới hạn hiện tại

- Hoàn cọc và webhook của Stripe và PayPal đã viết theo API của hai bên nhưng chưa chạy thử với key thật (hiện chỉ chạy ở chế độ demo và bằng test).
- `cacheComponents` của Next.js đang tắt trong `next.config.ts` vì chưa chạy được trên Cloudflare Workers (request bị treo).
- Ảnh `next/image` được phục vụ nguyên bản, không resize (chưa gắn binding Cloudflare Images).
