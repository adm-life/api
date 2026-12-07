// Preload de teste: define env vars dummy para o provider do mongoose
// importar sem conectar (connectDB só é chamado pelo server.ts).
process.env.MONGO_USER ??= 'test';
process.env.MONGO_PASSWORD ??= 'test';
process.env.MONGO_URL ??= 'test.example';
process.env.MONGO_ENVIRONMENT ??= 'test';
process.env.SK_STRIPE ??= 'sk_test_dummy_key_for_imports_only';
