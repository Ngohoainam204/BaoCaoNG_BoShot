# Báo cáo nghiên cứu dữ liệu Dashboard NG & Bỏ Shot

## 1. Mục tiêu

Xây dựng Dashboard React/Frappe gồm các biểu đồ:

1. **Top 10 sản phẩm có số lượng NG nhiều nhất**
2. **Top 10 sản phẩm có số lượng bỏ shot nhiều nhất**

Yêu cầu chính:

- Dữ liệu cập nhật gần realtime.
- Không cần chờ phiên làm việc kết thúc.
- Ngày sản xuất được tính theo cửa sổ:
  - Ví dụ chọn **27/08/2026**
  - Từ **27/08/2026 08:00:00**
  - Đến **trước 28/08/2026 08:00:00**
- Các bảng nghiệp vụ liên kết với nhau qua **Phiên làm việc**.
- Sau quá trình kiểm tra DB, nên dùng khóa:
  - `id_oi + product_code`

---

# 2. Các bảng đã xác định

## 2.1. Phiên làm việc

### Bảng

```text
public.mes_oi_confirm
```

### Field đáng chú ý

| Field | Ý nghĩa |
|---|---|
| `id_oi` | Phiên làm việc |
| `id_setup` | Khóa nối sang setup máy |
| `create_date` | Ngày bắt đầu / tạo phiên |
| `create_time` | Giờ bắt đầu / tạo phiên |
| `end_date` | Ngày kết thúc |
| `end_time` | Giờ kết thúc |
| `number_shot` | Số shot |
| `sp_chinh_yn` | Cờ sản phẩm chính |

### Ghi chú realtime

Không được dùng `end_date` để quyết định dữ liệu realtime.

Một phiên đang chạy được kiểm tra thực tế có:

```text
id_oi      = A1000000027362108OIC
create     = 2026-08-27 08:14:08
end_date   = 0001-01-01
end_time   = 00:00:00
```

nhưng cùng thời điểm đã có:

```text
NG          = 6 pcs
Bỏ shot     = 5 shot
SP bỏ       = 10 pcs
Đóng gói    = 2400+ pcs
```

=> Dữ liệu nghiệp vụ được ghi trước khi phiên kết thúc.

Query cũ kiểu:

```sql
AND c.end_date = %s
```

không phù hợp với Dashboard realtime.

---

# 3. Bảng NG

## 3.1. Bảng

```text
public.mes_oi_ng_confirm
```

## 3.2. Các field cần dùng

| Field | Ý nghĩa |
|---|---|
| `id_oi` | Phiên làm việc |
| `product_code` | Mã sản phẩm |
| `ng_qty` | Số lượng NG |
| `create_date` | Ngày ghi nhận NG |
| `create_time` | Giờ ghi nhận NG |
| `error_code` | Mã lỗi NG |
| `id_oi_ng` | ID bản ghi NG riêng |
| `ma_nv` | Mã nhân viên |

Ví dụ đã kiểm tra:

```text
id_oi        = A1000000027338877OIC
product_code = 1014082302
ng_qty       = 10
```

### Công thức

Trong phạm vi một phiên + sản phẩm:

```sql
SUM(ng_qty)
```

### Điều kiện thời gian

```sql
(create_date + create_time) >= from_datetime
AND
(create_date + create_time) < to_datetime
```

Ví dụ ngày 27/08:

```sql
>= TIMESTAMP '2026-08-27 08:00:00'
<  TIMESTAMP '2026-08-28 08:00:00'
```

---

# 4. Bảng bỏ shot

## 4.1. Bảng

```text
public.mes_oi_bo_shot
```

## 4.2. Các field

| Field | Ý nghĩa |
|---|---|
| `id_oi` | Phiên làm việc |
| `product_code` | Mã sản phẩm |
| `quantity` | Số shot bỏ |
| `cavity` | Cavity |
| `quantity_product` | Số lượng sản phẩm bị bỏ |
| `date0` | Ngày ghi nhận |
| `time0` | Giờ ghi nhận |
| `machine_code` | Máy / dây chuyền |
| `staff_code` | Nhân viên |

### Quan hệ đã xác nhận

```text
quantity × cavity = quantity_product
```

Ví dụ:

```text
15 shot × cavity 4 = 60 pcs
10 shot × cavity 4 = 40 pcs
```

Tổng phiên:

```text
25 shot
100 pcs bị bỏ
```

### Hai chỉ số khác nhau

Nếu Dashboard muốn **Top số shot bỏ**:

