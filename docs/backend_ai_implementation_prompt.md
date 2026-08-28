# Prompt triển khai Backend Dashboard NG & Sản phẩm bỏ

Sao chép toàn bộ nội dung bên dưới để giao cho AI phụ trách Backend.

---

Bạn đang triển khai Backend Frappe cho riêng Dashboard **NG & sản phẩm bỏ**.

## 1. Giới hạn phạm vi bắt buộc

Chỉ thực hiện công việc phục vụ API của Dashboard này.

Không được:

- Sửa Frontend React, route, menu hoặc màn hình khác.
- Refactor code không liên quan.
- Thay đổi schema hay dữ liệu trong bảng nguồn MES.
- Chạy `INSERT`, `UPDATE`, `DELETE`, `ALTER`, `DROP` hoặc migration trên database nguồn.
- Thay đổi hành vi của API khác.
- Tự mở rộng biểu đồ, KPI hoặc chức năng ngoài tài liệu.
- Tự chọn công thức nghiệp vụ chưa được xác nhận.

Chỉ tạo hoặc sửa số file Backend tối thiểu dành riêng cho API Dashboard NG & sản phẩm bỏ. Trước khi sửa, liệt kê chính xác các file dự kiến thay đổi. Sau khi hoàn thành, báo cáo toàn bộ file thực tế đã thay đổi.

## 2. Tài liệu bắt buộc đọc trước khi code

```text
scope_app/react/src/BaoCaoNG_BoShot/docs/dashboard_ng_bo_shot_research.md
scope_app/react/src/BaoCaoNG_BoShot/docs/frontend_ng_bo_shot_review.md
```

Phải giữ nguyên các rule:

- Khóa nghiệp vụ: `id_oi + product_code`.
- Aggregate từng bảng riêng trước khi join.
- Không join raw nhiều bảng rồi mới `SUM`.
- Không phụ thuộc phiên đã kết thúc.
- Phân kỳ theo timestamp của từng record.
- Sản phẩm bỏ dùng `quantity_product`, tương đương `shot × cavity`, đơn vị `pcs`.
- Top 10 xếp theo `rate`, không xếp theo số lượng `pcs`.

## 3. Mục tiêu API

Tạo một Frappe whitelisted method dành riêng cho Dashboard, ưu tiên:

```text
ql_cong_viec_htmp.api.dashboard.get_quality_dashboard
```

Frontend mặc định gọi:

```text
/api/method/ql_cong_viec_htmp.api.dashboard.get_quality_dashboard
```

Nếu cấu trúc Backend bắt buộc dùng method path khác, không tự đổi contract. Báo rõ path cuối cùng để FE cấu hình qua `VITE_QUALITY_DASHBOARD_API_URL`.

API chỉ đọc dữ liệu và trả:

1. Top 10 sản phẩm có tỷ lệ NG cao nhất.
2. Top 10 sản phẩm có tỷ lệ sản phẩm bỏ cao nhất.

## 4. Request contract

Frontend gửi JSON bằng `POST`:

```json
{
  "from_date": "2026-08-27",
  "to_date": "2026-08-27"
}
```

Yêu cầu:

- Nhận ngày định dạng `YYYY-MM-DD`.
- Validate ngày hợp lệ và `from_date <= to_date`.
- Parameterize SQL; không nối input vào SQL.
- Input sai phải trả lỗi rõ ràng, không lộ stack trace hay thông tin kết nối.
- Không nhận hoặc xử lý filter dây chuyền trong phiên bản này.

## 5. Cửa sổ thời gian

Mặc định áp dụng ngày sản xuất từ 08:00 đến trước 08:00 hôm sau.

Với:

```json
{ "from_date": "2026-08-27", "to_date": "2026-08-27" }
```

phải quy đổi thành:

```text
from_datetime = 2026-08-27 08:00:00
to_datetime   = 2026-08-28 08:00:00
```

Với:

```json
{ "from_date": "2026-08-01", "to_date": "2026-08-31" }
```

phải quy đổi thành:

```text
from_datetime = 2026-08-01 08:00:00
to_datetime   = 2026-09-01 08:00:00
```

