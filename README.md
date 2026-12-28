# 🎤 Canta Galera

**Karaokê de festa no navegador.** A TV toca a música, a turma escolhe pelo celular lendo um QR code, e um vira-lata caramelo dá a nota. Sem instalar nada e sem cadastro.

### [▶ Testar agora](https://jgmsouza.github.io/canta/)

![Demonstração: TV e celular durante uma festa](imagens/demo.gif)

*Na demonstração, o vídeo da música foi trocado por um exemplo.*

- **Fila pelo celular:** cada convidado busca e escolhe a música no próprio aparelho.
- **Nota pela voz:** o celular de quem canta escuta e pontua. O áudio não sai dele.
- **Mascote que reage:** canta, comemora, leva susto e dorme quando a fila esvazia.
- **Placar da noite,** recordes, confete e reações da galera na tela.
- **Várias festas ao mesmo tempo,** cada uma com o próprio QR code.
- **Mensagens cifradas** entre a TV e os celulares.
- **Modo leve** para TV ou stick mais fraco.

Criado por **Guilherme Medeiros**.

## In English

**Canta Galera** ("sing, everyone") is a browser-based karaoke party game. Open it on a TV or laptop, guests scan a QR code, queue YouTube karaoke videos from their phones and get a voice-based score. No install, no sign-up, no build step: plain HTML, CSS and JavaScript on GitHub Pages.

- **Scoring** runs on the singer's phone with the Web Audio API (pitch detection by autocorrelation). It does not know the song's melody, so the score is approximate and meant for fun.
- **Sync** goes through public MQTT brokers over WebSocket. Messages are encrypted (AES-GCM) and signed (ECDSA); the room secret lives only in the QR code.
- **Run your own:** fork the repo, enable GitHub Pages and put your own YouTube Data API key in `config.js`. The interface is in Brazilian Portuguese; translations are welcome.

## Publicar no GitHub Pages

1. Crie um repositório **público** chamado `canta`.
2. Clique em **Add file > Upload files** e arraste **o conteúdo** desta pasta (com `index.html` na raiz). Clique em **Commit changes**.
3. Vá em **Settings > Pages**. Em **Source**, escolha **Deploy from a branch**, depois **main** e **/ (root)**, e salve.
4. Em alguns minutos, abra `https://SEU-USUARIO.github.io/canta/` na TV ou no notebook ligado nela.

## Ligar a busca de músicas (opcional, grátis)

Sem isso, cada pessoa copia o link do vídeo no YouTube e cola no app.

1. Entre em https://console.cloud.google.com e crie um projeto.
2. Em **APIs e serviços > Biblioteca**, ative **YouTube Data API v3**.
3. Em **Credenciais**, crie uma **Chave de API**.
4. Restrinja a chave, porque ela fica visível no repositório:
   - Restrição de aplicativo: **Sites**, com `https://SEU-USUARIO.github.io/*`
   - Restrição de API: somente **YouTube Data API v3**
5. Cole a chave em `config.js`, no campo `chaveYoutube`.

**Vai usar uma cópia deste projeto?** Troque a chave do `config.js` pela sua. A que está aqui só funciona no site original.

A cota gratuita tem limite diário de buscas. Quando acaba, o app volta para o modo de colar o link.

## Como usar

- Na TV, clique em **Começar uma festa**. O QR code aparece.
- A primeira pessoa que lê o QR code escolhe o nome da festa e pode pausar, pular e tirar músicas de todos. As outras só mexem nas próprias.
- Na sua vez, toque em **Ligar microfone para a nota** e cante perto do celular.

## Mais de uma festa

Cada **Começar uma festa** abre uma sala separada, com QR code próprio. Várias casas podem usar ao mesmo tempo. O limite diário de buscas é dividido entre todas.

## Mascote

Um único componente (`js/mascote.js`, `MascotController`) mostra quatro estados: esperando, cantando, comemorando e triste.

- Os desenhos ficam em `mascote`: `parado.png`, `cantando.png`, `festa.png` e `triste.png`, com fundo transparente.
- Os arquivos `-cauda.png` são a cauda separada, para ela abanar. Se trocar um desenho, apague a cauda dele.
- Poses extras (`trofeu`, `aprovando`, `apontando`, `dj`, `surpreso`, `dormindo`, `coracao`, `rindo`, `apresentando`, `notadez`): envie o PNG para a pasta e escreva o nome em `posesExtras`, no `config.js`.

## Como a nota é calculada

Participação 35%, afinação 30%, estabilidade 15%, clareza 10% e regularidade 10%. Só contam os momentos em que o celular ouviu voz: silêncio, respiração e trecho instrumental não tiram ponto, e volume não dá ponto. Com menos de 3 segundos de voz, a pessoa fica sem nota, em vez de nota baixa.

O app **não conhece a melodia** de cada música. A afinação mede se as notas cantadas combinam entre si. Para testar o cálculo: `node testes/nota.test.js`.

## Segurança

- Tudo que passa pelos servidores públicos vai cifrado. O segredo da sala só existe no QR code.
- Cada celular assina os próprios pedidos, e a TV confere assinatura, permissão, limites e repetição antes de aceitar.
- O QR code leva a identidade da TV, então ninguém se passa por ela.
- **Limite:** não há servidor próprio. Quem lê o QR code entra na festa, e a nota é calculada no celular de quem canta. Também não dá para garantir que os servidores públicos estejam sempre no ar.
- A chave do YouTube fica visível no site. Mantenha a restrição de site e de API no Google Cloud.

## Bom saber

- **O celular não amplifica a voz.** Para isso, use um microfone com caixa de som.
- **O áudio não sai do celular.** Só a nota e o nível da voz vão para a TV.
- **Modo leve:** o botão na abertura desliga as animações para TV ou stick lento.
- Se a TV recarregar, clique em **Continuar a festa**: fila, placar e celulares voltam.
- Alguns vídeos não tocam fora do YouTube. O app avisa e passa para o próximo.
- Aberto com dois cliques no arquivo, o app não funciona direito. Use o endereço do GitHub Pages.

## Bibliotecas

[MQTT.js](https://github.com/mqttjs/MQTT.js) e [qrcode-generator](https://github.com/kazuhikoarase/qrcode-generator), licença MIT. Fontes Bungee e Barlow, licença SIL OFL.

## Ajude o projeto

Achou um defeito ou teve uma ideia? Abra uma [Issue](https://github.com/jgmsouza/canta/issues). Gostou? Deixe uma ⭐ no alto da página, que ajuda outras pessoas a encontrarem o projeto.

## Licença

O código usa a [licença MIT](LICENSE): pode usar, mudar e distribuir, mantendo o crédito. Os desenhos do mascote (pasta `mascote`) e as imagens de `imagens` não entram nessa licença; peça autorização para usar em outro projeto. Os vídeos são do YouTube e pertencem aos respectivos donos.