```sql
SUM(quantity)
```

Nếu Dashboard muốn **Top số sản phẩm bị bỏ do bỏ shot**:

```sql
SUM(quantity_product)
```

> Cần nghiệp vụ/leader chốt tên chart cuối cùng muốn biểu diễn chỉ số nào.

### Điều kiện thời gian

```sql
(date0 + time0) >= from_datetime
AND
(date0 + time0) < to_datetime
```

---

# 5. Bảng đóng gói / đóng thùng

## 5.1. Bảng

```text
public.mes_oi_dong_thung
```

## 5.2. Các field

| Field | Ý nghĩa |
|---|---|
| `id_oi` | Phiên làm việc |
| `product_code` | Mã sản phẩm |
| `product_name` | Tên sản phẩm |
| `quantity` | Số lượng của lần đóng gói |
| `serial_tem_thung` | Serial tem thùng |
| `id_thung` | ID nhóm/thùng |
| `stt` | STT tem |
| `ma_thung` | Mã thùng |
| `create_date` | Ngày đóng gói |
| `create_time` | Giờ đóng gói |

### Công thức

```sql
SUM(quantity)
```

theo:

```text
id_oi + product_code
```

### Không dùng DISTINCT theo `id_thung`

Đã kiểm tra case:

```text
id_oi = A1000000027365004OIC
product_code = QL2-7797-000
```

Có:

```text
40 record
40 serial_tem_thung khác nhau
mỗi record quantity = 80
```

Tổng đúng:

```text
40 × 80 = 3200 pcs
```

Dù `id_thung` giống nhau và `create_time` giống nhau, đây vẫn là nhiều tem/thùng hợp lệ.

Do đó:

```sql
SUM(quantity)
```

và **không** `SUM(DISTINCT quantity)` hoặc DISTINCT theo `id_thung`.

### Điều kiện thời gian

```sql
(create_date + create_time) >= from_datetime
AND
(create_date + create_time) < to_datetime
```

---

# 6. Khóa liên kết giữa các bảng

Ban đầu leader xác nhận:

```text
Phiên làm việc
```

là khóa liên kết nghiệp vụ.

Qua kiểm tra dữ liệu thực tế, nên dùng:

```text
id_oi + product_code
```

thay vì chỉ `id_oi`.

Lý do:

Một `id_oi` có thể xuất hiện với nhiều `product_code`.

Ví dụ đã phát hiện:

```text
A1000000027364782OIC
```

có các mã:

```text
52155-BZ240-1
52156-BZ260-1
```

Vì vậy join chỉ bằng:

```sql
ON a.id_oi = b.id_oi
```

có nguy cơ ghép sai sản phẩm.

Khóa an toàn hơn:

```sql
ON a.id_oi = b.id_oi
AND a.product_code = b.product_code
```

---

# 7. Không JOIN raw 3 bảng rồi SUM

Đây là rule rất quan trọng.

Một phiên có thể có:

```text
NG          -> nhiều record
Bỏ shot     -> nhiều record
Đóng thùng  -> rất nhiều record
```

Ví dụ:

```text
mes_oi_confirm       = 1 dòng
mes_oi_ng_confirm    = 0 hoặc nhiều dòng
mes_oi_bo_shot       = 1 hoặc nhiều dòng
mes_oi_dong_thung    = 16, 40, 60... dòng
```

Nếu JOIN raw:

```sql
NG
JOIN bỏ shot
JOIN đóng thùng
```

rồi mới:

```sql
SUM(...)
```

thì các dòng có thể bị nhân chéo, làm sai số lượng.

## Cách đúng

### Bước 1

Aggregate từng bảng riêng theo:

```text
id_oi + product_code
```

### Bước 2

Sau đó mới JOIN các dataset đã aggregate.

---

# 8. Dataset trung gian đề xuất

Dataset backend nên chuẩn hóa thành dạng:

| id_oi | product_code | product_name | sl_ng | so_shot_bo | sl_sp_bo | sl_dong_goi |
|---|---|---|---:|---:|---:|---:|

Ví dụ thực tế đã kiểm tra:

```text
id_oi        = A1000000027362108OIC
product_code = RC4-3054-000

sl_ng        = 6
so_shot_bo   = 5
sl_sp_bo     = 10
sl_dong_goi  = 2440
```

Trong lúc test, `sl_dong_goi` đã tăng từ:

```text
2400
```

lên:

```text
2440
```

mà phiên chưa kết thúc.