Điều kiện luôn là:

```sql
event_time >= %(from_datetime)s
AND event_time < %(to_datetime)s
```

Không dùng `<= to_datetime`.

Nếu nghiệp vụ muốn “24 giờ trượt” thay vì 08:00–08:00, phải dừng và hỏi lại; không tự ý thay đổi.

## 6. Nguồn dữ liệu

### NG

```text
public.mes_oi_ng_confirm
```

Field: `id_oi`, `product_code`, `ng_qty`, `create_date`, `create_time`.

Timestamp:

```sql
create_date + create_time
```

Số lượng NG:

```sql
SUM(ng_qty)
```

### Sản phẩm bỏ do bỏ shot

```text
public.mes_oi_bo_shot
```

Field: `id_oi`, `product_code`, `quantity`, `quantity_product`, `cavity`, `date0`, `time0`.

Timestamp:

```sql
date0 + time0
```

Số sản phẩm bỏ:

```sql
SUM(quantity_product)
```

Đơn vị là `pcs`. Không dùng `SUM(quantity)` vì đó là số shot. Không yêu cầu FE tự nhân `shot × cavity`.

### Đóng gói / nguồn tên sản phẩm

```text
public.mes_oi_dong_thung
```

Field liên quan: `id_oi`, `product_code`, `product_name`, `quantity`, `create_date`, `create_time`.

Không dùng `DISTINCT quantity` và không DISTINCT theo `id_thung`. `product_name` có thể rỗng; không được loại sản phẩm khỏi Top 10 chỉ vì thiếu tên.

## 7. Aggregate và join

Aggregate từng bảng riêng theo:

```text
id_oi + product_code
```

Sau đó mới join các dataset đã aggregate:

```sql
ON a.id_oi = b.id_oi
AND a.product_code = b.product_code
```

Không join chỉ bằng `id_oi`. Không join raw NG, bỏ shot và đóng thùng rồi mới `SUM` vì sẽ nhân chéo record.

Không dùng `mes_oi_confirm.end_date/end_time` để loại phiên đang chạy. Dashboard phải lấy dữ liệu phát sinh trước khi phiên kết thúc.

## 8. Công thức rate

```text
ng_rate = ng_quantity / total_production × 100
discard_rate = discard_quantity / total_production × 100
discard_quantity = SUM(quantity_product)
```

Với tuần, tháng, năm hoặc khoảng ngày:

```text
rate toàn kỳ = SUM(quantity toàn kỳ) / SUM(total_production toàn kỳ) × 100
```

Không lấy trung bình cộng rate của từng ngày hoặc từng phiên. Không làm tròn quá sớm trong SQL.

Rate trả về là số, không phải chuỗi có `%`:

```json
{ "rate": 1.875 }
```

nghĩa là `1,875%`.

## 9. Phải xác nhận total_production trước khi code công thức rate

Kiểm tra project và dữ liệu để xác định `total_production` là:

1. Số lượng đóng gói từ `mes_oi_dong_thung.quantity`; hoặc
2. Tổng sản lượng máy; hoặc
3. Hàng tốt + NG + sản phẩm bỏ; hoặc
4. Một field sản lượng MES khác.

Không được tự suy đoán và không được âm thầm dùng số lượng đóng gói chỉ vì bảng này có trong báo cáo.

Nếu tài liệu/code chưa chốt được:

- Dừng trước khi triển khai rate.
- Báo dữ liệu đã kiểm tra.
- Nêu các lựa chọn và ảnh hưởng.
- Chờ người dùng xác nhận.

## 10. Dữ liệu đặc biệt

- Không chia cho 0.
- Loại khỏi bảng xếp hạng record có `total_production <= 0`.
- Không loại record chỉ vì `product_name` rỗng.
- Null quantity chuẩn hóa về 0.
- Không trả `NaN` hoặc `Infinity`.
- Một mã ở nhiều phiên: cộng toàn bộ tử số và mẫu số theo `product_code`, sau đó mới tính rate.

## 11. Chọn Top 10

