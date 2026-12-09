
/* =====================================================
   SISTEMA DE CONSULTA DE ESTRUTURAS - SPILTAG
   VERSÃO 1.0.0
===================================================== */

'use strict';

const CONFIG = Object.freeze({

  API_URL:
    'https://script.google.com/macros/s/AKfycbw9VIe4SfHVRJiVXjCqNKNTyEzLnE8jjEg2C99MrD5ncTMQuuS7PmmakSJ5QkFD9aKQ/exec',

  TIMEOUT_CONSULTA: 30000,

  VERSAO: '1.0.0'

});


/* =====================================================
   CONTROLE DO SISTEMA
===================================================== */

let consultando = false;
let leitorQR = null;
let cameraAtiva = false;
let iniciandoCamera = false;
let leituraBloqueada = false;
let cancelarAbertura = false;

let elementos = {};


/* =====================================================
   INICIALIZAÇÃO
===================================================== */

document.addEventListener('DOMContentLoaded', iniciarSistema);


function iniciarSistema() {

  elementos = {

    telaInicial:
      document.getElementById('telaInicial'),

    telaCamera:
      document.getElementById('telaCamera'),

    telaCarregamento:
      document.getElementById('telaCarregamento'),

    telaResultado:
      document.getElementById('telaResultado'),

    formConsulta:
      document.getElementById('formConsulta'),

    codigoProduto:
      document.getElementById('codigoProduto'),

    btnConsultar:
      document.getElementById('btnConsultar'),

    btnLerQR:
      document.getElementById('btnLerQR'),

    btnCancelarCamera:
      document.getElementById('btnCancelarCamera'),

    btnNovaConsulta:
      document.getElementById('btnNovaConsulta'),

    resultadoCodigo:
      document.getElementById('resultadoCodigo'),

    resultadoDescricao:
      document.getElementById('resultadoDescricao'),

    resultadoPeso:
      document.getElementById('resultadoPeso'),

    quantidadeComponentes:
      document.getElementById('quantidadeComponentes'),

    listaComponentes:
      document.getElementById('listaComponentes'),

    cartaoTotal:
      document.getElementById('cartaoTotal'),

    totalPercentual:
      document.getElementById('totalPercentual'),

    avisosEstrutura:
      document.getElementById('avisosEstrutura'),

    mensagemSistema:
      document.getElementById('mensagemSistema'),

    mensagemTitulo:
      document.getElementById('mensagemTitulo'),

    mensagemTexto:
      document.getElementById('mensagemTexto'),

    btnFecharMensagem:
      document.getElementById('btnFecharMensagem')

  };


  configurarEventos();

  limparResultados();

  mostrarTela('inicial');

  registrarServiceWorker();

}


/* =====================================================
   EVENTOS
===================================================== */

function configurarEventos() {

  elementos.formConsulta.noValidate = true;

  elementos.formConsulta.addEventListener(
    'submit',
    function(evento) {

      evento.preventDefault();

      consultarProduto(
        elementos.codigoProduto.value
      );

    }
  );


  elementos.codigoProduto.addEventListener(
    'input',
    function() {

      this.value = this.value.toUpperCase();

    }
  );


  elementos.btnLerQR.addEventListener(
    'click',
    abrirCamera
  );


  elementos.btnCancelarCamera.addEventListener(
    'click',
    cancelarCamera
  );


  elementos.btnNovaConsulta.addEventListener(
    'click',
    novaConsulta
  );


  elementos.btnFecharMensagem.addEventListener(
    'click',
    fecharMensagem
  );


  document.addEventListener(
    'visibilitychange',
    function() {

      if (
        document.hidden &&
        (cameraAtiva || iniciandoCamera)
      ) {
        cancelarCamera();
      }

    }
  );


  window.addEventListener(
    'pagehide',
    function() {

      cancelarAbertura = true;
      leituraBloqueada = true;

      pararCamera();

    }
  );

}


/* =====================================================
   CONTROLE DAS TELAS
===================================================== */

function mostrarTela(tela) {

  elementos.telaInicial.hidden = true;
  elementos.telaCamera.hidden = true;
  elementos.telaCarregamento.hidden = true;
  elementos.telaResultado.hidden = true;


  switch (tela) {

    case 'inicial':

      elementos.telaInicial.hidden = false;
      break;


    case 'camera':

      elementos.telaCamera.hidden = false;
      break;


    case 'carregamento':

      elementos.telaCarregamento.hidden = false;
      break;


    case 'resultado':

      elementos.telaResultado.hidden = false;
      break;

  }


  window.scrollTo(0, 0);

}