=> Dashboard có thể refresh gần realtime.

---

# 9. Cửa sổ ngày sản xuất 08:00 -> 08:00

Đã chốt:

Nếu chọn:

```text
27/08/2026
```

thì:

```text
from_datetime = 2026-08-27 08:00:00
to_datetime   = 2026-08-28 08:00:00
```

Điều kiện:

```sql
event_time >= from_datetime
AND event_time < to_datetime
```

Không dùng:

```sql
<= to_datetime
```

để tránh record đúng `08:00:00` bị tính vào hai ngày.

---

# 10. Phiên vắt qua mốc 08:00

Đã tìm thấy nhiều phiên thực tế chạy qua mốc 08:00.

Ví dụ:

```text
A1000000027360521OIC
07:57:46 -> 14:58:00
```

và:

```text
A1000000027336065OIC
2026-08-26 11:10 -> 2026-08-27 08:06
```

## Rule đề xuất

Dashboard lọc theo **thời điểm phát sinh từng record**, không kéo toàn bộ phiên vào ngày mới.

Ví dụ:

```text
07:57 đóng gói 100 pcs -> ngày trước
08:05 đóng gói 80 pcs  -> ngày hiện tại
09:00 NG 2 pcs         -> ngày hiện tại
10:00 bỏ 3 shot        -> ngày hiện tại
```

`id_oi` dùng để liên kết nghiệp vụ, còn phân ngày dựa trên timestamp của record.

---

# 11. Query dataset nền tham khảo

```sql
WITH ng AS (
    SELECT
        id_oi,
        product_code,
        SUM(ng_qty) AS sl_ng
    FROM public.mes_oi_ng_confirm
    WHERE
        (create_date + create_time) >= %(from_datetime)s
        AND
        (create_date + create_time) < %(to_datetime)s
    GROUP BY id_oi, product_code
),

bo_shot AS (
    SELECT
        id_oi,
        product_code,
        SUM(quantity) AS so_shot_bo,
        SUM(quantity_product) AS sl_sp_bo
    FROM public.mes_oi_bo_shot
    WHERE
        (date0 + time0) >= %(from_datetime)s
        AND
        (date0 + time0) < %(to_datetime)s
    GROUP BY id_oi, product_code
),

dong_goi AS (
    SELECT
        id_oi,
        product_code,
        MAX(product_name) AS product_name,
        SUM(quantity) AS sl_dong_goi
    FROM public.mes_oi_dong_thung
    WHERE
        (create_date + create_time) >= %(from_datetime)s
        AND
        (create_date + create_time) < %(to_datetime)s
    GROUP BY id_oi, product_code
),

keys AS (
    SELECT id_oi, product_code FROM ng
    UNION
    SELECT id_oi, product_code FROM bo_shot
    UNION
    SELECT id_oi, product_code FROM dong_goi
)

SELECT
    k.id_oi,
    k.product_code,
    d.product_name,

    COALESCE(n.sl_ng, 0) AS sl_ng,
    COALESCE(b.so_shot_bo, 0) AS so_shot_bo,
    COALESCE(b.sl_sp_bo, 0) AS sl_sp_bo,
    COALESCE(d.sl_dong_goi, 0) AS sl_dong_goi

FROM keys k

LEFT JOIN ng n
    ON n.id_oi = k.id_oi
    AND n.product_code = k.product_code

LEFT JOIN bo_shot b
    ON b.id_oi = k.id_oi
    AND b.product_code = k.product_code

LEFT JOIN dong_goi d
    ON d.id_oi = k.id_oi
    AND d.product_code = k.product_code;
```

> Query trên là dataset nền. Sau khi chốt nghiệp vụ có thể tối ưu SQL hoặc tách query Top 10 trực tiếp.

---

# 12. Query Top 10 NG

Từ dataset nền:

```sql
SELECT
    product_code,
    MAX(product_name) AS product_name,
    SUM(sl_ng) AS value
FROM dataset
GROUP BY product_code
HAVING SUM(sl_ng) > 0
ORDER BY value DESC
LIMIT 10;
```

---

# 13. Query Top 10 bỏ shot

Nếu chỉ số là số shot:

```sql
SELECT
    product_code,
    MAX(product_name) AS product_name,
    SUM(so_shot_bo) AS value
FROM dataset
GROUP BY product_code
HAVING SUM(so_shot_bo) > 0
ORDER BY value DESC
LIMIT 10;
```

Nếu nghiệp vụ muốn số sản phẩm bị bỏ:

