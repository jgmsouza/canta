# Canta Galera

Karaokê em casa: a TV toca o vídeo do YouTube e a turma escolhe as músicas pelo celular, lendo um QR code.

Criado por Guilherme Medeiros.

## Publicar no GitHub Pages

1. Crie um repositório **público** chamado `canta-galera`.
2. Clique em **Add file > Upload files** e arraste **o conteúdo** desta pasta (com `index.html` na raiz). Clique em **Commit changes**.
3. Vá em **Settings > Pages**. Em **Source**, escolha **Deploy from a branch**, depois **main** e **/ (root)**, e salve.
4. Em alguns minutos, abra `https://SEU-USUARIO.github.io/canta-galera/` na TV ou no notebook ligado nela.

## Ligar a busca de músicas (opcional, grátis)

Sem isso, cada pessoa copia o link do vídeo no YouTube e cola no app.

1. Entre em https://console.cloud.google.com e crie um projeto.
2. Em **APIs e serviços > Biblioteca**, ative **YouTube Data API v3**.
3. Em **Credenciais**, crie uma **Chave de API**.
4. Restrinja a chave, porque ela fica visível no repositório:
   - Restrição de aplicativo: **Sites**, com `https://SEU-USUARIO.github.io/*`
   - Restrição de API: somente **YouTube Data API v3**
5. Cole a chave em `config.js`, no campo `chaveYoutube`.

A cota gratuita tem limite diário de buscas. Quando acaba, o app volta para o modo de colar o link.

## Como usar

- Na TV, clique em **Começar uma festa**. O QR code aparece.
- A primeira pessoa que entra pode pausar, pular e tirar músicas de todos. As outras só mexem nas próprias.
- Na sua vez, toque em **Ligar microfone para a nota** e cante perto do celular.

## Mais de uma festa

Cada **Começar uma festa** abre uma sala separada, com QR code próprio. Várias casas podem usar ao mesmo tempo. O limite diário de buscas é dividido entre todas.

## Trocar o mascote

1. Envie para a pasta `mascote` quatro imagens PNG com fundo transparente: `parado.png`, `cantando.png`, `festa.png` e `triste.png`.
2. Em `config.js`, mude `mascotePNG` para `true`.

## Bom saber

- **A nota é aproximada.** O app não conhece a melodia: mede se a pessoa cantou, segurou as notas e variou o tom. Sem o microfone, a nota é sorteada e aparece como "no chute".
- **O celular não amplifica a voz.** Para isso, use um microfone com caixa de som.
- **O áudio não sai do celular.** Só a nota e o volume vão para a TV.
- **Nomes, músicas e reações passam por um servidor público gratuito** (EMQX ou HiveMQ), sem senha. A sala tem um código aleatório, mas use só apelidos. Esses servidores não têm garantia de funcionamento.
- Alguns vídeos não tocam fora do YouTube. O app avisa e passa para o próximo.
- Aberto com dois cliques no arquivo, o app não funciona direito. Use o endereço do GitHub Pages.

## Bibliotecas

[MQTT.js](https://github.com/mqttjs/MQTT.js) e [qrcode-generator](https://github.com/kazuhikoarase/qrcode-generator), licença MIT. Fontes Bungee e Barlow, licença SIL OFL.
