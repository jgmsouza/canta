/* Ajustes do Canta Galera. Este é o único arquivo que você precisa mexer. */
window.CONFIG = {
  // Chave gratuita do Google para buscar músicas dentro do app (veja o README).
  // Vazia: o app continua funcionando, mas a pessoa cola o link do vídeo.
  chaveYoutube: "AIzaSyDRPeqWSHRVzcFlDc2Hc2BlRyMmLfOVrxs",

  // true usa os desenhos da pasta mascote:
  // parado.png, cantando.png, festa.png e triste.png (fundo transparente).
  mascotePNG: true,

  // Poses extras já enviadas para a pasta mascote, com estes nomes de arquivo:
  // trofeu, aprovando, apontando, dj, surpreso, dormindo, coracao, rindo,
  // apresentando, notadez. Exemplo: ["trofeu", "rindo"]
  posesExtras: ["trofeu", "aprovando", "apontando", "dj", "surpreso", "dormindo", "coracao", "rindo", "apresentando", "notadez"],

  // Sons da contagem, do suspense e das palmas na TV.
  sons: true,

  // Segundos de "prepara" antes de cada música.
  segundosChamada: 8,

  // Máximo de músicas que cada pessoa pode ter esperando na fila.
  maxPorPessoa: 3,

  // Servidores públicos gratuitos que ligam o celular à TV. A TV usa todos ao mesmo tempo:
  // se um cair, os celulares passam para o outro.
  servidores: [
    "wss://broker.emqx.io:8084/mqtt",
    "wss://broker-cn.emqx.io:8084/mqtt"
  ]
};