/* =====================================================
   NORMALIZAÇÃO DO CÓDIGO
===================================================== */

function normalizarCodigo(valor) {

  return String(valor || '')
    .trim()
    .toUpperCase();

}


function validarCodigo(codigo) {

  return /^[A-Z0-9]+$/.test(codigo);

}


/* =====================================================
   EXTRAÇÃO DO CÓDIGO DO QR CODE
===================================================== */

function extrairCodigoQR(conteudo) {

  const texto = String(conteudo || '').trim();

  if (!texto) {
    return null;
  }

  /*
    Exemplos aceitos:

    0100015|14483901001|000125

    0100015}14483901001}000125

    00521000001PI}|14483901001}|000125

    ABC123;14483901001;000125

    ABC123
  */

  const resultado = texto.match(/^[A-Za-z0-9]+/);

  if (!resultado) {
    return null;
  }

  const codigo = normalizarCodigo(resultado[0]);

  return validarCodigo(codigo)
    ? codigo
    : null;

}


/* =====================================================
   CONSULTA AO BACKEND
===================================================== */

async function consultarProduto(codigoRecebido) {

  if (consultando) {
    return;
  }


  const codigo = normalizarCodigo(codigoRecebido);


  if (!codigo) {

    mostrarMensagem(
      'Atenção',
      'Informe o código do produto.'
    );

    return;

  }


  if (!validarCodigo(codigo)) {

    mostrarMensagem(
      'Código inválido',
      'Informe o código completo utilizando somente letras e números.'
    );

    return;

  }


  elementos.codigoProduto.value = codigo;


  if (navigator.onLine === false) {

    mostrarMensagem(
      'Sem conexão',
      'Verifique sua conexão com a internet.'
    );

    return;

  }


  consultando = true;

  bloquearBotoes(true);

  limparResultados();

  mostrarTela('carregamento');


  const controlador = new AbortController();

  const temporizador = setTimeout(
    function() {
      controlador.abort();
    },
    CONFIG.TIMEOUT_CONSULTA
  );


  try {

    const url = new URL(CONFIG.API_URL);

    url.searchParams.set(
      'acao',
      'consultar'
    );

    url.searchParams.set(
      'codigo',
      codigo
    );

    url.searchParams.set(
      '_',
      Date.now().toString()
    );


    const resposta = await fetch(
      url.toString(),
      {
        method: 'GET',
        cache: 'no-store',
        credentials: 'omit',
        redirect: 'follow',
        signal: controlador.signal
      }
    );


    if (!resposta.ok) {

      throw new Error(
        'Falha na comunicação com o servidor.'
      );

    }


    const dados = await resposta.json();


    if (!dados || dados.sucesso !== true) {

      mostrarTela('inicial');

      mostrarMensagem(
        'Consulta não realizada',
        dados && dados.mensagem
          ? dados.mensagem
          : 'Não foi possível realizar a consulta.'
      );

      return;

    }


    if (
      !dados.produto ||
      !Array.isArray(dados.componentes)
    ) {

      throw new Error(
        'Resposta inválida do servidor.'
      );

    }


    apresentarResultado(dados);

    elementos.codigoProduto.value = '';

    mostrarTela('resultado');


  } catch (erro) {

    mostrarTela('inicial');


    if (erro.name === 'AbortError') {

      mostrarMensagem(
        'Tempo de consulta excedido',
        'A consulta demorou mais que o esperado. Tente novamente.'
      );

    } else if (navigator.onLine === false) {

      mostrarMensagem(
        'Sem conexão',
        'Verifique sua conexão com a internet.'
      );

    } else {

      mostrarMensagem(
        'Falha na consulta',
        'Não foi possível realizar a consulta. Tente novamente.'
      );

    }


  } finally {

    clearTimeout(temporizador);

    consultando = false;

    bloquearBotoes(false);

  }

}


/* =====================================================
   APRESENTAÇÃO DOS RESULTADOS
===================================================== */

function apresentarResultado(dados) {

  const produto = dados.produto;

  const componentes = dados.componentes;


  elementos.resultadoCodigo.textContent =
    produto.codigo || 'Não informado';


  elementos.resultadoDescricao.textContent =
    produto.descricao || 'Não informado';


  elementos.resultadoPeso.textContent =
    numeroValido(produto.pesoLiquidoGramas)
      ? formatarNumero(
          produto.pesoLiquidoGramas
        ) + ' g'
      : 'Não informado';


  const quantidade = componentes.length;


  elementos.quantidadeComponentes.textContent =
    quantidade === 1
      ? '1 item'
      : quantidade + ' itens';


  elementos.listaComponentes.textContent = '';


  componentes.forEach(function(componente) {

    elementos.listaComponentes.appendChild(
      criarCartaoComponente(componente)
    );

  });


  elementos.cartaoTotal.hidden =
    quantidade === 0;


  elementos.totalPercentual.textContent =
    numeroValido(dados.totalPercentual)
      ? formatarNumero(
          dados.totalPercentual
        ) + '%'
      : 'Indisponível';


  elementos.cartaoTotal.classList.toggle(
    'divergente',
    quantidade > 0 &&
    dados.composicaoCompleta !== true
  );


  apresentarAvisos(dados.avisos);

}


