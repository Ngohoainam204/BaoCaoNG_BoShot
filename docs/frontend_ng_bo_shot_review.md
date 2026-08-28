# Báo cáo đối chiếu Frontend Dashboard NG & Sản phẩm bỏ

## 1. Mục đích

Tài liệu này đối chiếu Frontend hiện tại của module `BaoCaoNG_BoShot` với yêu cầu nghiệp vụ được xác nhận ngày 27/08/2026 và đề xuất hướng triển khai tiếp theo.

Frontend đã được cập nhật theo thiết kế biểu đồ trong tài liệu. Backend chưa được thay đổi và cần đáp ứng contract tại mục 7 để biểu đồ có dữ liệu đầy đủ.

## 2. Yêu cầu nghiệp vụ mới đã ghi nhận

Theo nội dung trao đổi:

1. Tách thành hai biểu đồ:
   - Biểu đồ NG.
   - Biểu đồ sản phẩm bỏ do bỏ shot.
2. Mỗi biểu đồ phải thể hiện đồng thời:
   - Số lượng tuyệt đối, đơn vị `pcs`.
   - Tỷ lệ, đơn vị `%`.
3. Cột biểu diễn số lượng `pcs`.
4. Đường màu đỏ biểu diễn tỷ lệ.
5. Top 10 được sắp xếp theo tỷ lệ, không sắp xếp theo số lượng `pcs`.
6. NG rate được mô tả là:

```text
NG rate = số lượng NG / tổng sản xuất của mã sản phẩm
```

7. Dashboard cập nhật gần realtime.
8. Dữ liệu được tính trong 24 giờ.
9. Bộ lọc Frontend cần hỗ trợ:
   - Ngày.
   - Tuần.
   - Tháng.
   - Năm.
   - Khoảng ngày tùy chọn.
10. Tạm thời không có bộ lọc dây chuyền.

## 3. Kết luận đối chiếu FE hiện tại

Frontend hiện tại đã được cập nhật theo yêu cầu biểu đồ mới. Việc hiển thị dữ liệu thực tế phụ thuộc Backend trả đủ `quantity`, `total_production` và `rate`.

### 3.1. Các phần đang đúng

- Đã tách thành hai biểu đồ riêng.
- Đã có biểu đồ NG và biểu đồ sản phẩm bỏ.
- Đã dùng chung một component biểu đồ.
- Đã có các bộ lọc ngày, tuần, tháng, năm và khoảng ngày.
- Đã bỏ bộ lọc dây chuyền.
- Đã có auto refresh 15 giây.
- Refresh nền giữ dữ liệu cũ, không thay toàn bộ biểu đồ bằng skeleton.
- Có loading, error và empty state.
- Biểu đồ sản phẩm bỏ đang sử dụng đơn vị `pcs`.
- API service đã được tách khỏi component.

### 3.2. Trạng thái sau triển khai

#### Biểu đồ kết hợp cột và đường

Component hiện tạo hai dataset:

```js
datasets: [barQuantityDataset, lineRateDataset]
```

Cột biểu diễn `quantity`, đường đỏ biểu diễn `rate`.

#### Sắp xếp theo rate

Service hiện tại sắp xếp:

```js
.sort((a, b) => b.rate - a.rate)
```

Sau đó giới hạn 10 sản phẩm.

#### Contract dữ liệu FE đã mở rộng

Mỗi phần tử FE hiện nhận:

```json
{
  "ma_san_pham": "...",
  "ten_san_pham": "...",
  "quantity": 100,
  "total_production": 2400,
  "rate": 4.1667
}
```

Backend bắt buộc phải trả đủ các field này để hiển thị:

- Tổng sản xuất.
- Tỷ lệ NG.
- Tỷ lệ sản phẩm bỏ.

#### Tooltip đã thể hiện nghiệp vụ

Tooltip hiện hiển thị:

- Mã sản phẩm.
- Tên sản phẩm.
- Số lượng NG hoặc sản phẩm bỏ (`pcs`).
- Tổng sản xuất (`pcs`).
- Tỷ lệ (`%`).

#### Đã có hai trục Y

Biểu đồ sử dụng:

- Trục Y bên trái: số lượng `pcs`.
- Trục Y bên phải: tỷ lệ `%`.

## 4. Thiết kế biểu đồ đề xuất

Mỗi biểu đồ dùng dạng mixed chart:

```text
                 đường đỏ: rate (%)
                         ●────●
                   ●─────      ──●
       █           │
   █   █       █   │
   █   █   █   █   │
  SP1 SP2 SP3 SP4 SP5

  Cột       = số lượng pcs
  Đường đỏ  = rate %
  Thứ tự    = rate giảm dần
```

### Biểu đồ 1: Top 10 mã có NG rate cao nhất

- Cột: số lượng NG, `ng_qty`, đơn vị `pcs`.
- Đường đỏ: `ng_rate`, đơn vị `%`.
- Sắp xếp: `ng_rate DESC`.