```sql
SELECT
    product_code,
    MAX(product_name) AS product_name,
    SUM(sl_sp_bo) AS value
FROM dataset
GROUP BY product_code
HAVING SUM(sl_sp_bo) > 0
ORDER BY value DESC
LIMIT 10;
```

---

# 14. Vấn đề product_name

Có trường hợp sản phẩm mới phát sinh NG hoặc bỏ shot nhưng chưa đóng gói.

Khi đó:

```text
product_name = NULL / rỗng
```

nếu chỉ lấy `product_name` từ `mes_oi_dong_thung`.

Ví dụ đã thấy các mã:

```text
425-00122-1
KPH-20322-4500
QC5-3350-000
```

có bỏ shot nhưng chưa có dữ liệu đóng gói tại thời điểm query.

## Hướng xử lý

V1 có thể:

```text
product_name = null / ""
```

và FE fallback hiển thị `product_code`.

V2 nên tìm bảng master sản phẩm để lấy tên sản phẩm theo `product_code`.

Không nên để việc thiếu `product_name` làm mất record khỏi Top 10.

---

# 15. Realtime

Không cần WebSocket ở V1.

Đề xuất:

```text
React
  ↓
poll API mỗi 10-15 giây
  ↓
Frappe API
  ↓
PostgreSQL SELECT
```

Do các bảng được ghi ngay trong quá trình sản xuất nên polling đủ để tạo cảm giác realtime.

Ví dụ:

```js
setInterval(() => {
  loadDashboard();
}, 10000);
```

Cần cleanup interval khi component unmount.

---

# 16. API contract đề xuất

## Endpoint

Ví dụ:

```text
ql_cong_viec_htmp.api.dashboard.get_quality_dashboard
```

## Request

```json
{
  "date": "2026-08-27",
  "line": ""
}
```

Backend tự quy đổi:

```text
date = 2026-08-27

from_datetime = 2026-08-27 08:00:00
to_datetime   = 2026-08-28 08:00:00
```

Nếu sau này cần khoảng nhiều ngày:

```json
{
  "from_date": "2026-08-27",
  "to_date": "2026-08-30",
  "line": ""
}
```

---

# 17. Response API đề xuất

```json
{
  "period": {
    "from": "2026-08-27 08:00:00",
    "to": "2026-08-28 08:00:00"
  },
  "top_ng": [
    {
      "ma_san_pham": "RC4-3054-000",
      "ten_san_pham": "Căn chỉnh giấy bên trái...",
      "value": 28
    }
  ],
  "top_bo_shot": [
    {
      "ma_san_pham": "QC7-9802-000",
      "ten_san_pham": "Nắp đậy thanh dẫn hướng...",
      "value": 24
    }
  ],
  "updated_at": "2026-08-27 15:00:00"
}
```

## Rule quan trọng

Frontend không cần biết DB đang dùng:

```text
ng_qty
quantity
quantity_product
```

Backend map về:

```text
ma_san_pham
ten_san_pham
value
```

để component chart dùng chung.

---

# 18. Thiết kế Frontend

Dashboard hiện tại dự kiến:

```text
┌─────────────────────────────────────────────────────────────┐
│ Dashboard chất lượng                                       │
│ [Ngày] [Dây chuyền]                       [Làm mới]         │
├──────────────────────────────┬──────────────────────────────┤
│ Top 10 sản phẩm NG           │ Top 10 sản phẩm bỏ shot     │
│                              │                              │
│        █                     │      █                       │
│    █   █                     │  █   █                       │
│ █  █   █ ...                 │  █ █ █ ...                   │
│ SP1 SP2 SP3                  │ SP1 SP2 SP3                  │
└──────────────────────────────┴──────────────────────────────┘
```

Biểu đồ:

- Bar chart dạng cột đứng.
- X-axis: mã sản phẩm.
- Y-axis: số lượng.
- Tooltip:
  - Mã sản phẩm.
  - Tên sản phẩm.
  - Giá trị.
- Desktop: hai chart nằm cạnh nhau.
- Mobile/tablet: xuống 2 hàng.
- Có:
  - loading
  - error
  - empty state
  - auto refresh

---

# 19. Prompt cho AI Backend

## Mục tiêu

Dùng prompt này khi giao phần backend cho AI/Codex.