/* =====================================================
   CRIAÇÃO DOS CARTÕES
===================================================== */

function criarCartaoComponente(componente) {

  const tipo =
    componente.tipo === 'RESINA'
      ? 'RESINA'
      : 'MASTER';


  const cartao = document.createElement('article');

  cartao.className =
    'componente ' + tipo.toLowerCase();


  const topo = document.createElement('div');

  topo.className = 'componente-topo';


  const classificacao =
    document.createElement('span');

  classificacao.className =
    'componente-tipo';

  classificacao.textContent = tipo;


  const percentual =
    document.createElement('strong');

  percentual.className =
    'componente-percentual';

  percentual.textContent =
    numeroValido(componente.percentual)
      ? formatarNumero(
          componente.percentual
        ) + '%'
      : 'Não informado';


  const codigo =
    document.createElement('strong');

  codigo.className =
    'componente-codigo';

  codigo.textContent =
    componente.codigo || 'Não informado';


  const descricao =
    document.createElement('div');

  descricao.className =
    'componente-descricao';

  descricao.textContent =
    componente.descricao || 'Não informado';


  topo.appendChild(classificacao);

  topo.appendChild(percentual);

  cartao.appendChild(topo);

  cartao.appendChild(codigo);

  cartao.appendChild(descricao);


  return cartao;

}


/* =====================================================
   FORMATAÇÃO DOS NÚMEROS
===================================================== */

function numeroValido(valor) {

  return typeof valor === 'number' &&
    Number.isFinite(valor);

}


function formatarNumero(valor) {

  if (!numeroValido(valor)) {
    return 'Não informado';
  }


  return valor.toLocaleString(
    'pt-BR',
    {
      minimumFractionDigits: 2,
      maximumFractionDigits: 20,
      useGrouping: true
    }
  );

}


/* =====================================================
   AVISOS DA ESTRUTURA
===================================================== */

function apresentarAvisos(avisos) {

  elementos.avisosEstrutura.textContent = '';


  if (!Array.isArray(avisos)) {
    return;
  }


  avisos.forEach(function(texto) {

    const aviso = document.createElement('div');

    aviso.className = 'aviso';

    aviso.textContent = texto;

    elementos.avisosEstrutura.appendChild(aviso);

  });

}


/* =====================================================
   ABERTURA DA CÂMERA
===================================================== */

async function abrirCamera() {

  if (
    consultando ||
    cameraAtiva ||
    iniciandoCamera ||
    leitorQR
  ) {
    return;
  }


  if (navigator.onLine === false) {

    mostrarMensagem(
      'Sem conexão',
      'Verifique sua conexão com a internet.'
    );

    return;

  }


  if (
    !navigator.mediaDevices ||
    !navigator.mediaDevices.getUserMedia
  ) {

    mostrarMensagem(
      'Câmera indisponível',
      'Este navegador não permite acessar a câmera. Utilize a consulta manual.'
    );

    return;

  }


  if (typeof Html5Qrcode === 'undefined') {

    mostrarMensagem(
      'Leitor indisponível',
      'Não foi possível carregar o leitor de QR Code. Utilize a consulta manual ou recarregue o aplicativo.'
    );

    return;

  }


  iniciandoCamera = true;

  cancelarAbertura = false;

  leituraBloqueada = false;

  elementos.btnLerQR.disabled = true;

  mostrarTela('camera');


  try {

    leitorQR = new Html5Qrcode(
      'leitorQR',
      {
        formatsToSupport: [
          Html5QrcodeSupportedFormats.QR_CODE
        ],
        verbose: false
      }
    );


    await leitorQR.start(

      {
        facingMode: 'environment'
      },

      {
        fps: 10,

        qrbox: function(largura, altura) {

          const tamanho = Math.floor(
            Math.min(largura, altura) * 0.75
          );

          return {
            width: tamanho,
            height: tamanho
          };

        }
      },

      processarLeituraQR,

      function() {
        // Continua procurando o QR Code.
      }

    );


    cameraAtiva = true;

    iniciandoCamera = false;


    if (cancelarAbertura) {

      await pararCamera();

      mostrarTela('inicial');

    }


  } catch (erro) {

    iniciandoCamera = false;

    await pararCamera();

    mostrarTela('inicial');


    if (!cancelarAbertura) {

      mostrarMensagem(
        'Câmera indisponível',
        'Não foi possível abrir a câmera. Verifique as permissões do navegador ou utilize a consulta manual.'
      );

    }


  } finally {

    iniciandoCamera = false;

    elementos.btnLerQR.disabled = consultando;

  }

}


