import { MongoClient } from "mongodb";


const SINGLE_MONGO_URL = "mongodb://localhost:27016";
const SHARDING_MONGO_URL = "mongodb://localhost:27017"; // kết nối với mongos
const DB_NAME = 'shopbig';

async function insertOrders(db, count) {
  // Lấy reference đến collection 'orders'
  const ordersCollection = db.collection('orders');

  // // Xóa dữ liệu cũ
  // const collections = await db.listCollections({ name: 'orders' }).toArray();
  // if (collections.length > 0) {
  //   await ordersCollection.deleteMany({});
  //   console.log("Đã xóa collection 'orders' cũ.\n");
  // } else {
  //   console.log("Collection 'orders' chưa tồn tại, bỏ qua bước xóa. \n");
  // }

  const orders = [];
  for (let i = 0; i < count; i++) {
    orders.push({
      customer_id: Math.floor(Math.random() * 100000000),
      product_id: Math.floor(Math.random() * 10000),
      quantity: Math.floor(Math.random() * 5) + 1,
      order_date: new Date(Date.now() - Math.floor(Math.random() * 30 * 24 * 60 * 60 * 1000)),
      region: ["EU", "US", "APAC"][Math.floor(Math.random() * 3)]
    });
  }

  console.log(`Bắt đầu chèn ${count} đơn hàng...`);
  const startTime = new Date();

  // Sử dụng 'await' để chờ cho lệnh insertMany hoàn thành rồi mới chạy tiếp
  await ordersCollection.insertMany(orders);

  const endTime = new Date();
  const duration = (endTime - startTime) / 1000;
  console.log(`Hoàn thành chèn dữ liệu trong: ${duration} giây.`);
  return duration;
}

// --- HÀM TRUY VẤN DỮ LIỆU (Bản bản Node.js) ---
async function runRangeQuery(db) {
  const ordersCollection = db.collection('orders');

  const sevenDaysAgo = new Date();
  sevenDaysAgo.setDate(sevenDaysAgo.getDate() - 7);
  const query = { order_date: { $gte: sevenDaysAgo } };

  console.log("Bắt đầu truy vấn các đơn hàng trong 7 ngày qua...");
  const startTime = new Date();

  // Tương tự, dùng 'await' để chờ truy vấn hoàn thành
  // const results = await ordersCollection.find({customer_id: {$gt: 5000}}).toArray();
  const results = await ordersCollection.find(query).toArray();

  const endTime = new Date();
  const duration = (endTime - startTime) / 1000;
  console.log(`Truy vấn tìm thấy ${results.length} đơn hàng và hoàn thành trong: ${duration} giây.`);
  return duration;
}

// --- HÀM KIỂM TRA PHÂN BỐ DỮ LIỆU ---
// Hàm này sẽ chạy một lệnh admin trên database
async function checkShardDistribution(db) {
  try {
    // Lệnh này cần được chạy trên database 'admin'
    const adminDb = db.admin();
    const result = await adminDb.command({ shardDistribution: "shopbig.orders" });
    console.log("--- Phân bổ dữ liệu trên các shard ---");
    console.log(result);
  } catch (e) {
    console.log("Collection chưa được shard hoặc đây không phải là instance mongos.");
  }
}

// --- CHƯƠNG TRÌNH CHÍNH ---
// Chúng ta dùng một hàm 'main' async để có thể dùng 'await' bên trong nó
async function main() {
  // Tạo một client để kết nối đến MongoDB
  const client = new MongoClient('mongodb://localhost:27017');

  const numRuns = 5;
  const numRecords = 10000;
  let totalInsertTime = 0;
  let totalQueryTime = 0;

  console.log(`\n========================================`);
  console.log(`= BẮT ĐẦU THÍ NGHIỆM ${numRuns} LẦN CHẠY =`);
  console.log(`= Kết nối đến: ${'mongodb://localhost:27017'} =`);
  console.log(`========================================`);

  try {
    // Kết nối đến server
    await client.connect();
    console.log("Đã kết nối thành công đến MongoDB Server!");

    // Lấy reference đến database
    const database = client.db(DB_NAME);

    // Vòng lặp chạy thử nghiệm
    for (let i = 1; i <= numRuns; i++) {
      console.log(`\n--- LẦN CHẠY THỨ ${i}/${numRuns} ---`);
      totalInsertTime += await insertOrders(database, numRecords);
      totalQueryTime += await runRangeQuery(database);
          await checkShardDistribution()
    }

    // In kết quả cuối cùng
    console.log(`\n========================================`);
    console.log(`= KẾT QUẢ CUỐI CÙNG (TRUNG BÌNH ${numRuns} LẦN) =`);
    console.log(`========================================`);
    console.log(`Thời gian chèn trung bình: ${(totalInsertTime / numRuns).toFixed(2)} giây`);
    console.log(`Thời gian truy vấn trung bình: ${(totalQueryTime / numRuns).toFixed(2)} giây`);

  } catch (e) {
    console.error("Đã xảy ra lỗi trong quá trình chạy thử nghiệm:", e);
  } finally {
    // Đảm bảo rằng kết nối sẽ được đóng dù có lỗi hay không
    await client.close();
    console.log("Đã đóng kết nối đến MongoDB.");
  }
}

// Gọi hàm main để bắt đầu chương trình
main();
