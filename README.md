# Logistics ERP – Frontend

Giao diện web cho phần mềm quản lý logistics lấy **Job** làm trung tâm. API nằm ở repository
[`logistics-erp-backend`](https://github.com/portlogisticslab-quynm/logistics-erp-backend).

Phiên bản: **1.0.0-alpha.7** (giai đoạn 0 – dọn nền). Lộ trình: xem `IMPLEMENTATION_PLAN.md` trong repo backend.

## Công nghệ

React 19 · TypeScript (strict) · Vite · React Router · Vitest + Testing Library · Node **22**

## Chạy trên máy

Cần backend đang chạy ở http://127.0.0.1:8000 (xem README của backend).

```powershell
cd logistics-erp-frontend
.\run_frontend.ps1          # tạo .env nếu chưa có, cài thư viện, chạy http://localhost:5173
```

Hoặc: `cp .env.example .env && npm ci && npm run dev`.

Tài khoản demo khi phát triển là `DEMO_ADMIN_EMAIL` / `DEMO_ADMIN_PASSWORD` trong file `.env` của backend.

## Cấu hình

| Biến | Ý nghĩa |
| --- | --- |
| `VITE_API_BASE_URL` | Địa chỉ API, ví dụ `https://api-logistics.ose.vn/api/v1`. Được đóng vào bản build, đổi thì phải build lại. |

## Lệnh

```bash
npm run dev         # chạy thử
npm run typecheck   # kiểm tra kiểu TypeScript
npm test            # kiểm thử (Vitest)
npm run build       # bản production vào dist/
```

GitHub Actions chạy typecheck, test, build và build Docker image cho mỗi PR.

## Ngôn ngữ

Giao diện mặc định tiếng Việt, người dùng chuyển VI/EN ở thanh trên cùng (lưu trong trình duyệt). Chữ trong code
viết tiếng Anh và bọc trong `t('...')`; thêm câu mới thì thêm bản dịch vào `src/i18n.vi.ts`. `npm test` báo lỗi
nếu câu nào chưa có bản dịch hoặc bản dịch làm mất `{tham_số}`.

## Docker (production)

```bash
docker build --build-arg VITE_API_BASE_URL=https://api-logistics.ose.vn/api/v1 -t logistics-erp-frontend .
docker run -p 8080:8080 logistics-erp-frontend
```

Image build tĩnh rồi phục vụ bằng nginx (cổng 8080, fallback SPA, cache asset dài hạn). `dist/` cũng có thể đưa
thẳng lên Cloudflare Pages.

## Cấu trúc

```
src/
  api.ts             gọi API, gắn token, xử lý 401
  types.ts           kiểu dữ liệu trả về từ API
  i18n.tsx           ngôn ngữ (VI mặc định, EN): t(), status(), nút chuyển VI/EN
  i18n.vi.ts         bản dịch tiếng Việt, khóa là câu tiếng Anh trong code
  dialog.tsx         hộp thoại form và xác nhận trong trang (thay prompt()/confirm())
  statuses.ts        danh sách trạng thái cố định cho lô hàng, container, B/L, mốc, chứng từ
  format.ts          định dạng tiền, phần trăm, ngày theo ngôn ngữ
  list.tsx           danh sách phân trang: tìm kiếm, bộ lọc, sắp xếp, chuyển trang (giữ trên thanh địa chỉ)
  masterData.tsx     danh mục dùng chung cho form
  uploads.ts         quy định file chứng từ (loại file, dung lượng), khớp với backend
  pages/             Dashboard, Customers, Quotations, Jobs, Operations, Master data, Users, Settings, Login
  pages/job360/      Job 360: useJob360 (trạng thái + thao tác) và từng tab
  test/              kiểm thử
```
