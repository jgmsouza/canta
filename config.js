/* Ajustes do Canta Galera. Este é o único arquivo que você precisa mexer. */
window.CONFIG = {
  // Chave gratuita do Google para buscar músicas dentro do app (veja o README).
  // Vazia: o app continua funcionando, mas a pessoa cola o link do vídeo.
  chaveYoutube: "AIzaSyDRPeqWSHRVzcFlDc2Hc2BlRyMmLfOVrxs",

  // Segundos de "prepara" antes de cada música.
  segundosChamada: 8,

  // Máximo de músicas que cada pessoa pode ter esperando na fila.
  maxPorPessoa: 3,

  // Servidores públicos gratuitos que ligam o celular à TV. A TV usa o primeiro que responder.
  servidores: [
    "wss://broker.emqx.io:8084/mqtt",
    "wss://broker.hivemq.com:8884/mqtt"
  ]
};