Cho từng biểu đồ:

1. Aggregate toàn kỳ theo `product_code`.
2. Tính rate từ tổng tử số và tổng mẫu số.
3. Chỉ giữ record có mẫu số hợp lệ.
4. Sort `rate DESC`.
5. Nếu rate bằng nhau, sort `quantity DESC`.
6. Nếu vẫn bằng nhau, sort `product_code ASC`.
7. Lấy tối đa 10 record.

Không xếp `quantity` trước `rate`.

## 12. Response contract bắt buộc

Frappe có thể bọc nội dung trong `message`. Payload bên trong phải đúng dạng:

```json
{
  "period": {
    "from": "2026-08-27 08:00:00",
    "to": "2026-08-28 08:00:00"
  },
  "top_ng": [
    {
      "ma_san_pham": "RC4-3054-000",
      "ten_san_pham": "Tên sản phẩm",
      "quantity": 28,
      "total_production": 2400,
      "rate": 1.1666666667
    }
  ],
  "top_bo_shot": [
    {
      "ma_san_pham": "QC7-9802-000",
      "ten_san_pham": "Tên sản phẩm",
      "quantity": 60,
      "total_production": 3200,
      "rate": 1.875
    }
  ],
  "updated_at": "2026-08-27 15:42:00"
}
```

Giữ đúng các field:

```text
period.from
period.to
top_ng
top_bo_shot
ma_san_pham
ten_san_pham
quantity
total_production
rate
updated_at
```

Không trả `value` thay `quantity`. Không trả rate dạng chuỗi. `top_ng` và `top_bo_shot` luôn là array kể cả khi rỗng.

## 13. Database và bảo mật

- Tái sử dụng connection/helper PostgreSQL read-only hiện có.
- Không hard-code credential mới.
- Không log token, password, connection string hoặc toàn bộ dữ liệu sản xuất.
- Parameterize query.
- Quản lý connection theo convention project.
- Không đổi cấu hình dùng chung nếu không cần thiết.
- Tuân thủ xác thực/phân quyền hiện tại.

## 14. Kiểm thử bắt buộc

Kiểm thử riêng API này:

1. Một ngày tạo đúng cửa sổ 08:00–08:00.
2. Khoảng nhiều ngày tạo đúng cận trên.
3. Không lấy record tại đúng cận trên.
4. Phiên chưa kết thúc vẫn được tính.
5. Một `id_oi` có nhiều `product_code` không ghép sai.
6. Nhiều record không bị nhân chéo.
7. Thiếu `product_name` vẫn xuất hiện.
8. Sản phẩm bỏ dùng `quantity_product`.
9. Rate toàn kỳ dùng tổng tử số chia tổng mẫu số.
10. Mẫu số 0 không gây lỗi.
11. Sort theo rate giảm dần và tie-break đúng.
12. Response field/kiểu dữ liệu khớp FE.

Nếu được đọc DB thực tế, đối chiếu ít nhất một mã bằng SQL độc lập và báo:

```text
product_code
quantity
total_production
rate tính tay
rate API
```

Không sửa dữ liệu để test.

## 15. Báo cáo sau triển khai

Chỉ báo cáo:

1. Method path cuối cùng.
2. File đã tạo/sửa.
3. Định nghĩa và nguồn `total_production` đã xác nhận.
4. SQL hoặc mô tả query cuối cùng.
5. Cách xử lý 08:00–08:00.
6. Cách tính hai rate.
7. Kết quả test.
8. JSON response thực tế.
9. Điểm còn chờ nghiệp vụ.

Không thực hiện thêm thay đổi nào ngoài phạm vi Dashboard NG & sản phẩm bỏ.

---

## Điều kiện để FE hiện tại hiển thị đúng

FE sẽ:

- Vẽ cột từ `quantity`.
- Vẽ đường đỏ từ `rate`.
- Hiển thị `total_production` trong tooltip.
- Sort bảo vệ theo `rate DESC`, lấy tối đa 10 dòng.
- Loại item có `total_production <= 0`.

Backend phải trả đúng tên field và kiểu số theo contract trên.