### Biểu đồ 2: Top 10 mã có tỷ lệ sản phẩm bỏ cao nhất

- Cột: số sản phẩm bỏ, `discard_qty`, đơn vị `pcs`.
- Giá trị sản phẩm bỏ tương ứng nghiệp vụ `shot × cavity`.
- Đường đỏ: `discard_rate`, đơn vị `%`.
- Sắp xếp: `discard_rate DESC`.

## 5. Công thức cần thống nhất

### 5.1. NG rate

Theo yêu cầu đã trao đổi:

```text
ng_rate = ng_qty / total_production × 100
```

### 5.2. Tỷ lệ sản phẩm bỏ

Đề xuất tương ứng:

```text
discard_rate = discard_qty / total_production × 100
```

Trong đó:

```text
discard_qty = tổng quantity_product
```

hoặc giá trị tương đương:

```text
discard_qty = tổng (shot × cavity)
```

Ưu tiên dùng field sản phẩm bỏ đã được Backend xác nhận, tránh để Frontend tự nhân `shot × cavity`.

### 5.3. Trường hợp tổng sản xuất bằng 0

Backend phải tránh chia cho 0:

```text
total_production <= 0 => rate = 0 hoặc loại khỏi bảng xếp hạng
```

Đề xuất loại record không có mẫu số hợp lệ khỏi Top 10 và vẫn cho phép Backend báo rõ lý do khi kiểm tra dữ liệu.

### 5.4. Khi xem tuần, tháng, năm hoặc khoảng ngày

Không được lấy trung bình cộng các rate theo ngày.

Cách đúng:

```text
rate toàn kỳ = SUM(số lượng lỗi toàn kỳ) / SUM(tổng sản xuất toàn kỳ) × 100
```

Ví dụ:

```text
Ngày 1: 10 NG / 100 sản phẩm
Ngày 2: 1 NG / 1.000 sản phẩm

Rate toàn kỳ = 11 / 1.100 × 100 = 1%
```

Không tính:

```text
(10% + 0,1%) / 2
```

## 6. Điểm cần Backend/nghiệp vụ xác nhận trước khi nối API

### 6.1. `total_production` chính xác là gì?

Báo cáo dữ liệu gốc hiện có số lượng đóng gói từ `mes_oi_dong_thung.quantity`. Cần xác nhận mẫu số của rate là:

1. Tổng số lượng đóng gói; hoặc
2. Tổng sản lượng máy đã sản xuất; hoặc
3. Tổng sản lượng gồm hàng tốt + NG + sản phẩm bỏ; hoặc
4. Một field sản lượng khác trong MES.

Đây là quyết định quan trọng nhất. Frontend không được tự suy luận mẫu số.

### 6.2. “Trong 24h” có nghĩa nào?

Cần xác nhận một trong hai cách:

#### Phương án A — ngày sản xuất cố định

```text
08:00 ngày được chọn -> trước 08:00 ngày hôm sau
```

Đây là rule đã được ghi nhận trong báo cáo nghiên cứu dữ liệu.

#### Phương án B — 24 giờ trượt realtime

```text
thời điểm hiện tại - 24 giờ -> thời điểm hiện tại
```

Hai cách này cho kết quả khác nhau. Với bộ lọc ngày/tuần/tháng/năm, đề xuất dùng **Phương án A**. Nếu cần “24 giờ gần nhất” thì nên tạo thêm một lựa chọn riêng trong bộ lọc.

### 6.3. Top 10 sản phẩm bỏ sắp xếp theo rate nào?

Đề xuất:

```text
discard_rate = quantity_product / total_production × 100
```

Cần người phụ trách nghiệp vụ xác nhận công thức này.

### 6.4. Có cần ngưỡng sản lượng tối thiểu không?

Nếu không có ngưỡng, một mã chỉ sản xuất 1 sản phẩm và có 1 NG sẽ đạt rate 100%, đứng trên một mã có 500 NG trong 100.000 sản phẩm.

Cần cân nhắc cấu hình tối thiểu, ví dụ:

```text
Chỉ xếp hạng mã có total_production >= N pcs
```

Nếu không có yêu cầu này, FE sẽ hiển thị đúng thứ tự rate do Backend trả về.

## 7. API contract đề xuất

### Request

```json
{
  "from_date": "2026-08-27",
  "to_date": "2026-08-27"
}
```

Frontend chỉ gửi ngày. Backend xử lý timestamp 08:00 và toàn bộ công thức nghiệp vụ.

### Response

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
      "rate": 1.1667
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

### Ý nghĩa field

| Field | Ý nghĩa |
|---|---|
| `quantity` | Số lượng tuyệt đối để vẽ cột, đơn vị pcs |
| `total_production` | Mẫu số đã được Backend xác định |
| `rate` | Tỷ lệ phần trăm, ví dụ `1.875` nghĩa là `1,875%` |

