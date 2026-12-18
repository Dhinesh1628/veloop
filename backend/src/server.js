import app from './app.js';
import { connectDB } from './config/db.js';

if (!process.env.JWT_SECRET) {
  console.error('JWT_SECRET is not set. Copy .env.example to .env first.');
  process.exit(1);
}

const port = process.env.PORT || 5000;

await connectDB();
app.listen(port, () => console.log(`API running on http://localhost:${port}`));