```text
Bạn đang phát triển backend Frappe cho Dashboard chất lượng sản xuất.

Trước khi code, đọc kỹ báo cáo nghiên cứu dữ liệu này và giữ nguyên các rule nghiệp vụ đã xác nhận.

Mục tiêu:
Tạo Frappe API trả dữ liệu:
1. Top 10 sản phẩm NG nhiều nhất.
2. Top 10 sản phẩm bỏ shot nhiều nhất.

DATABASE

NG:
public.mes_oi_ng_confirm

Các field:
- id_oi
- product_code
- ng_qty
- create_date
- create_time

Bỏ shot:
public.mes_oi_bo_shot

Các field:
- id_oi
- product_code
- quantity
- quantity_product
- cavity
- date0
- time0

Đóng gói:
public.mes_oi_dong_thung

Các field:
- id_oi
- product_code
- product_name
- quantity
- create_date
- create_time
- serial_tem_thung

RULE QUAN TRỌNG

1. Ngày sản xuất bắt đầu lúc 08:00.

Ví dụ date = 2026-08-27:
from_datetime = 2026-08-27 08:00:00
to_datetime   = 2026-08-28 08:00:00

Điều kiện:
event_time >= from_datetime
event_time < to_datetime

2. Dashboard phải realtime.
Không được phụ thuộc mes_oi_confirm.end_date/end_time.
Không được chỉ lấy phiên đã kết thúc.

3. Khóa nghiệp vụ khi ghép:
id_oi + product_code

Không chỉ dùng id_oi vì một phiên có thể có nhiều product_code.

4. Không JOIN raw ba bảng rồi SUM.
Phải aggregate từng bảng trước theo:
id_oi + product_code

Sau đó mới JOIN dataset đã aggregate để tránh nhân bản số lượng.

5. NG:
SUM(mes_oi_ng_confirm.ng_qty)

6. Bỏ shot:
Cần hỗ trợ:
SUM(quantity) = số shot bỏ
SUM(quantity_product) = số sản phẩm bị bỏ

Nếu chưa được cấu hình nghiệp vụ thì tách rõ hai field trong internal dataset.
API chart dùng field đã được project config/chốt.

7. Đóng gói:
SUM(mes_oi_dong_thung.quantity)

Không DISTINCT theo id_thung.
Nhiều record cùng timestamp có thể là nhiều serial_tem_thung hợp lệ.

8. product_name có thể null nếu sản phẩm chưa phát sinh đóng gói.
Không được loại record chỉ vì thiếu product_name.

9. API response không expose tên field DB.
Chuẩn hóa về:
ma_san_pham
ten_san_pham
value

10. Không thay đổi bảng nguồn.
Chỉ có quyền SELECT/read.

Hãy:
- đọc convention project Frappe hiện tại trước khi sửa;
- tìm cách project hiện tại kết nối PostgreSQL read-only;
- tái sử dụng connection/helper hiện có nếu có;
- parameterize query, không nối string SQL từ input;
- validate date;
- có error handling;
- không log dữ liệu thừa;
- ưu tiên một API trả cả top_ng và top_bo_shot;
- code rõ ràng, dễ bảo trì;
- báo cáo file đã sửa và SQL cuối cùng.

API contract mong muốn:

Request:
{
  "date": "2026-08-27",
  "line": ""
}

Response:
{
  "period": {
    "from": "2026-08-27 08:00:00",
    "to": "2026-08-28 08:00:00"
  },
  "top_ng": [
    {
      "ma_san_pham": "...",
      "ten_san_pham": "...",
      "value": 0
    }
  ],
  "top_bo_shot": [
    {
      "ma_san_pham": "...",
      "ten_san_pham": "...",
      "value": 0
    }
  ],
  "updated_at": "..."
}

Không làm Frontend trong task backend này.
```

---

# 20. Prompt cho AI Frontend

