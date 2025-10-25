
// Kết nối đến database 'shopbig' mà chúng ta sẽ làm việc
db = db.getSiblingDB('shopbig');

// Xóa collection cũ để mỗi lần chạy là một lần thử nghiệm mới, sạch sẽ.
// Điều này đảm bảo kết quả không bị ảnh hưởng bởi dữ liệu cũ.
db.orders.drop();
print("Đã xóa collection 'orders' cũ.");

// Bật tính năng sharding cho database 'shopbig'.
// Đây là lệnh bắt buộc trước khi có thể shard một collection bất kỳ.
sh.enableSharding("shopbig");
print("Đã bật sharding cho database 'shopbig'.");


// === ĐỊNH NGHĨA CÁC ZONE VÀ GÁN SHARD VÀO ZONE ===
// Bước 1: Tạo các zone ảo. Giả sử shard1-rs ở châu Âu, shard2-rs ở Mỹ.
sh.addShardToZone("shard1-rs", "EUZone");
sh.addShardToZone("shard2-rs", "USZone");
print("Đã định nghĩa các zone 'EUZone' và 'USZone'.");

// Bước 2: Tạo quy tắc ánh xạ. Dữ liệu nào sẽ vào zone nào?
// Dữ liệu có region = 'EU' sẽ được lưu trên shard thuộc 'EUZone'.
sh.updateZoneKeyRange("shopbig.orders", "region", "EU", "EU", "EUZone");
// Dữ liệu có region = 'US' sẽ được lưu trên shard thuộc 'USZone'.
sh.updateZoneKeyRange("shopbig.orders", "region", "US", "US", "USZone");
print("Đã tạo quy tắc ánh xạ dữ liệu vào các zone.");

// === QUYẾT ĐỊNH VỀ SHARD KEY ===
// Chúng ta chọn trường 'region' làm Shard Key.
// MongoDB sẽ sử dụng các quy tắc zone chúng ta vừa định nghĩa để đặt dữ liệu.
sh.shardCollection("shopbig.orders", { region: 1 });
print("Đã shard collection 'orders' với ZONE key trên 'region'.");


// ===================================================================
// PHẦN 2: THỰC HIỆN THÍ NGHIỆM ĐO LƯỜNG HIỆU NĂNG
// ===================================================================

const numRecords = 100000;
const orders = [];

// Tạo ra 100,000 bản ghi đơn hàng giả lập
for (let i = 0; i < numRecords; i++) {
    orders.push({
        customer_id: Math.floor(Math.random() * 50000), // Giá trị ngẫu nhiên
        product_id: Math.floor(Math.random() * 10000),
        quantity: Math.floor(Math.random() * 5) + 1,
        order_date: new Date(Date.now() - Math.floor(Math.random() * 30 * 24 * 60 * 60 * 1000)),
        region: ["EU", "US", "APAC"][Math.floor(Math.random() * 3)]
    });
}

// --- ĐO THỜI GIAN GHI DỮ LIỆU (WRITE PERFORMANCE) ---
print(`\n--- BẮT ĐẦU ĐO LƯỜNG HIỆU NĂNG GHI DỮ LIỆU ---`);
const insertStartTime = new Date();
db.orders.insertMany(orders);
const insertEndTime = new Date();
const insertDuration = (insertEndTime - insertStartTime) / 1000;
print(`Hoàn thành chèn ${numRecords} bản ghi trong: ${insertDuration.toFixed(2)} giây.`);

// --- ĐO THỜI GIAN TRUY VẤN DỮ LIỆU (READ PERFORMANCE) ---
// Chúng ta thực hiện một truy vấn khoảng trên 'order_date'.
// Đây là một truy vấn mà KHÔNG sử dụng Shard Key, để xem hiệu quả của nó.
const sevenDaysAgo = new Date();
sevenDaysAgo.setDate(sevenDaysAgo.getDate() - 7);
const query = { order_date: { $gte: sevenDaysAgo } };

print("\n--- BẮT ĐẦU ĐO LƯỜNG HIỆU NĂNG TRUY VẤN DỮ LIỆU ---");
const queryStartTime = new Date();
const results = db.orders.find(query).toArray();
const queryEndTime = new Date();
const queryDuration = (queryEndTime - queryStartTime) / 1000;
print(`⏱️ Truy vấn tìm thấy ${results.length} bản ghi và hoàn thành trong: ${queryDuration.toFixed(2)} giây.`);


// ===================================================================
// PHẦN 3: KIỂM TRA PHÂN BỐ DỮ LIỆU
// ===================================================================

print("\n--- KIỂM TRA PHÂN BỐ DỮ LIỆU TRÊN CÁC SHARD ---");
// Lệnh này cho chúng ta thấy chính xác có bao nhiêu dữ liệu trên mỗi shard.
// Với Hash Sharding, chúng ta kỳ vọng sự phân bổ sẽ rất đồng đều.
db.orders.getShardDistribution();