/* =====================================================
   PROCESSAMENTO DA LEITURA
===================================================== */

async function processarLeituraQR(conteudo) {

  if (
    leituraBloqueada ||
    consultando ||
    cancelarAbertura ||
    iniciandoCamera ||
    !cameraAtiva
  ) {
    return;
  }


  leituraBloqueada = true;


  const codigo = extrairCodigoQR(conteudo);


  await pararCamera();


  if (!codigo) {

    mostrarTela('inicial');

    mostrarMensagem(
      'QR Code inválido',
      'Não foi possível identificar o código do produto. Realize uma nova leitura ou utilize a consulta manual.'
    );

    return;

  }


  elementos.codigoProduto.value = codigo;


  mostrarTela('inicial');


  await consultarProduto(codigo);

}


/* =====================================================
   ENCERRAMENTO DA CÂMERA
===================================================== */

async function pararCamera() {

  if (iniciandoCamera) {

    cancelarAbertura = true;

    return;

  }


  const instancia = leitorQR;


  if (!instancia) {

    cameraAtiva = false;

    return;

  }


  leitorQR = null;


  try {

    if (cameraAtiva) {

      await instancia.stop();

    }

  } catch (erro) {

    // Encerramento alternativo da câmera.

  } finally {

    cameraAtiva = false;


    const areaLeitor =
      document.getElementById('leitorQR');


    if (areaLeitor) {

      const videos =
        areaLeitor.querySelectorAll('video');


      videos.forEach(function(video) {

        if (video.srcObject) {

          video.srcObject.getTracks().forEach(
            function(track) {
              track.stop();
            }
          );

          video.srcObject = null;

        }

      });

    }


    try {

      instancia.clear();

    } catch (erro) {

      // Limpeza alternativa da área de leitura.

    }


    if (areaLeitor) {

      areaLeitor.textContent = '';

    }

  }

}


async function cancelarCamera() {

  cancelarAbertura = true;

  leituraBloqueada = true;

  await pararCamera();

  mostrarTela('inicial');

}


/* =====================================================
   NOVA CONSULTA
===================================================== */

function novaConsulta() {

  if (consultando) {
    return;
  }


  elementos.codigoProduto.value = '';

  limparResultados();

  fecharMensagem();

  mostrarTela('inicial');

}


function limparResultados() {

  elementos.resultadoCodigo.textContent = '';

  elementos.resultadoDescricao.textContent = '';

  elementos.resultadoPeso.textContent = '';

  elementos.quantidadeComponentes.textContent = '';

  elementos.listaComponentes.textContent = '';

  elementos.totalPercentual.textContent = '';

  elementos.avisosEstrutura.textContent = '';

  elementos.cartaoTotal.hidden = true;

  elementos.cartaoTotal.classList.remove(
    'divergente'
  );

}


/* =====================================================
   CONTROLE DOS BOTÕES
===================================================== */

function bloquearBotoes(bloquear) {

  elementos.btnConsultar.disabled = bloquear;

  elementos.btnLerQR.disabled = bloquear;

  elementos.codigoProduto.disabled = bloquear;

  elementos.btnNovaConsulta.disabled = bloquear;

}


/* =====================================================
   MENSAGENS INTEGRADAS
===================================================== */

function mostrarMensagem(titulo, texto) {

  elementos.mensagemTitulo.textContent = titulo;

  elementos.mensagemTexto.textContent = texto;

  elementos.mensagemSistema.hidden = false;

  elementos.btnFecharMensagem.focus();

}


function fecharMensagem() {

  elementos.mensagemSistema.hidden = true;

  elementos.mensagemTitulo.textContent = '';

  elementos.mensagemTexto.textContent = '';

}


/* =====================================================
   SERVICE WORKER - PWA
===================================================== */

function registrarServiceWorker() {

  if (!('serviceWorker' in navigator)) {
    return;
  }


  window.addEventListener(
    'load',
    function() {

      navigator.serviceWorker
        .register('./sw.js')
        .catch(function() {

          // O sistema permanece disponível
          // pelo navegador.

        });

    }
  );

}
