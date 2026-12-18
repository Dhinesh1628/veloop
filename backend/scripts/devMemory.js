// Runs the API with a temporary in-memory MongoDB, so you can try it without installing MongoDB.
//   npm run dev:memory            -> giveaway active
//   npm run dev:memory -- --ended -> giveaway ended, VE10025 has won the Apple Watch
// Data is lost when you stop it. For real use, set MONGO_URI in .env and use npm run dev.
import mongoose from 'mongoose';
import { MongoMemoryReplSet } from 'mongodb-memory-server';
import { fileURLToPath } from 'node:url';

// reuse the MongoDB binary already downloaded into backend/node_modules/.cache
const downloadDir = fileURLToPath(new URL('../node_modules/.cache/mongodb-memory-server', import.meta.url));

process.env.JWT_SECRET ||= 'dev-only-secret';
process.env.CLIENT_URL ||= 'http://localhost:5173,http://localhost:5174,http://localhost:5175,http://localhost:5180,http://localhost:5181';

const mongo = await MongoMemoryReplSet.create({ replSet: { count: 1 }, binary: { downloadDir } });
await mongoose.connect(mongo.getUri());

const { seed } = await import('./seed.js');
const { default: app } = await import('../src/app.js');

console.log('Seeded', await seed({ ended: process.argv.includes('--ended') }));

const port = process.env.PORT || 5000;
app.listen(port, () => console.log(`API running on http://localhost:${port} (in-memory database)`));