```text
Bạn đang phát triển Frontend React cho Dashboard chất lượng sản xuất.

Hãy đọc báo cáo nghiên cứu dữ liệu/API contract trước khi sửa code.

Mục tiêu:
Hiển thị 2 bar chart dạng cột đứng:

1. Top 10 sản phẩm NG nhiều nhất.
2. Top 10 sản phẩm bỏ shot nhiều nhất.

Không được để component chart phụ thuộc vào field database.

API trả:

{
  "period": {
    "from": "...",
    "to": "..."
  },
  "top_ng": [
    {
      "ma_san_pham": "...",
      "ten_san_pham": "...",
      "value": 10
    }
  ],
  "top_bo_shot": [
    {
      "ma_san_pham": "...",
      "ten_san_pham": "...",
      "value": 5
    }
  ],
  "updated_at": "..."
}

Yêu cầu:

- React.
- Đọc cấu trúc project hiện tại trước khi sửa.
- Tái sử dụng chart library đang có.
- Không tự cài package nếu chưa kiểm tra package.json.
- Bar chart cột đứng.
- X-axis = ma_san_pham.
- Y-axis = value.
- Tooltip:
  - mã sản phẩm
  - tên sản phẩm
  - value
- Nếu ten_san_pham rỗng, vẫn phải hiển thị bằng ma_san_pham.
- Hai chart cạnh nhau trên desktop.
- Responsive xuống hai hàng trên màn nhỏ.
- Có filter ngày.
- Rule ngày 08:00 -> 08:00 do backend xử lý; FE chỉ gửi date.
- Có button Làm mới.
- Auto refresh khoảng 10-15 giây.
- Khi refresh tự động không được làm nháy/loading toàn bộ chart khó chịu.
- Có initial loading, error, empty state.
- Cleanup interval khi unmount.
- Không hard-code mock data trong component chart.
- Tách service API riêng.
- Một reusable chart component dùng cho cả top_ng và top_bo_shot.
- Không sửa backend trong task FE này.

Nếu API chưa có:
- tạo mock service theo đúng contract;
- sau này chỉ thay implementation service bằng frappe.call/fetch;
- không sửa component chart.

Sau khi hoàn thành báo cáo:
1. File đã tạo/sửa.
2. Component structure.
3. Service layer.
4. Auto refresh hoạt động thế nào.
5. Vị trí thay mock bằng API thật.
```

---

# 21. Các điểm đã chốt

- [x] Xác định bảng NG.
- [x] Xác định bảng bỏ shot.
- [x] Xác định bảng đóng thùng.
- [x] Xác định `id_oi` là Phiên làm việc.
- [x] Xác định cần ghép `id_oi + product_code`.
- [x] Xác định không JOIN raw rồi SUM.
- [x] Xác định dashboard có thể realtime.
- [x] Không phụ thuộc phiên kết thúc.
- [x] Chốt cửa sổ ngày 08:00 -> 08:00.
- [x] Test phiên vắt qua 08:00.
- [x] Xác định timestamp của từng bảng.
- [x] Xác định cách cộng NG.
- [x] Xác định cách cộng đóng gói.
- [x] Xác định quantity và quantity_product của bỏ shot.

---

# 22. Điểm còn cần nghiệp vụ chốt

## Top bỏ shot dùng chỉ số nào?

### Phương án A

```text
SUM(quantity)
```

Ý nghĩa:

```text
Tổng số shot bị bỏ
```

### Phương án B

```text
SUM(quantity_product)
```

Ý nghĩa:

```text
Tổng số sản phẩm bị bỏ do bỏ shot
```

Hai giá trị khác nhau khi cavity > 1.

Ví dụ:

```text
15 shot
cavity = 4
=> 60 pcs bị bỏ
```

Không nên tự chọn thay nghiệp vụ.

---

# 23. Trình tự triển khai đề xuất

```text
1. Chốt chỉ số chart bỏ shot
       ↓
2. Chốt SQL Top 10 cuối cùng
       ↓
3. Test SQL trực tiếp trên pgAdmin
       ↓
4. Viết Frappe API
       ↓
5. Test JSON response
       ↓
6. Nối React service với API
       ↓
7. Auto refresh 10-15 giây
       ↓
8. Đối chiếu Dashboard với DB
       ↓
9. Nghiệm thu
```

---

# 24. Tóm tắt ngắn

Nguồn dữ liệu chính:

```text
mes_oi_ng_confirm
mes_oi_bo_shot
mes_oi_dong_thung
```

Khóa:

```text
id_oi + product_code
```

Thời gian:

```text
NG          -> create_date + create_time
Bỏ shot     -> date0 + time0
Đóng thùng  -> create_date + create_time
```

Ngày:

```text
08:00 hôm nay -> trước 08:00 hôm sau
```

Aggregate:

```text
NG          -> SUM(ng_qty)
Bỏ shot     -> SUM(quantity) / SUM(quantity_product)
Đóng gói    -> SUM(quantity)
```

Realtime:

```text
Có.
Không cần đợi phiên kết thúc.
```

Kiến trúc:

```text
PostgreSQL read-only
      ↓
aggregate từng bảng
      ↓
join id_oi + product_code
      ↓
group theo product_code
      ↓
Top 10
      ↓
Frappe API
      ↓
React Dashboard
      ↓
poll 10-15 giây
```
