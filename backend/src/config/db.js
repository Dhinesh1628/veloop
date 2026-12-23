import { setServers } from 'node:dns';
import mongoose from 'mongoose';

export async function connectDB(uri = process.env.MONGO_URI) {
  if (!uri) throw new Error('MONGO_URI is not set. Copy .env.example to .env first.');
  // some Windows setups give Node a DNS server that refuses the lookup mongodb+srv needs
  if (process.env.DNS_SERVERS) setServers(process.env.DNS_SERVERS.split(',').map((server) => server.trim()));
  await mongoose.connect(uri);
  console.log('MongoDB connected');
}
