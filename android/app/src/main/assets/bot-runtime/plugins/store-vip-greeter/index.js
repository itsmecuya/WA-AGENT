export default function initPlugin(api) {
  api.onLoad(() => {
    api.log('INFO', 'VIP Sapaan Otomatis aktif.');
  });

  api.registerCommand('sapa', async (ctx) => {
    const nama = (ctx.argsText || '').trim() || ctx.senderName || 'Kak';
    const greeting = String(api.config?.greeting || 'Halo, ada yang bisa dibantu?');
    return `Halo ${nama}! ${greeting}`;
  });
}
