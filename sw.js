
/* =====================================================
   SISTEMA DE CONSULTA DE ESTRUTURAS - SPILTAG
   SERVICE WORKER
   VERSÃO 1.0.0
===================================================== */

'use strict';


/* =====================================================
   INSTALAÇÃO
===================================================== */

self.addEventListener('install', function(event) {

  event.waitUntil(
    self.skipWaiting()
  );

});


/* =====================================================
   ATIVAÇÃO
===================================================== */

self.addEventListener('activate', function(event) {

  event.waitUntil(
    self.clients.claim()
  );

});


/* =====================================================
   REQUISIÇÕES
   SEM ARMAZENAMENTO DE DADOS
===================================================== */

self.addEventListener('fetch', function(event) {

  const requisicao = event.request;

  if (requisicao.method !== 'GET') {
    return;
  }

  const url = new URL(requisicao.url);

  if (url.origin !== self.location.origin) {
    return;
  }

  event.respondWith(

    fetch(requisicao, {
      cache: 'no-store'
    }).catch(function() {

      if (requisicao.mode === 'navigate') {

        return new Response(

          '<!DOCTYPE html>' +
          '<html lang="pt-BR">' +
          '<head>' +
          '<meta charset="UTF-8">' +
          '<meta name="viewport" content="width=device-width, initial-scale=1">' +
          '<title>Consulta de Estruturas - Spiltag</title>' +
          '</head>' +
          '<body style="margin:0;padding:30px;background:#f4f6f9;font-family:Arial;text-align:center;color:#173451;">' +
          '<h1>SPILTAG</h1>' +
          '<h2>Sem conexão</h2>' +
          '<p>Verifique sua conexão com a internet para utilizar o sistema.</p>' +
          '<button onclick="location.reload()" style="background:#173451;color:white;border:0;border-radius:10px;padding:16px 24px;font-size:16px;">TENTAR NOVAMENTE</button>' +
          '</body>' +
          '</html>',

          {
            status: 503,
            headers: {
              'Content-Type': 'text/html; charset=UTF-8',
              'Cache-Control': 'no-store'
            }
          }

        );

      }

      return Response.error();

    })

  );

});
