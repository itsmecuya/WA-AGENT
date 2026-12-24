export default function initPlugin(api) {
  const cfg = api.getConfig();

  // Command WhatsApp: #templateping
  api.registerCommand('templateping', async ({ senderName, argsText, isOwner }) => {
    const base = String(
      cfg.replyMessage || 'Plugin template aktif dan berjalan aman di sandbox CUYARA!'
    );
    const state = api.storage.readJson('stats.json', { hits: 0 });
    api.storage.writeJson('stats.json', { hits: state.hits + 1 });
    api.log('INFO', `templateping dipanggil oleh ${senderName || 'Operator'} (hits=${state.hits + 1})`);
    return `${base} (Halo ${senderName || 'Operator'}${isOwner ? ' [OWNER]' : ''}${argsText ? `, args: ${argsText}` : ''})`;
  });

  // Listener event opsional: message:incoming / story_detected
  const unsub = api.onEvent('message:incoming', async (ctx) => {
    if (ctx.text && String(ctx.text).toLowerCase() === 'pingtemplate') {
      api.log('INFO', `Menerima pingtemplate dari ${ctx.senderName || 'Kontak'}`);
    }
  });

  // Dipanggil otomatis saat plugin di-disable, di-reload, atau dihapus
  api.onDispose(() => {
    unsub();
  });
}
