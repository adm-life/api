# Transcrição — `API/docs/video.mp4`

- **Arquivo:** `API/docs/video.mp4`
- **Duração:** 65,9 s
- **Formato:** 720×1280 (vertical), 30 fps, áudio AAC
- **Idioma:** português brasileiro
- **Transcrição:** Whisper `large-v3-turbo` via Groq, em 03/12/2026
- **Observação:** o vídeo é uma peça promocional/demonstração (estilo criador de conteúdo), não um
  tutorial oficial da Meta. O texto abaixo é literal (pontuação levemente ajustada).

## Texto completo

> Você já viu quando alguém comenta num post e na mesma hora recebe um link no direct? Pois é, isso
> aqui é um dos maiores segredos pra vender e crescer no Instagram. Eu uso isso direto, principalmente
> quando eu faço publicidades pra marcas. Porque eu preciso mandar o link do produto pra todo mundo sem
> ficar respondendo manualmente. Imagina, 500 pessoas comentam "eu quero". Não tem como mandar o link
> um por um, você enlouquece. Aí entra a ManyChat, parceiro oficial da Meta. Ela automatiza tudo pra
> você. Olha como eu faço. Eu entro aqui no dashboard da ManyChat, clico em automação e crio uma nova
> automação do tipo "quando alguém comentar no meu Reels". Aí eu coloco a palavra tipo "link" ou "eu
> quero" e pronto. Eu configuro a mensagem que vai chegar no direct com o botão e o link do site da
> marca. E a novidade é que agora dá até pra mandar uma mensagem de boas-vindas pra cada novo seguidor.
> Tipo uma apresentação rápida do seu trabalho, um cupom ou um link útil. Isso fortalece muito a
> conexão. Agora toda vez que alguém comentar nesse post, automaticamente recebe o link na DM. Isso
> aumenta clique, aumenta venda e ainda cria conexão. Se você quer testar o Plano Pro por 30 dias
> grátis para conhecer todas as soluções que a ManyChat oferece, comente o link aqui que eu te mando
> no direct.

## Segmentos com timestamps

| Início | Fim | Trecho |
|---|---|---|
| 0,0s | 4,0s | Você já viu quando alguém comenta num post e na mesma hora recebe um link no direct? |
| 4,2s | 7,9s | Pois é, isso aqui é um dos maiores segredos pra vender e crescer no Instagram. |
| 8,0s | 11,1s | Eu uso isso direto, principalmente quando eu faço publicidades pra marcas. |
| 11,2s | 15,4s | Porque eu preciso mandar o link do produto pra todo mundo sem ficar respondendo manualmente. |
| 15,6s | 17,8s | Imagina, 500 pessoas comentam "eu quero". |
| 17,9s | 20,4s | Não tem como mandar o link um por um, você enlouquece. |
| 20,4s | 22,7s | Aí entra a ManyChat, parceiro oficial da Meta. |
| 22,9s | 24,4s | Ela automatiza tudo pra você. |
| 24,5s | 25,3s | Olha como eu faço. |
| 25,4s | 28,4s | Eu entro aqui no dashboard da ManyChat, clico em automação |
| 28,4s | 31,8s | e crio uma nova automação do tipo "quando alguém comentar no meu Reels". |
| 31,9s | 35,7s | Aí eu coloco a palavra tipo "link" ou "eu quero" e pronto. |
| 35,8s | 40,0s | Eu configuro a mensagem que vai chegar no direct com o botão e o link do site da marca. |
| 40,1s | 44,8s | E a novidade é que agora dá até pra mandar uma mensagem de boas-vindas pra cada novo seguidor. |
| 44,9s | 48,7s | Tipo uma apresentação rápida do seu trabalho, um cupom ou um link útil. |
| 48,8s | 50,5s | Isso fortalece muito a conexão. |
| 50,5s | 54,6s | Agora toda vez que alguém comentar nesse post, automaticamente recebe o link na DM. |
| 54,7s | 57,6s | Isso aumenta clique, aumenta venda e ainda cria conexão. |
| 57,6s | 62,8s | Se você quer testar o Plano Pro por 30 dias grátis para conhecer todas as soluções que a ManyChat oferece, |
| 63,1s | 65,6s | comente o link aqui que eu te mando no direct. |

## O que o vídeo ensina sobre o produto

### Fluxo demonstrado
1. **Dashboard** da ferramenta.
2. Menu **Automação**.
3. **Nova automação**.
4. Tipo de gatilho: **"quando alguém comentar no meu Reels"**.
5. Palavras-chave: **"link"**, **"eu quero"**.
6. Configuração da **mensagem no direct** com **botão** e **link do site**.
7. Publicação → resposta automática a cada novo comentário.

### Funcionalidades implícitas
- Gatilho de comentário em publicação específica (Reels).
- Múltiplas palavras-chave.
- Mensagem com botão de URL.
- Boas-vindas para novo seguidor (ver nota).
- Dashboard com automações.
- Plano Pro com teste de 30 dias.

### Discrepância técnica importante
A API oficial do Instagram **não envia evento de novo seguidor**. O que é possível:
- detectar o **primeiro contato** (primeira mensagem) e enviar boas-vindas;
- consultar `is_user_follow_business` após consentimento e implementar **follow gate**;
- usar anúncios com mensagem de boas-vindas (welcome message ads).

O produto deve usar o termo "boas-vindas ao primeiro contato" na UI e explicar a limitação em tooltip,
para não gerar expectativa incorreta (RN-014).

### Implicações de design/UX
- O caminho precisa ser curto: **Automação → Nova → escolher gatilho → palavra-chave → mensagem →
  publicar** (no máximo 5 telas).
- O formulário de mensagem deve ter preview com botão e link.
- O usuário precisa ver claramente "quando alguém comentar X, enviar Y".
- O termo "Reels" deve aparecer como opção de escopo do comentário.
