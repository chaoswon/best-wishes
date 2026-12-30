import { defineConfig } from 'vite';

const proxy = { '/api/gifts': 'http://127.0.0.1:18641' };
export default defineConfig({ server: { proxy }, preview: { proxy } });