Không nên để Frontend nhận rate dạng chuỗi như `"1.875%"`. API nên trả số để Chart.js xử lý chính xác.

## 8. Thay đổi FE cần thực hiện sau khi chốt nghiệp vụ

### 8.1. Service layer

Thay model hiện tại:

```js
{
  ma_san_pham,
  ten_san_pham,
  value
}
```

bằng:

```js
{
  ma_san_pham,
  ten_san_pham,
  quantity,
  total_production,
  rate
}
```

Chuẩn hóa dữ liệu số, loại record không hợp lệ, sort theo `rate DESC`, sau đó lấy 10 record đầu.

Backend vẫn nên trả sẵn đúng Top 10. Việc sort ở FE chỉ là lớp bảo vệ contract, không thay thế nghiệp vụ Backend.

### 8.2. Chart component

Đăng ký thêm Chart.js:

```js
LineElement
PointElement
```

Tạo hai dataset:

```js
datasets: [
  {
    type: "bar",
    label: "Số lượng NG",
    data: items.map(item => item.quantity),
    yAxisID: "yQuantity"
  },
  {
    type: "line",
    label: "NG rate",
    data: items.map(item => item.rate),
    borderColor: "#dc2626",
    backgroundColor: "#dc2626",
    yAxisID: "yRate"
  }
]
```

### 8.3. Hai trục Y

```js
scales: {
  yQuantity: {
    position: "left",
    beginAtZero: true,
    title: { display: true, text: "pcs" }
  },
  yRate: {
    position: "right",
    beginAtZero: true,
    title: { display: true, text: "%" },
    grid: { drawOnChartArea: false }
  }
}
```

Không nên cố định trục rate tối đa 100 nếu nghiệp vụ có khả năng dữ liệu bất thường lớn hơn 100%. Có thể cảnh báo dữ liệu thay vì che mất giá trị.

### 8.4. Tooltip

Tooltip đề xuất:

```text
Mã: RC4-3054-000
Tên: ...
Số lượng NG: 28 pcs
Tổng sản xuất: 2.400 pcs
NG rate: 1,17%
```

Biểu đồ sản phẩm bỏ dùng nội dung tương ứng.

### 8.5. Auto refresh

Giữ cơ chế hiện tại:

- Poll API mỗi 15 giây.
- Không xóa dữ liệu cũ trong lúc refresh.
- Không hiện skeleton cho refresh nền.
- Nếu refresh lỗi, giữ dữ liệu gần nhất và hiển thị cảnh báo.
- Cleanup interval và abort request khi unmount.

## 9. Tiêu chí nghiệm thu FE

- [ ] Có đúng hai biểu đồ riêng biệt.
- [ ] Mỗi biểu đồ có cột số lượng `pcs`.
- [ ] Mỗi biểu đồ có đường rate màu đỏ.
- [ ] Có hai trục Y độc lập: `pcs` và `%`.
- [ ] Thứ tự sản phẩm giảm dần theo rate.
- [ ] Cột không quyết định thứ tự Top 10.
- [ ] Tooltip hiển thị mã, tên, số lượng, tổng sản xuất và rate.
- [ ] Sản phẩm thiếu tên vẫn hiển thị bằng mã.
- [ ] Bộ lọc ngày/tuần/tháng/năm/khoảng ngày gửi đúng `from_date`, `to_date`.
- [ ] Không có filter dây chuyền.
- [ ] Auto refresh 15 giây không làm nháy biểu đồ.
- [ ] Khi refresh lỗi vẫn giữ dữ liệu gần nhất.
- [ ] Responsive hoạt động trên desktop và mobile.
- [ ] Kết quả FE được đối chiếu với JSON API và dữ liệu nguồn.

## 10. Trình tự triển khai đề xuất

```text
1. Chốt định nghĩa total_production
          ↓
2. Chốt “24h” là ngày 08:00 hoặc 24 giờ trượt
          ↓
3. Chốt công thức discard_rate
          ↓
4. Backend trả quantity + total_production + rate
          ↓
5. Kiểm tra Top 10 đã sort theo rate
          ↓
6. FE đổi sang mixed bar + line chart
          ↓
7. Test ngày/tuần/tháng/năm/khoảng ngày
          ↓
8. Đối chiếu rate và pcs với dữ liệu nguồn
```

## 11. Kết luận

FE hiện tại đã tách hai biểu đồ, có bộ lọc thời gian, refresh nền, cột số lượng `pcs`, đường rate màu đỏ, hai trục Y và sắp xếp Top 10 theo rate.

Trước khi sửa biểu đồ, cần chốt chính xác:

1. Mẫu số `total_production`.
2. Ý nghĩa “tính trong 24h”.
3. Công thức rate của sản phẩm bỏ.
4. Có áp dụng ngưỡng sản lượng tối thiểu hay không.

Sau khi bốn điểm này được xác nhận và Backend trả đúng contract, FE có thể hiển thị dữ liệu thực tế mà không cần thay đổi cấu trúc chart.
