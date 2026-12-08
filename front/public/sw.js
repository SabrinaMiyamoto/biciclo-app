// Service worker mínimo para o Biciclo poder ser instalado como app (PWA).
// Não guarda nada em cache: sempre busca a versão mais nova no servidor,
// então não atrapalha o desenvolvimento. Sem internet, mostra um aviso simples.
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (e) => e.waitUntil(self.clients.claim()));
self.addEventListener('fetch', (e) => {
  if (e.request.mode !== 'navigate') return; // API, mapas e arquivos seguem o caminho normal
  e.respondWith(
    fetch(e.request).catch(
      () =>
        new Response(
          '<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>Biciclo</title>' +
            '<body style="font-family:sans-serif;padding:32px;color:#173f2c"><h1>Sem internet</h1>' +
            '<p>O Biciclo precisa de conexão para mostrar o mapa e seus pontos. Tente de novo quando estiver online.</p>',
          { headers: { 'Content-Type': 'text/html; charset=utf-8' } },
        ),
    ),
  );
});
