require('dotenv').config();
const mongoose = require('mongoose'), bcrypt = require('bcryptjs'); const { User, Product } = require('./models');
const img = s => `https://picsum.photos/seed/${encodeURIComponent(s)}/500/380`;
const P = (name, category, price, rating, stock, description, tags) => ({ name, category, price, rating, stock, description, tags, image: img(name) });
const products = [
  P('Redmi Note 13 (6GB/128GB)', 'Phones', 16999, 4.3, 40, '6.67" AMOLED display, 108MP camera, 5000mAh battery. Great budget all-rounder.', ['smartphone', 'budget', 'camera']),
  P('Realme Narzo 70 5G', 'Phones', 14999, 4.1, 35, '5G phone with 120Hz display, fast charging and smooth gaming.', ['smartphone', '5g', 'gaming', 'budget']),
  P('Samsung Galaxy M35 5G', 'Phones', 19499, 4.4, 25, 'Super AMOLED screen, 6000mAh battery, reliable performance under 20k.', ['smartphone', 'battery', 'samsung']),
  P('Poco X6 Pro 5G', 'Phones', 26999, 4.5, 20, 'Flagship-class processor for gaming with 120Hz AMOLED display.', ['smartphone', 'gaming', 'performance']),
  P('iPhone 15 (128GB)', 'Phones', 69999, 4.7, 12, 'Dynamic Island, 48MP camera, A16 Bionic chip.', ['smartphone', 'apple', 'premium', 'camera']),
  P('OnePlus 12R', 'Phones', 39999, 4.6, 18, 'Snapdragon 8 Gen 2, 100W charging, 6.78" 120Hz display.', ['smartphone', 'performance', 'fast charging']),
  P('Lenovo IdeaPad Slim 3 (i3, 8GB, 512GB)', 'Laptops', 34990, 4.2, 22, 'Lightweight everyday laptop, ideal for students and online classes.', ['laptop', 'students', 'budget', 'study']),
  P('HP 15s (Ryzen 5, 16GB, 512GB)', 'Laptops', 47990, 4.4, 15, 'Powerful for coding, assignments and multitasking. Suitable for students and engineering.', ['laptop', 'students', 'coding', 'engineering']),
  P('ASUS Vivobook 15 (i5, 16GB, 512GB)', 'Laptops', 52990, 4.4, 14, 'Slim design with a fast i5 processor. Great for students and professionals.', ['laptop', 'students', 'office']),
  P('MacBook Air M2 (8GB/256GB)', 'Laptops', 94990, 4.8, 8, 'Fanless Apple M2 chip, all-day battery, stunning display.', ['laptop', 'apple', 'premium', 'professional']),
  P('Acer Nitro V Gaming (i5, RTX 3050)', 'Laptops', 66990, 4.3, 10, 'Dedicated RTX graphics for gaming and video editing.', ['laptop', 'gaming', 'graphics']),
  P('boAt Rockerz 450 Headphones', 'Headphones', 1499, 4.1, 80, 'Wireless over-ear headphones with 15-hour playback.', ['headphones', 'bluetooth', 'budget']),
  P('Sony WH-CH520 Wireless', 'Headphones', 4490, 4.4, 30, 'Lightweight on-ear headphones, 50-hour battery life.', ['headphones', 'bluetooth', 'battery']),
  P('Sony WH-1000XM5', 'Headphones', 26990, 4.8, 9, 'Industry-leading noise cancellation and premium sound.', ['headphones', 'noise cancelling', 'premium']),
  P('boAt Airdopes 141 Earbuds', 'Headphones', 1299, 4.0, 100, 'True wireless earbuds with 42-hour total playback.', ['earbuds', 'bluetooth', 'budget']),
  P('OnePlus Buds Z2', 'Headphones', 4999, 4.3, 28, 'ANC earbuds with deep bass and IP55 water resistance.', ['earbuds', 'noise cancelling', 'bluetooth']),
  P('Noise ColorFit Pro 4', 'Watches', 2999, 4.1, 50, 'Smartwatch with Bluetooth calling, AMOLED display and health tracking.', ['smartwatch', 'fitness', 'budget']),
  P('Fastrack Reflex Vox 3', 'Watches', 1999, 3.9, 45, 'Fitness band-style smartwatch with SpO2 and heart-rate monitor.', ['smartwatch', 'fitness', 'budget']),
  P('Apple Watch SE (2nd Gen)', 'Watches', 29900, 4.7, 11, 'Fitness tracking, crash detection and seamless iPhone integration.', ['smartwatch', 'apple', 'premium']),
  P('Samsung 25W Fast Charger', 'Accessories', 1299, 4.3, 70, 'USB-C fast charger for Samsung and most Android phones.', ['charger', 'usb-c', 'fast charging']),
  P('Portronics 20000mAh Power Bank', 'Accessories', 1899, 4.2, 60, 'High-capacity power bank with dual output and fast charging.', ['power bank', 'battery', 'travel']),
  P('Logitech M331 Silent Mouse', 'Accessories', 999, 4.4, 55, 'Wireless mouse with silent clicks. Great for students and office work.', ['mouse', 'students', 'office']),
  P('Wildcraft 35L Laptop Backpack', 'Accessories', 1799, 4.3, 40, 'Water-resistant backpack with padded 15.6" laptop compartment. Ideal for students.', ['backpack', 'students', 'laptop bag', 'travel']),
  P('SanDisk 128GB Pen Drive', 'Accessories', 799, 4.5, 90, 'USB 3.0 flash drive with fast transfer speeds.', ['storage', 'pendrive', 'students']),
];
async function seedData(reset = false) {
  if (reset) await Product.deleteMany({});
  if (reset || (await Product.countDocuments()) === 0) await Product.insertMany(products);
  if (!(await User.findOne({ email: 'admin@shop.com' })))
    await User.create({ name: 'Admin', email: 'admin@shop.com', password: await bcrypt.hash('admin123', 10), role: 'admin' });
  return products.length;
}
module.exports = { seedData };
if (require.main === module) (async () => {
  await mongoose.connect(process.env.MONGO_URI || 'mongodb://127.0.0.1:27017/ecom_ai');
  console.log(`Seeded ${await seedData(true)} products. Admin login: admin@shop.com / admin123`);
  process.exit(0);
})().catch(e => { console.error('Seed failed:', e.message); process.exit(1); });
